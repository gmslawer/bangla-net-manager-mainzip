import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { createHash } from "node:crypto";

const OltInput = z.object({
  id: z.string().uuid().optional(),
  display_id: z.string().min(1).max(32),
  name: z.string().min(1).max(120),
  ip: z
    .string()
    .regex(/^\d{1,3}(\.\d{1,3}){3}$/)
    .refine((v) => !isPrivateOrInternalHost(v), {
      message: "OLT IP must be a public IPv4 address (private/loopback/link-local ranges are not allowed)",
    }),
  brand: z.string().min(1).max(40),
  ports: z.number().int().min(1).max(64),
  onu: z.number().int().min(0).max(8192),
  status: z.enum(["online", "offline"]),
  username: z.string().max(80).optional().nullable(),
  password: z.string().max(200).optional().nullable(),
  protocol: z.enum(["ssh", "telnet", "snmp"]),
  mgmt_port: z.number().int().min(1).max(65535),
  api_base_url: z
    .string()
    .url()
    .max(300)
    .refine(
      (v) => {
        try {
          const u = new URL(v);
          if (u.protocol !== "http:" && u.protocol !== "https:") return false;
          return !isPrivateOrInternalHost(u.hostname);
        } catch {
          return false;
        }
      },
      { message: "api_base_url must be a public http(s) URL (private/loopback/link-local hosts are blocked)" },
    )
    .optional()
    .nullable()
    .or(z.literal("")),
  endpoint_onu: z.string().max(200).optional().nullable(),
  endpoint_status: z.string().max(200).optional().nullable(),
});

export const listOlts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("olt_devices")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return { olts: data ?? [] };
  });

export const getOltPortStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { oltId: string }) => z.object({ oltId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("olt_port_stats")
      .select("*")
      .eq("olt_id", data.oltId)
      .order("port_index");
    if (error) throw new Error(error.message);
    return { stats: rows ?? [] };
  });

export const upsertOlt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => OltInput.parse(d))
  .handler(async ({ data, context }) => {
    const row = {
      owner_id: context.userId,
      display_id: data.display_id,
      name: data.name,
      ip: data.ip,
      brand: data.brand,
      ports: data.ports,
      onu: data.onu,
      status: data.status,
      username: data.username || null,
      password: data.password || null,
      protocol: data.protocol,
      mgmt_port: data.mgmt_port,
      api_base_url: data.api_base_url || null,
      endpoint_onu: data.endpoint_onu || null,
      endpoint_status: data.endpoint_status || null,
    };
    if (data.id) {
      const { data: updated, error } = await context.supabase
        .from("olt_devices")
        .update(row)
        .eq("id", data.id)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      return { olt: updated };
    }
    const { data: inserted, error } = await context.supabase
      .from("olt_devices")
      .insert(row)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return { olt: inserted };
  });

export const deleteOlt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("olt_devices").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const regenerateAgentToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    // Generate a new hex token client-side-safe (server runtime crypto)
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    const token = Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
    const { data: updated, error } = await context.supabase
      .from("olt_devices")
      .update({ agent_token: token })
      .eq("id", data.id)
      .select("id, agent_token")
      .single();
    if (error) throw new Error(error.message);
    return { token: updated.agent_token };
  });

export const listIngestLogs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { oltId?: string; limit?: number; onlyErrors?: boolean }) =>
    z.object({
      oltId: z.string().uuid().optional(),
      limit: z.number().int().min(1).max(200).optional().default(50),
      onlyErrors: z.boolean().optional().default(false),
    }).parse(d ?? {}),
  )
  .handler(async ({ data, context }) => {
    let q = context.supabase
      .from("olt_ingest_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(data.limit);
    if (data.oltId) q = q.eq("olt_id", data.oltId);
    if (data.onlyErrors) q = q.eq("ok", false);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return { logs: rows ?? [] };
  });

// ============ Direct Web Sync (HSGQ / VSOL web GUI) ============
// Logs into the OLT's HTTP web GUI, fetches /onutable, aggregates ONU
// counts per PON port, and updates olt_devices + olt_port_stats.
type OnuRow = {
  port_id: number;
  status: string;
  auth_state?: number;
};

type DirectSyncResult = {
  ok: boolean;
  online: number;
  ports: Array<{ index: number; total: number; online: number; los: number }>;
  totalOnus: number;
  fallback?: boolean;
  error?: string;
};

function formatFetchFailure(url: string, error: unknown, ms: number): string {
  const reason = error instanceof Error ? error.message : String(error);
  const isTimeout =
    (error instanceof DOMException && error.name === "AbortError") ||
    reason.toLowerCase().includes("abort");
  let target = url;
  let portHint = "public";
  try {
    const parsed = new URL(url);
    target = `${parsed.protocol}//${parsed.host}${parsed.pathname}`;
    portHint = parsed.port || (parsed.protocol === "https:" ? "443" : "80");
  } catch { /* keep original url */ }

  if (isTimeout) {
    return `Connection timeout after ${Math.round(ms / 1000)}s: ${target}. OLT API Base URL/port backend থেকে reachable নয় — firewall/NAT/port ${portHint} public access চেক করুন।`;
  }
  return `Connection failed: ${target}. OLT API Base URL/port backend থেকে reachable নয় (${reason}). firewall/NAT/port ${portHint} public access চেক করুন।`;
}

async function fetchWithTimeout(url: string, init: RequestInit, ms = 20000): Promise<Response> {
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } catch (error) {
    throw new Error(formatFetchFailure(url, error, ms));
  } finally {
    clearTimeout(tid);
  }
}

