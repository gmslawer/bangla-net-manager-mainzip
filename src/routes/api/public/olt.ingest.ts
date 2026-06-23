import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-OLT-Id",
};

const PortSchema = z.object({
  index: z.number().int().min(1).max(64),
  total: z.number().int().min(0).max(2048),
  online: z.number().int().min(0).max(2048),
  offline: z.number().int().min(0).max(2048).optional(),
  los: z.number().int().min(0).max(2048).optional().default(0),
});

const IngestSchema = z.object({
  status: z.enum(["online", "offline"]),
  online: z.number().int().min(0).max(20000).optional(),
  ports: z.array(PortSchema).max(64).optional().default([]),
});

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function jres(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...CORS },
  });
}

export const Route = createFileRoute("/api/public/olt/ingest")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),

      POST: async ({ request }) => {
        const oltIdRaw = request.headers.get("x-olt-id");
        const auth = request.headers.get("authorization") ?? "";
        const token = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";
        const ip =
          request.headers.get("cf-connecting-ip") ||
          request.headers.get("x-forwarded-for") ||
          null;
        const ua = request.headers.get("user-agent") || null;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const logAttempt = async (args: {
          oltId: string | null;
          status: number;
          ok: boolean;
          errorMessage?: string | null;
          errorDetails?: unknown;
          payload?: unknown;
        }) => {
          try {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            await (supabaseAdmin.from("olt_ingest_logs") as any).insert({
              olt_id: args.oltId,
              olt_id_raw: oltIdRaw,
              status_code: args.status,
              ok: args.ok,
              error_message: args.errorMessage ?? null,
              error_details: args.errorDetails ?? null,
              payload: args.payload ?? null,
              ip,
              user_agent: ua,
            });
            if (args.oltId) {
              const patch: Record<string, unknown> = {};
              if (args.payload !== undefined) {
                patch.last_payload = args.payload;
                patch.last_payload_at = new Date().toISOString();
              }
              if (!args.ok && args.errorMessage) {
                patch.last_ingest_error = args.errorMessage;
                patch.last_ingest_error_at = new Date().toISOString();
              }
              if (Object.keys(patch).length) {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                await (supabaseAdmin.from("olt_devices") as any).update(patch).eq("id", args.oltId);
              }
            }
          } catch {
            // swallow logging errors
          }
        };

        if (!oltIdRaw || !token) {
          await logAttempt({
            oltId: null,
            status: 401,
            ok: false,
            errorMessage: "Missing X-OLT-Id or Bearer token",
          });
          return jres({ error: "Missing X-OLT-Id or Bearer token" }, 401);
        }

        let body: unknown;
        try {
          body = await request.json();
        } catch {
          await logAttempt({
            oltId: null,
            status: 400,
            ok: false,
            errorMessage: "Invalid JSON",
          });
          return jres({ error: "Invalid JSON" }, 400);
        }

        const parsed = IngestSchema.safeParse(body);
        if (!parsed.success) {
          // Try to associate with the OLT (without trusting token yet, but only log if id matches a real OLT)
          const { data: maybe } = await supabaseAdmin
            .from("olt_devices")
            .select("id, agent_token")
            .eq("id", oltIdRaw)
            .maybeSingle();
          const authedId =
            maybe && safeEqual(maybe.agent_token, token) ? maybe.id : null;
          await logAttempt({
            oltId: authedId,
            status: 400,
            ok: false,
            errorMessage: "Invalid payload",
            errorDetails: parsed.error.flatten(),
            payload: body,
          });
          return jres({ error: "Invalid payload", details: parsed.error.flatten() }, 400);
        }

        const { data: device, error: devErr } = await supabaseAdmin
          .from("olt_devices")
          .select("id, agent_token, ports")
          .eq("id", oltIdRaw)
          .maybeSingle();
        if (devErr || !device) {
          await logAttempt({
            oltId: null,
            status: 404,
            ok: false,
            errorMessage: "Unknown OLT",
            payload: body,
          });
          return jres({ error: "Unknown OLT" }, 404);
        }
        if (!safeEqual(device.agent_token, token)) {
          await logAttempt({
            oltId: null,
            status: 401,
            ok: false,
            errorMessage: "Invalid token",
            payload: body,
          });
          return jres({ error: "Invalid token" }, 401);
        }

        const totalOnline =
          typeof parsed.data.online === "number"
            ? parsed.data.online
            : parsed.data.ports.reduce((a, p) => a + p.online, 0);

        const { error: updErr } = await supabaseAdmin
          .from("olt_devices")
          .update({
            status: parsed.data.status,
            online: totalOnline,
            last_seen: new Date().toISOString(),
          })
          .eq("id", device.id);

        if (updErr) {
          await logAttempt({
            oltId: device.id,
            status: 500,
            ok: false,
            errorMessage: `DB update failed: ${updErr.message}`,
            payload: body,
          });
          return jres({ error: "DB update failed" }, 500);
        }

        if (parsed.data.ports.length) {
          const rows = parsed.data.ports.map((p) => {
            const offline = p.offline ?? Math.max(0, p.total - p.online);
            const util = p.total ? Math.round((p.online / p.total) * 100) : 0;
            return {
              olt_id: device.id,
              port_index: p.index,
              total_onu: p.total,
              online: p.online,
              offline,
              los: p.los ?? 0,
              util,
              captured_at: new Date().toISOString(),
            };
          });
          const { error: psErr } = await supabaseAdmin
            .from("olt_port_stats")
            .upsert(rows, { onConflict: "olt_id,port_index" });
          if (psErr) {
            await logAttempt({
              oltId: device.id,
              status: 500,
              ok: false,
              errorMessage: `Port stats upsert failed: ${psErr.message}`,
              payload: body,
            });
            return jres({ error: "Port stats upsert failed" }, 500);
          }
        }

        await logAttempt({
          oltId: device.id,
          status: 200,
          ok: true,
          payload: body,
        });

        return jres(
          { ok: true, ingested_ports: parsed.data.ports.length, online: totalOnline },
          200,
        );
      },
    },
  },
});
