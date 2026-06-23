import { useCallback, useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { listIngestLogs } from "@/lib/olt.functions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { AlertCircle, CheckCircle2, RefreshCw, FileWarning, Eye } from "lucide-react";
import { toBn } from "@/lib/isp-data";

type LogRow = {
  id: string;
  olt_id: string | null;
  olt_id_raw: string | null;
  status_code: number;
  ok: boolean;
  error_message: string | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  error_details: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  payload: any;
  ip: string | null;
  user_agent: string | null;
  created_at: string;
};

export function IngestLogsPanel({
  olts,
  refreshTick,
}: {
  olts: Array<{ dbId: string; name: string; id: string; lastPayload?: unknown; lastPayloadAt?: string | null; lastIngestError?: string | null; lastIngestErrorAt?: string | null }>;
  refreshTick: number;
}) {
  const list = useServerFn(listIngestLogs);
  const [rows, setRows] = useState<LogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [oltFilter, setOltFilter] = useState<string>("all");
  const [onlyErrors, setOnlyErrors] = useState(false);
  const [viewLog, setViewLog] = useState<LogRow | null>(null);
  const [viewOlt, setViewOlt] = useState<typeof olts[number] | null>(null);

  const reload = useCallback(async () => {
    try {
      setLoading(true);
      const res = await list({
        data: {
          oltId: oltFilter === "all" ? undefined : oltFilter,
          onlyErrors,
          limit: 100,
        },
      });
      setRows(res.logs as unknown as LogRow[]);
    } finally {
      setLoading(false);
    }
  }, [list, oltFilter, onlyErrors]);

  useEffect(() => { reload(); }, [reload, refreshTick]);

  const nameById = useMemo(() => {
    const m = new Map<string, string>();
    olts.forEach((o) => m.set(o.dbId, `${o.name} (${o.id})`));
    return m;
  }, [olts]);

  const errorCount = rows.filter((r) => !r.ok).length;

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-lg bg-amber-500/15 text-amber-600">
            <FileWarning className="h-4 w-4" />
          </div>
          <div>
            <div className="font-bold">ইনজেশন এরর লগ</div>
            <div className="text-xs text-muted-foreground">
              এজেন্টের POST অ্যাটেম্পট, ভ্যালিডেশন এরর ও সর্বশেষ পেলোড
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="border-0 bg-rose-500/15 text-rose-600">
            এরর {toBn(errorCount)}
          </Badge>
          <Badge className="border-0 bg-emerald-500/15 text-emerald-600">
            সফল {toBn(rows.length - errorCount)}
          </Badge>
          <Select value={oltFilter} onValueChange={setOltFilter}>
            <SelectTrigger className="w-[180px]"><SelectValue placeholder="OLT" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">সব OLT</SelectItem>
              {olts.map((o) => (
                <SelectItem key={o.dbId} value={o.dbId}>{o.name} ({o.id})</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant={onlyErrors ? "default" : "outline"}
            size="sm"
            onClick={() => setOnlyErrors((v) => !v)}
            className={onlyErrors ? "bg-rose-600 hover:bg-rose-700 text-white" : ""}
          >
            <AlertCircle className="mr-1 h-3 w-3" /> শুধু এরর
          </Button>
          <Button variant="outline" size="sm" onClick={reload}>
            <RefreshCw className="mr-1 h-3 w-3" /> রিফ্রেশ
          </Button>
        </div>
      </div>

      {/* Per-OLT last received summary */}
      {olts.length > 0 && (
        <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {olts.map((o) => {
            const hasErr = !!o.lastIngestError;
            return (
              <div key={o.dbId} className="rounded-lg border border-border bg-accent/20 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="truncate font-semibold">{o.name} <span className="text-muted-foreground">({o.id})</span></div>
                  <Button size="sm" variant="ghost" className="h-6 px-2" onClick={() => setViewOlt(o)}>
                    <Eye className="h-3 w-3" />
                  </Button>
                </div>
                <div className="mt-1 text-muted-foreground">
                  সর্বশেষ পেলোড: {o.lastPayloadAt ? new Date(o.lastPayloadAt).toLocaleString() : "—"}
                </div>
                {hasErr ? (
                  <div className="mt-1 truncate text-rose-600" title={o.lastIngestError ?? ""}>
                    এরর: {o.lastIngestError}
                    {o.lastIngestErrorAt && <span className="ml-1 text-muted-foreground">· {new Date(o.lastIngestErrorAt).toLocaleString()}</span>}
                  </div>
                ) : (
                  <div className="mt-1 flex items-center gap-1 text-emerald-600">
                    <CheckCircle2 className="h-3 w-3" /> কোনো এরর নেই
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-xs">
          <thead className="bg-accent/30 text-left text-muted-foreground">
            <tr>
              <th className="px-3 py-2">সময়</th>
              <th className="px-3 py-2">OLT</th>
              <th className="px-3 py-2">স্ট্যাটাস</th>
              <th className="px-3 py-2">এরর</th>
              <th className="px-3 py-2">IP</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="px-3 py-6 text-center text-muted-foreground">লোড হচ্ছে…</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={6} className="px-3 py-6 text-center text-muted-foreground">কোনো লগ নেই।</td></tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id} className="border-t border-border">
                  <td className="px-3 py-2 whitespace-nowrap">{new Date(r.created_at).toLocaleString()}</td>
                  <td className="px-3 py-2">{r.olt_id ? (nameById.get(r.olt_id) ?? r.olt_id) : <span className="text-muted-foreground">— (raw: {r.olt_id_raw ?? "n/a"})</span>}</td>
                  <td className="px-3 py-2">
                    <Badge className={`border-0 ${r.ok ? "bg-emerald-500/15 text-emerald-600" : "bg-rose-500/15 text-rose-600"}`}>
                      {r.status_code}
                    </Badge>
                  </td>
                  <td className="px-3 py-2 max-w-[260px] truncate text-rose-600" title={r.error_message ?? ""}>
                    {r.error_message ?? (r.ok ? "—" : "Unknown")}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap text-muted-foreground">{r.ip ?? "—"}</td>
                  <td className="px-3 py-2">
                    <Button size="sm" variant="ghost" className="h-7" onClick={() => setViewLog(r)}>
                      <Eye className="mr-1 h-3 w-3" /> দেখুন
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Dialog open={!!viewLog} onOpenChange={(o) => !o && setViewLog(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>লগ ডিটেইল · {viewLog?.status_code}</DialogTitle>
            <DialogDescription>
              {viewLog && new Date(viewLog.created_at).toLocaleString()} · {viewLog?.olt_id ? nameById.get(viewLog.olt_id) ?? viewLog.olt_id : `raw OLT: ${viewLog?.olt_id_raw ?? "n/a"}`}
            </DialogDescription>
          </DialogHeader>
          {viewLog && (
            <div className="space-y-3 text-xs">
              {viewLog.error_message && (
                <div>
                  <div className="mb-1 font-semibold text-rose-600">এরর মেসেজ</div>
                  <div className="rounded bg-rose-500/10 p-2 text-rose-700">{viewLog.error_message}</div>
                </div>
              )}
              {viewLog.error_details && (
                <div>
                  <div className="mb-1 font-semibold">ভ্যালিডেশন ডিটেইল</div>
                  <pre className="max-h-48 overflow-auto rounded bg-accent/40 p-2">{JSON.stringify(viewLog.error_details, null, 2)}</pre>
                </div>
              )}
              <div>
                <div className="mb-1 font-semibold">পেলোড</div>
                <pre className="max-h-72 overflow-auto rounded bg-accent/40 p-2">{viewLog.payload ? JSON.stringify(viewLog.payload, null, 2) : "— (no body captured)"}</pre>
              </div>
              <div className="text-muted-foreground">
                IP: {viewLog.ip ?? "—"} · UA: {viewLog.user_agent ?? "—"}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!viewOlt} onOpenChange={(o) => !o && setViewOlt(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>সর্বশেষ পেলোড · {viewOlt?.name}</DialogTitle>
            <DialogDescription>
              {viewOlt?.lastPayloadAt ? new Date(viewOlt.lastPayloadAt).toLocaleString() : "এখনো কোনো পেলোড আসেনি"}
            </DialogDescription>
          </DialogHeader>
          {viewOlt && (
            <div className="space-y-3 text-xs">
              {viewOlt.lastIngestError && (
                <div>
                  <div className="mb-1 font-semibold text-rose-600">সর্বশেষ এরর</div>
                  <div className="rounded bg-rose-500/10 p-2 text-rose-700">
                    {viewOlt.lastIngestError}
                    {viewOlt.lastIngestErrorAt && <span className="ml-1 text-muted-foreground">· {new Date(viewOlt.lastIngestErrorAt).toLocaleString()}</span>}
                  </div>
                </div>
              )}
              <div>
                <div className="mb-1 font-semibold">পেলোড</div>
                <pre className="max-h-80 overflow-auto rounded bg-accent/40 p-2">{viewOlt.lastPayload ? JSON.stringify(viewOlt.lastPayload, null, 2) : "—"}</pre>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