async function safeJson<T = unknown>(res: Response): Promise<T> {
  const text = await res.text();
  if (!text || !text.trim()) {
    throw new Error(`Empty response from ${res.url} (HTTP ${res.status})`);
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    const snippet = text.slice(0, 120).replace(/\s+/g, " ");
    throw new Error(`Invalid JSON from ${res.url}: ${snippet}`);
  }
}

type LoginResult = { token: string; cookie: string };

function readResponseCookie(res: Response): string {
  const headersAny = res.headers as Headers & { getSetCookie?: () => string[] };
  const setCookies = typeof headersAny.getSetCookie === "function" ? headersAny.getSetCookie() : [];
  const rawCookie = res.headers.get("set-cookie") ?? "";
  return (setCookies.length ? setCookies : rawCookie.split(/,(?=\s*[^;,]+=)/))
    .filter(Boolean)
    .map((c) => c.split(";")[0].trim())
    .filter((c) => c.includes("="))
    .join("; ");
}

function mergeCookies(...cookies: Array<string | null | undefined>): string {
  const jar = new Map<string, string>();
  for (const cookie of cookies) {
    for (const part of (cookie ?? "").split(";")) {
      const trimmed = part.trim();
      const eq = trimmed.indexOf("=");
      if (eq > 0) jar.set(trimmed.slice(0, eq), trimmed.slice(eq + 1));
    }
  }
  return Array.from(jar.entries()).map(([k, v]) => `${k}=${v}`).join("; ");
}

async function hsgqWarmSession(baseUrl: string): Promise<string> {
  try {
    const res = await fetchWithTimeout(`${baseUrl}/`, {
      method: "GET",
      headers: {
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
      },
    }, 8000);
    await res.text().catch(() => "");
    return readResponseCookie(res);
  } catch {
    return "";
  }
}

async function hsgqLogin(baseUrl: string, user: string, pass: string): Promise<LoginResult> {
  const warmCookie = await hsgqWarmSession(baseUrl);
  const key = createHash("md5").update(`${user}:${pass}`).digest("hex");
  const value = Buffer.from(pass, "utf8").toString("base64");
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "Accept": "application/json, text/plain, */*",
    "Origin": baseUrl,
    "Referer": `${baseUrl}/`,
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
  };
  if (warmCookie) headers.Cookie = warmCookie;
  const res = await fetchWithTimeout(`${baseUrl}/userlogin?form=login`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      method: "set",
      param: { name: user, key, value, captcha_v: "", captcha_f: "" },
    }),
  });
  if (res.status === 403) {
    throw new Error(`Login HTTP 403 (Forbidden): ${baseUrl}/userlogin. OLT web GUI request reject করেছে — কারণ হতে পারে: (1) ভুল username/password, (2) একই account অন্য জায়গা থেকে already login (HSGQ একই user multi-session allow করে না — GUI থেকে logout করুন), (3) IP whitelist/ACL block করছে, (4) captcha required।`);
  }
  if (!res.ok) throw new Error(`Login HTTP ${res.status}: ${baseUrl}/userlogin`);
  const headerToken = res.headers.get("x-token") ?? res.headers.get("token") ?? "";
  const cookie = mergeCookies(warmCookie, readResponseCookie(res));
  const body = await safeJson<{ code?: number; message?: string; token?: string; data?: { token?: string } }>(res);
  const token = headerToken || body.token || body.data?.token || "";
  if (body.code !== 1 || !token) {
    throw new Error(`Login failed: ${body.message ?? "no token"} (code ${body.code})`);
  }
  return { token, cookie };
}

function joinUrl(baseUrl: string, endpoint: string): string {
  if (/^https?:\/\//i.test(endpoint)) return endpoint;
  return `${baseUrl}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;
}

function isPrivateOrInternalHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!h) return true;
  // Block hostnames that are not bare IPv4 literals — we can't safely resolve DNS
  // in the worker runtime to verify the resolved address, so only allow public IPv4 literals.
  // Block obvious internal names:
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || h === "metadata.google.internal") {
    return true;
  }
  // IPv6: block loopback, link-local, unique-local, and any IPv6 entirely (no safe public allowance without DNS).
  if (h.includes(":")) return true;
  // IPv4 literal?
  const m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) {
    // Non-IP hostname — we cannot safely verify resolution; block to prevent SSRF via DNS rebinding / internal names.
    return true;
  }
  const o = m.slice(1).map((n) => parseInt(n, 10));
  if (o.some((n) => n < 0 || n > 255)) return true;
  // 0.0.0.0/8
  if (o[0] === 0) return true;
  // 10.0.0.0/8
  if (o[0] === 10) return true;
  // 127.0.0.0/8 loopback
  if (o[0] === 127) return true;
  // 169.254.0.0/16 link-local (incl. AWS/GCP metadata 169.254.169.254)
  if (o[0] === 169 && o[1] === 254) return true;
  // 172.16.0.0/12
  if (o[0] === 172 && o[1] >= 16 && o[1] <= 31) return true;
  // 192.168.0.0/16
  if (o[0] === 192 && o[1] === 168) return true;
  // 100.64.0.0/10 CGNAT
  if (o[0] === 100 && o[1] >= 64 && o[1] <= 127) return true;
  // 224.0.0.0/4 multicast, 240.0.0.0/4 reserved, 255.255.255.255 broadcast
  if (o[0] >= 224) return true;
  return false;
}

function normalizeHsgqBaseUrl(raw: string, fallbackPort?: number): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid OLT base URL");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Only http/https URLs are allowed for OLT base URL");
  }
  if (isPrivateOrInternalHost(url.hostname)) {
    throw new Error(
      "OLT host must be a public IPv4 address. Private, loopback, link-local, and non-IP hostnames are not allowed.",
    );
  }
  url.hash = "";
  url.search = "";
  if (["/#/login", "/#/", "/login", "/index.html"].some((p) => raw.includes(p))) {
    url.pathname = "/";
  }
  if (url.protocol === "http:" && !url.port && fallbackPort) {
    url.port = String(fallbackPort);
  }
  return url.toString().replace(/\/$/, "");
}

function normalizeHsgqEndpoint(endpoint?: string | null): string {
  const value = (endpoint ?? "").trim();
  if (!value || value === "/" || value === "/api/onu") return "/onutable";
  return value;
}

function extractOnuRows(body: unknown): OnuRow[] | null {
  const root = body as { data?: unknown; rows?: unknown; list?: unknown; onu?: unknown; onus?: unknown };
  const data = root?.data as { rows?: unknown; list?: unknown; onu?: unknown; onus?: unknown } | unknown[] | undefined;
  const rows = Array.isArray(body)
    ? body
    : Array.isArray(data)
      ? data
      : Array.isArray(root?.rows)
        ? root.rows
        : Array.isArray(root?.list)
          ? root.list
          : Array.isArray(root?.onu)
            ? root.onu
            : Array.isArray(root?.onus)
              ? root.onus
              : data && !Array.isArray(data) && Array.isArray(data.rows)
                ? data.rows
                : data && !Array.isArray(data) && Array.isArray(data.list)
                  ? data.list
                  : data && !Array.isArray(data) && Array.isArray(data.onu)
                    ? data.onu
                    : data && !Array.isArray(data) && Array.isArray(data.onus)
                      ? data.onus
                      : null;
  return rows as OnuRow[] | null;
}

async function hsgqFetchEndpoint(
  baseUrl: string,
  login: LoginResult,
  endpoint: string,
  method: "GET" | "POST" = "GET",
  body?: unknown,
): Promise<{ url: string; status: number; text: string }> {
  const url = joinUrl(baseUrl, endpoint);
  const headers: Record<string, string> = {
    "X-Token": login.token,
    "Token": login.token,
    "Accept": "application/json, text/plain, */*",
    "Origin": baseUrl,
    "Referer": `${baseUrl}/`,
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
  };
  if (method === "POST") headers["Content-Type"] = "application/json";
  if (login.cookie) headers["Cookie"] = login.cookie;
  const res = await fetchWithTimeout(url, { method, headers, body: body ? JSON.stringify(body) : undefined }, 15000);
  const text = await res.text();
  return { url, status: res.status, text };
}

async function hsgqOnuTable(baseUrl: string, login: LoginResult, endpoint = "/onutable"): Promise<OnuRow[]> {
  const candidates = Array.from(new Set([
    endpoint,
    "/onutable",
    "/onutable?form=query",
    "/onu_allow",
    "/api/onu",
  ]));
  const attempts: string[] = [];
  for (const ep of candidates) {
    const requestShapes: Array<{ label: string; method: "GET" | "POST"; body?: unknown }> = [
      { label: ep, method: "GET" },
      { label: `${ep} POST`, method: "POST", body: { method: "get", param: {} } },
    ];
    let foundAuthReject = false;
    for (const shape of requestShapes) {
      let attempt: { url: string; status: number; text: string };
      try {
        attempt = await hsgqFetchEndpoint(baseUrl, login, ep, shape.method, shape.body);
      } catch (e) {
        attempts.push(`${shape.label} → ${(e as Error).message}`);
        continue;
      }
      if (attempt.status !== 200) {
        attempts.push(`${shape.label} HTTP ${attempt.status}`);
        continue;
      }
      const text = attempt.text?.trim() ?? "";
      if (!text) {
        attempts.push(`${shape.label} → empty body (HTTP 200)`);
        continue;
      }
      let body: { code?: number; message?: string } | unknown;
      try {
        body = JSON.parse(text);
      } catch {
        attempts.push(`${shape.label} → non-JSON: ${text.slice(0, 80).replace(/\s+/g, " ")}`);
        continue;
      }
      const rows = extractOnuRows(body);
      const meta = body as { code?: number; message?: string };
      if (rows && (meta.code === undefined || meta.code === 1)) return rows;
      if (meta.code !== 1) {
        const message = meta.message ?? "";
        if (/token/i.test(message)) foundAuthReject = true;
        attempts.push(`${shape.label} → code ${meta.code} ${message}`.trim());
        continue;
      }
      return [];
    }
    if (foundAuthReject) break;
  }
  throw new Error(
    `ONU table পাওয়া যায়নি। চেষ্টা: ${attempts.join(" | ")}. ` +
    `সম্ভাব্য কারণ: (1) HSGQ session/cookie reject (multi-login conflict — GUI থেকে logout করুন), ` +
    `(2) এই user-এর ONU view permission নেই, (3) firmware-এ endpoint path আলাদা — Endpoint ONU field-এ সঠিক path দিন।`,
  );
}

export const syncOltDirect = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { oltId: string }) => z.object({ oltId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<DirectSyncResult> => {
    const { data: dev, error } = await context.supabase
      .from("olt_devices")
      .select("id, ip, mgmt_port, username, password, ports, brand, agent_token, api_base_url, endpoint_onu")
      .eq("id", data.oltId)
      .single();
    if (error || !dev) throw new Error("OLT পাওয়া যায়নি");
    if (!dev.username || !dev.password) throw new Error("OLT username/password সেট করুন");

    // For HSGQ/VSOL the web GUI port (often 1212) is needed, not SSH/Telnet/SNMP.
    // Fall back to 1212 when the stored mgmt_port is a non-HTTP default (22/23/161).
    const portFallback = [22, 23, 161].includes(dev.mgmt_port) ? 1212 : dev.mgmt_port;
    const baseUrl = normalizeHsgqBaseUrl(dev.api_base_url || `http://${dev.ip}:${portFallback}`, portFallback);
    const onuEndpoint = normalizeHsgqEndpoint(dev.endpoint_onu);
    const startedAt = Date.now();
    let status = 500;
    let ok = false;
    let errorMessage: string | null = null;
    let onuCount = 0;
    let portsPayload: Array<{ index: number; total: number; online: number; los: number }> = [];

    try {
      const token = await hsgqLogin(baseUrl, dev.username, dev.password);
      const rows = await hsgqOnuTable(baseUrl, token, onuEndpoint);

      // Aggregate per PON port
      const map = new Map<number, { total: number; online: number; los: number }>();
      for (let i = 1; i <= dev.ports; i++) map.set(i, { total: 0, online: 0, los: 0 });
      for (const r of rows) {
        const slot = map.get(r.port_id) ?? { total: 0, online: 0, los: 0 };
        slot.total += 1;
        if (String(r.status).toLowerCase() === "online") slot.online += 1;
        map.set(r.port_id, slot);
      }
      portsPayload = Array.from(map.entries())
        .sort(([a], [b]) => a - b)
        .map(([index, v]) => ({ index, total: v.total, online: v.online, los: v.los }));
      onuCount = portsPayload.reduce((s, p) => s + p.online, 0);

      // Update device
      const { error: updErr } = await context.supabase
        .from("olt_devices")
        .update({
          status: "online",
          online: onuCount,
          onu: rows.length,
          last_seen: new Date().toISOString(),
          last_payload: { source: "direct", ports: portsPayload, total_onus: rows.length },
          last_payload_at: new Date().toISOString(),
          last_ingest_error: null,
          last_ingest_error_at: null,
        })
        .eq("id", dev.id);
      if (updErr) throw new Error(`DB update: ${updErr.message}`);

      // Upsert port stats
      const psRows = portsPayload.map((p) => ({
        olt_id: dev.id,
        port_index: p.index,
        total_onu: p.total,
        online: p.online,
        offline: Math.max(0, p.total - p.online),
        los: p.los,
        util: p.total ? Math.round((p.online / p.total) * 100) : 0,
        captured_at: new Date().toISOString(),
      }));
      if (psRows.length) {
        const { error: psErr } = await context.supabase
          .from("olt_port_stats")
          .upsert(psRows, { onConflict: "olt_id,port_index" });
        if (psErr) throw new Error(`Port stats: ${psErr.message}`);
      }

      ok = true;
      status = 200;
    } catch (e) {
      errorMessage = (e as Error).message;
      try {
        await context.supabase
          .from("olt_devices")
          .update({
            status: "offline",
            last_ingest_error: errorMessage,
            last_ingest_error_at: new Date().toISOString(),
          })
          .eq("id", dev.id);
      } catch { /* ignore backend status update failures */ }
    }

    // Log attempt (best-effort)
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (context.supabase.from("olt_ingest_logs") as any).insert({
        olt_id: dev.id,
        olt_id_raw: dev.id,
        status_code: status,
        ok,
        error_message: errorMessage,
        payload: { source: "direct_sync", ports: portsPayload, online: onuCount },
        ip: null,
        user_agent: `direct-sync (${Date.now() - startedAt}ms)`,
      });
    } catch { /* ignore */ }

    if (!ok) {
      return {
        ok: false,
        online: 0,
        ports: [],
        totalOnus: 0,
        fallback: true,
        error: errorMessage ?? "Sync ব্যর্থ",
      };
    }
    return { ok, online: onuCount, ports: portsPayload, totalOnus: portsPayload.reduce((s, p) => s + p.total, 0) };
  });

export const testHsgqConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { apiBaseUrl?: string; ip: string; mgmtPort?: number; username: string; password: string; endpointOnu?: string }) =>
    z.object({
      apiBaseUrl: z.string().optional().nullable(),
      ip: z.string().min(1),
      mgmtPort: z.number().int().min(1).max(65535).optional(),
      username: z.string().min(1),
      password: z.string().min(1),
      endpointOnu: z.string().optional().nullable(),
    }).parse(d))
  .handler(async ({ data }) => {
    const startedAt = Date.now();
    try {
      const port = data.mgmtPort && ![22, 23, 161].includes(data.mgmtPort) ? data.mgmtPort : 1212;
      const baseUrl = normalizeHsgqBaseUrl(data.apiBaseUrl || `http://${data.ip}:${port}`, port);
      const endpoint = normalizeHsgqEndpoint(data.endpointOnu);
      const loginStart = Date.now();
      const token = await hsgqLogin(baseUrl, data.username, data.password);
      const loginMs = Date.now() - loginStart;
      const onuStart = Date.now();
      const rows = await hsgqOnuTable(baseUrl, token, endpoint);
      const onuMs = Date.now() - onuStart;
      return {
        ok: true,
        baseUrl,
        endpoint,
        loginMs,
        onuMs,
        totalMs: Date.now() - startedAt,
        onuCount: rows.length,
      };
    } catch (e) {
      return {
        ok: false,
        error: (e as Error).message,
        totalMs: Date.now() - startedAt,
      };
    }
  });
