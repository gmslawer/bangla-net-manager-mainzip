import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { PageHeader } from "@/components/module-shell";
import { toBn } from "@/lib/isp-data";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Plus, RefreshCw, Server, Search, Trash2, Loader2, CheckCircle2, XCircle, Activity, Wifi, Download, Pencil, Eye, EyeOff, Radio, KeyRound, Copy } from "lucide-react";
import { toast } from "sonner";
import {
  listOlts, upsertOlt, deleteOlt as deleteOltFn, regenerateAgentToken, getOltPortStats, syncOltDirect, testHsgqConnection,
} from "@/lib/olt.functions";
import { IngestLogsPanel } from "@/components/olt/IngestLogsPanel";

export const Route = createFileRoute("/admin/olt")({ component: Page });

type Protocol = "ssh" | "telnet" | "snmp";
type Olt = {
  dbId: string;
  id: string; name: string; ip: string; brand: string;
  ports: number; onu: number; online: number; status: "online" | "offline";
  username?: string | null; password?: string | null;
  protocol: Protocol; mgmtPort: number;
  apiBaseUrl?: string | null;
  endpointOnu?: string | null;
  endpointStatus?: string | null;
  agentToken: string;
  lastSeen?: string | null;
  lastPayload?: unknown;
  lastPayloadAt?: string | null;
  lastIngestError?: string | null;
  lastIngestErrorAt?: string | null;
};

const BRANDS = ["VSOL", "HSGQ", "CData", "Huawei", "BDCOM", "ZTE"] as const;
const DEFAULT_PORT: Record<Protocol, number> = { ssh: 22, telnet: 23, snmp: 161 };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function rowToOlt(r: any): Olt {
  return {
    dbId: r.id,
    id: r.display_id,
    name: r.name,
    ip: r.ip,
    brand: r.brand,
    ports: r.ports,
    onu: r.onu,
    online: r.online,
    status: r.status,
    username: r.username,
    password: r.password,
    protocol: r.protocol,
    mgmtPort: r.mgmt_port,
    apiBaseUrl: r.api_base_url,
    endpointOnu: r.endpoint_onu,
    endpointStatus: r.endpoint_status,
    agentToken: r.agent_token,
    lastSeen: r.last_seen,
    lastPayload: r.last_payload,
    lastPayloadAt: r.last_payload_at,
    lastIngestError: r.last_ingest_error,
    lastIngestErrorAt: r.last_ingest_error_at,
  };
}

function Page() {
  const list = useServerFn(listOlts);
  const remove = useServerFn(deleteOltFn);
  const sync = useServerFn(syncOltDirect);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const syncingRef = useRef(new Set<string>());
  const oltsRef = useRef<Olt[]>([]);
  const [olts, setOlts] = useState<Olt[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [brand, setBrand] = useState<string>("all");
  const [status, setStatus] = useState<string>("all");
  const [live, setLive] = useState(true);
  const [tick, setTick] = useState(0);
  const [syncInterval, setSyncInterval] = useState<number>(() => {
    if (typeof window === "undefined") return 30;
    const v = Number(window.localStorage.getItem("olt.syncIntervalSec"));
    return v >= 5 && v <= 600 ? v : 30;
  });
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem("olt.syncIntervalSec", String(syncInterval));
    }
  }, [syncInterval]);

  const [addOpen, setAddOpen] = useState(false);
  const [editOf, setEditOf] = useState<Olt | null>(null);
  const [detailsOf, setDetailsOf] = useState<Olt | null>(null);
  const [scanOf, setScanOf] = useState<Olt | null>(null);
  const [confirmDel, setConfirmDel] = useState<Olt | null>(null);

  const reload = useCallback(async () => {
    try {
      const res = await list();
      setOlts(res.olts.map(rowToOlt));
    } catch (e) {
      toast.error("OLT লিস্ট লোড করা যায়নি: " + (e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [list]);

  useEffect(() => { reload(); }, [reload]);

  // Live polling from DB (agent pushes update last_seen / online)
  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => {
      reload();
      setTick((x) => x + 1);
    }, 10000);
    return () => clearInterval(t);
  }, [live, reload]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return olts.filter((o) =>
      (brand === "all" || o.brand === brand) &&
      (status === "all" || o.status === status) &&
      (!s || o.name.toLowerCase().includes(s) || o.ip.includes(s) || o.id.toLowerCase().includes(s))
    );
  }, [olts, q, brand, status]);

  const totalPorts = filtered.reduce((a, b) => a + b.ports, 0);
  const totalOnu = filtered.reduce((a, b) => a + b.onu, 0);
  const totalOnline = filtered.reduce((a, b) => a + b.online, 0);
  const upCount = filtered.filter((o) => o.status === "online").length;

  const deleteOlt = async () => {
    if (!confirmDel) return;
    try {
      await remove({ data: { id: confirmDel.dbId } });
      toast.success(`${confirmDel.name} ডিলিট হয়েছে`);
      setConfirmDel(null);
      reload();
    } catch (e) {
      toast.error("ডিলিট ব্যর্থ: " + (e as Error).message);
    }
  };

  const runSync = useCallback(async (o: Olt, silent = false) => {
    if (syncingRef.current.has(o.dbId)) return;
    syncingRef.current.add(o.dbId);
    setSyncingId(o.dbId);
    try {
      const r = await sync({ data: { oltId: o.dbId } });
      if (!r.ok) {
        if (!silent) toast.error(`${o.name} sync ব্যর্থ: ${r.error ?? "OLT থেকে ডাটা পাওয়া যায়নি"}`);
        reload();
        return;
      }
      if (!silent) toast.success(`${o.name}: ${toBn(r.online)} ONU অনলাইন (${toBn(r.ports.length)} পোর্ট)`);
      reload();
    } catch (e) {
      if (!silent) toast.error(`${o.name} sync ব্যর্থ: ${(e as Error).message}`);
    } finally {
      syncingRef.current.delete(o.dbId);
      setSyncingId((id) => (id === o.dbId ? null : id));
    }
  }, [sync, reload]);

  useEffect(() => {
    oltsRef.current = olts;
  }, [olts]);

  // Auto-sync HSGQ-style devices on the configured interval
  useEffect(() => {
    if (!live) return;
    const isDirect = (o: Olt) => !!o.username && !!o.password && (o.brand === "HSGQ" || o.brand === "VSOL");
    const syncDirects = () => oltsRef.current.filter(isDirect).forEach((o) => runSync(o, true));
    const initial = setTimeout(syncDirects, 500);
    const t = setInterval(syncDirects, Math.max(5, syncInterval) * 1000);
    return () => { clearTimeout(initial); clearInterval(t); };
  }, [live, runSync, syncInterval]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="OLT ম্যানেজমেন্ট"
        subtitle="VSOL, HSGQ, CData, Huawei, BDCOM, ZTE সাপোর্টসহ লাইভ এজেন্ট ইনজেশন।"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={live ? "default" : "outline"}
              size="sm"
              onClick={() => { setLive((v) => !v); toast.message(live ? "লাইভ আপডেট বন্ধ" : "লাইভ আপডেট চালু"); }}
              className={live ? "bg-emerald-600 hover:bg-emerald-700 text-white" : ""}
            >
              <Radio className={`mr-1 h-4 w-4 ${live ? "animate-pulse" : ""}`} />
              {live ? `লাইভ · ${toBn(tick)}` : "লাইভ অফ"}
            </Button>
            <div className="flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1">
              <Label htmlFor="olt-interval" className="text-xs text-muted-foreground">Sync প্রতি</Label>
              <Input
                id="olt-interval"
                type="number"
                min={5}
                max={600}
                value={syncInterval}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n)) setSyncInterval(Math.min(600, Math.max(5, Math.round(n))));
                }}
                className="h-7 w-16 text-center"
              />
              <span className="text-xs text-muted-foreground">সেকেন্ড</span>
            </div>
            <Button variant="outline" onClick={reload}><RefreshCw className="mr-1 h-4 w-4" /> রিফ্রেশ</Button>
            <Button className="gradient-brand text-white" onClick={() => setAddOpen(true)}>
              <Plus className="mr-1 h-4 w-4" /> নতুন OLT
            </Button>
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={<Server className="h-4 w-4" />} label="মোট OLT" value={toBn(filtered.length)} sub={`অনলাইন ${toBn(upCount)}`} />
        <StatCard icon={<Wifi className="h-4 w-4" />} label="মোট PON পোর্ট" value={toBn(totalPorts)} />
        <StatCard icon={<Activity className="h-4 w-4" />} label="মোট ONU" value={toBn(totalOnu)} sub={`অনলাইন ${toBn(totalOnline)}`} />
        <StatCard icon={<CheckCircle2 className="h-4 w-4" />} label="ONU হেল্থ"
          value={totalOnu ? `${toBn(Math.round((totalOnline / totalOnu) * 100))}%` : "—"}
          sub="অনলাইন/মোট" />
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="নাম, IP বা ID দিয়ে খুঁজুন" className="pl-8" />
        </div>
        <Select value={brand} onValueChange={setBrand}>
          <SelectTrigger className="w-[150px]"><SelectValue placeholder="ব্র্যান্ড" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">সব ব্র্যান্ড</SelectItem>
            {BRANDS.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-[140px]"><SelectValue placeholder="স্ট্যাটাস" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">সব স্ট্যাটাস</SelectItem>
            <SelectItem value="online">অনলাইন</SelectItem>
            <SelectItem value="offline">অফলাইন</SelectItem>
          </SelectContent>
        </Select>
        {(q || brand !== "all" || status !== "all") && (
          <Button variant="ghost" size="sm" onClick={() => { setQ(""); setBrand("all"); setStatus("all"); }}>ক্লিয়ার</Button>
        )}
      </div>

      {loading ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" /> লোড হচ্ছে…
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          কোনো OLT পাওয়া যায়নি। উপরের <b>নতুন OLT</b> বাটন থেকে যোগ করুন।
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {filtered.map((o) => {
            const healthPct = o.onu ? Math.round((o.online / o.onu) * 100) : 0;
            const lastSeen = o.lastSeen ? new Date(o.lastSeen) : null;
            return (
              <div key={o.dbId} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="grid h-11 w-11 place-items-center rounded-xl gradient-brand text-white"><Server className="h-5 w-5" /></div>
                    <div>
                      <div className="font-bold">{o.name}</div>
                      <div className="text-xs text-muted-foreground">{o.brand} · {o.ip}</div>
                    </div>
                  </div>
                  <Badge className={`border-0 ${o.status === "online" ? "bg-emerald-500/15 text-emerald-600" : "bg-rose-500/15 text-rose-600"}`}>
                    {o.status === "online" ? "অনলাইন" : "অফলাইন"}
                  </Badge>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-lg bg-accent/40 p-2"><div className="text-muted-foreground">PON পোর্ট</div><div className="text-base font-bold">{toBn(o.ports)}</div></div>
                  <div className="rounded-lg bg-accent/40 p-2"><div className="text-muted-foreground">মোট ONU</div><div className="text-base font-bold">{toBn(o.onu)}</div></div>
                  <div className="rounded-lg bg-emerald-500/10 p-2"><div className="text-muted-foreground">অনলাইন</div><div className="text-base font-bold text-emerald-600">{toBn(o.online)}</div></div>
                </div>
                <div className="mt-3">
                  <div className="mb-1 flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>হেল্থ {live && o.status === "online" && <span className="ml-1 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />}</span>
                    <span className="font-mono">{toBn(healthPct)}%</span>
                  </div>
                  <Progress value={healthPct} className="h-1.5" />
                </div>
                {lastSeen && (
                  <div className="mt-2 text-[11px] text-muted-foreground">
                    এজেন্ট লাস্ট সিন: {lastSeen.toLocaleString()}
                  </div>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  {!!o.username && !!o.password && (o.brand === "HSGQ" || o.brand === "VSOL") && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1 min-w-[110px] border-emerald-500/40 text-emerald-700 hover:bg-emerald-500/10"
                      disabled={syncingId === o.dbId}
                      onClick={() => runSync(o)}
                    >
                      {syncingId === o.dbId
                        ? <><Loader2 className="mr-1 h-3 w-3 animate-spin" /> Sync...</>
                        : <><Wifi className="mr-1 h-3 w-3" /> এখনই Sync</>}
                    </Button>
                  )}
                  <Button size="sm" variant="outline" className="flex-1 min-w-[110px]" onClick={() => setScanOf(o)}>
                    <RefreshCw className="mr-1 h-3 w-3" /> পোর্ট স্ক্যান
                  </Button>
                  <Button size="sm" className="flex-1 min-w-[80px] gradient-brand text-white" onClick={() => setDetailsOf(o)}>বিস্তারিত</Button>
                  <Button size="sm" variant="outline" onClick={() => setEditOf(o)} aria-label="এডিট">
                    <Pencil className="h-3 w-3" />
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setConfirmDel(o)} aria-label="ডিলিট">
                    <Trash2 className="h-3 w-3 text-rose-600" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <IngestLogsPanel olts={olts} refreshTick={tick} />

      <OltFormDialog
        mode="add"
        open={addOpen}
        onOpenChange={setAddOpen}
        onSaved={reload}
        existingDisplayIds={olts.map((o) => o.id)}
      />
      <OltFormDialog
        mode="edit"
        initial={editOf}
        open={!!editOf}
        onOpenChange={(o) => !o && setEditOf(null)}
        onSaved={reload}
        existingDisplayIds={olts.map((o) => o.id)}
      />
      <DetailsDialog olt={detailsOf} onOpenChange={(o) => !o && setDetailsOf(null)} />
      <PortScanDialog olt={scanOf} onOpenChange={(o) => !o && setScanOf(null)} />
      <Dialog open={!!confirmDel} onOpenChange={(o) => !o && setConfirmDel(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>OLT ডিলিট করবেন?</DialogTitle>
            <DialogDescription>{confirmDel?.name} ({confirmDel?.ip}) পার্মানেন্টলি মুছে যাবে।</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDel(null)}>বাতিল</Button>
            <Button className="bg-rose-600 hover:bg-rose-700 text-white" onClick={deleteOlt}>ডিলিট</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StatCard({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">{icon}<span>{label}</span></div>
      <div className="mt-1 text-2xl font-bold">{value}</div>
      {sub && <div className="text-[11px] text-muted-foreground">{sub}</div>}
    </div>
  );
}

// ============ Add / Edit OLT ============
function normalizeApiBaseUrlForSave(raw: string, brand: string, fallbackPort?: number) {
  if (!raw.trim() || !["HSGQ", "VSOL"].includes(brand)) return raw.trim();
  try {
    const url = new URL(raw.trim());
    if (url.protocol === "http:" && !url.port && fallbackPort) {
      url.port = String(fallbackPort);
    }
    return url.origin;
  } catch {
    return raw.trim();
  }
}

function normalizeOnuEndpointForSave(raw: string, brand: string) {
  const endpoint = raw.trim();
  if (["HSGQ", "VSOL"].includes(brand) && (!endpoint || endpoint === "/" || endpoint === "/api/onu")) return "/onutable";
  return endpoint;
}

function OltFormDialog({ mode, open, onOpenChange, onSaved, existingDisplayIds, initial }: {
  mode: "add" | "edit";
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onSaved: () => void;
  existingDisplayIds: string[];
  initial?: Olt | null;
}) {
  const save = useServerFn(upsertOlt);
  const regen = useServerFn(regenerateAgentToken);
  const testConn = useServerFn(testHsgqConnection);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<null | { ok: boolean; msg: string }>(null);

  const [name, setName] = useState("");
  const [brand, setBrand] = useState<string>("VSOL");
  const [ip, setIp] = useState("");
  const [ports, setPorts] = useState("8");
  const [onu, setOnu] = useState("0");
  const [status, setStatus] = useState<"online" | "offline">("online");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [protocol, setProtocol] = useState<Protocol>("ssh");
  const [mgmtPort, setMgmtPort] = useState<string>("22");
  const [apiBaseUrl, setApiBaseUrl] = useState("");
  const [endpointOnu, setEndpointOnu] = useState("");
  const [endpointStatus, setEndpointStatus] = useState("");
  const [agentToken, setAgentToken] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open && mode === "edit" && initial) {
      setName(initial.name); setBrand(initial.brand); setIp(initial.ip);
      setPorts(String(initial.ports)); setOnu(String(initial.onu));
      setStatus(initial.status);
      setUsername(initial.username ?? ""); setPassword(initial.password ?? "");
      setProtocol(initial.protocol);
      setMgmtPort(String(initial.mgmtPort ?? DEFAULT_PORT[initial.protocol]));
      setApiBaseUrl(initial.apiBaseUrl ?? "");
      setEndpointOnu(initial.endpointOnu ?? "/onutable");
      setEndpointStatus(initial.endpointStatus ?? "/api/status");
      setAgentToken(initial.agentToken);
    }
    if (open && mode === "add") {
      setName(""); setBrand("VSOL"); setIp(""); setPorts("8"); setOnu("0");
      setStatus("online"); setUsername(""); setPassword(""); setShowPw(false);
      setProtocol("ssh"); setMgmtPort("22");
      setApiBaseUrl(""); setEndpointOnu("/onutable"); setEndpointStatus("");
      setAgentToken("");
    }
  }, [open, mode, initial]);

  const onProtocolChange = (p: Protocol) => { setProtocol(p); setMgmtPort(String(DEFAULT_PORT[p])); };

  const submit = async () => {
    if (!name.trim()) return toast.error("নাম দিন");
    if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) return toast.error("সঠিক IP দিন (যেমন 10.10.50.1)");
    if (!username.trim()) return toast.error("ইউজারনেম দিন");
    if (!password) return toast.error("পাসওয়ার্ড দিন");
    const mp = Number(mgmtPort);
    if (!mp || mp < 1 || mp > 65535) return toast.error("সঠিক ম্যানেজমেন্ট পোর্ট দিন (1–65535)");
    const portFallback = [22, 23, 161].includes(mp) ? 1212 : mp;
    const cleanApiBaseUrl = normalizeApiBaseUrlForSave(apiBaseUrl, brand, portFallback);
    const cleanEndpointOnu = normalizeOnuEndpointForSave(endpointOnu, brand);
    if (cleanApiBaseUrl && !/^https?:\/\//.test(cleanApiBaseUrl)) return toast.error("API base URL http:// বা https:// দিয়ে শুরু হওয়া দরকার");

    const display_id = initial?.id ?? `OLT-${String(existingDisplayIds.length + 1).padStart(2, "0")}`;
    setSubmitting(true);
    try {
      const { olt } = await save({
        data: {
          id: initial?.dbId,
          display_id,
          name: name.trim(),
          ip,
          brand,
          ports: Number(ports) || 0,
          onu: Number(onu) || 0,
          status,
          username: username.trim(),
          password,
          protocol,
          mgmt_port: mp,
          api_base_url: cleanApiBaseUrl || null,
          endpoint_onu: cleanEndpointOnu || null,
          endpoint_status: endpointStatus || null,
        },
      });
      setAgentToken(olt.agent_token);
      toast.success(mode === "edit" ? "আপডেট হয়েছে" : `${olt.name} যোগ হয়েছে`);
      onSaved();
      if (mode === "add") onOpenChange(false);
    } catch (e) {
      toast.error("সেভ ব্যর্থ: " + (e as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const regenerate = async () => {
    if (!initial?.dbId) return;
    try {
      const res = await regen({ data: { id: initial.dbId } });
      setAgentToken(res.token);
      toast.success("নতুন এজেন্ট টোকেন জেনারেট হয়েছে");
      onSaved();
    } catch (e) {
      toast.error("টোকেন রিজেনারেট ব্যর্থ: " + (e as Error).message);
    }
  };

  const runTest = async () => {
    if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) return toast.error("সঠিক IP দিন");
    if (!username.trim() || !password) return toast.error("ইউজারনেম/পাসওয়ার্ড দিন");
    const mp = Number(mgmtPort) || undefined;
    const portFallback = mp && ![22, 23, 161].includes(mp) ? mp : 1212;
    const cleanApiBaseUrl = normalizeApiBaseUrlForSave(apiBaseUrl, brand, portFallback);
    const cleanEndpointOnu = normalizeOnuEndpointForSave(endpointOnu, brand);
    setTesting(true);
    setTestResult(null);
    try {
      const res = await testConn({
        data: {
          apiBaseUrl: cleanApiBaseUrl || undefined,
          ip,
          mgmtPort: mp,
          username: username.trim(),
          password,
          endpointOnu: cleanEndpointOnu || undefined,
        },
      });
      if (res.ok) {
        const msg = `সফল • ${res.onuCount} ONU • লগিন ${res.loginMs}ms • ONU ${res.onuMs}ms`;
        setTestResult({ ok: true, msg });
        toast.success("কানেকশন টেস্ট সফল");
      } else {
        setTestResult({ ok: false, msg: res.error ?? "ব্যর্থ" });
        toast.error("টেস্ট ব্যর্থ: " + (res.error ?? ""));
      }
    } catch (e) {
      const msg = (e as Error).message;
      setTestResult({ ok: false, msg });
      toast.error("টেস্ট ব্যর্থ: " + msg);
    } finally {
      setTesting(false);
    }
  };

  const isEdit = mode === "edit";
  const ingestUrl = (() => {
    const projectId = (import.meta.env.VITE_SUPABASE_PROJECT_ID as string | undefined) ?? "";
    if (typeof window !== "undefined") {
      const host = window.location.host;
      // Workspace-only preview hosts are not reachable by external agents.
      // Use the stable lovable.app URL instead.
      if (host.endsWith(".lovableproject.com") || host.includes("id-preview--")) {
        const m = host.match(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/);
        const id = m?.[1] ?? projectId;
        if (id) return `https://project--${id}-dev.lovable.app/api/public/olt/ingest`;
      }
      return `${window.location.origin}/api/public/olt/ingest`;
    }
    if (projectId) return `https://project--${projectId}-dev.lovable.app/api/public/olt/ingest`;
    return "/api/public/olt/ingest";
  })();
  const sampleCurl = initial && agentToken
    ? `curl -X POST '${ingestUrl}' \\
  -H 'Content-Type: application/json' \\
  -H 'X-OLT-Id: ${initial.dbId}' \\
  -H 'Authorization: Bearer ${agentToken}' \\
  -d '{"status":"online","online":120,"ports":[{"index":1,"total":32,"online":30,"los":0}]}'`
    : "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "OLT এডিট করুন" : "নতুন OLT যোগ করুন"}</DialogTitle>
          <DialogDescription>OLT ডিভাইসের কনফিগ, লগিন ক্রেডেনশিয়াল ও কাস্টম API/Agent সেটিংস।</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1">
            <Label>নাম</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="VSOL-Gulshan" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1">
              <Label>ব্র্যান্ড</Label>
              <Select value={brand} onValueChange={setBrand}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{BRANDS.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid gap-1">
              <Label>IP অ্যাড্রেস</Label>
              <Input value={ip} onChange={(e) => setIp(e.target.value)} placeholder="10.10.50.1" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-muted/30 p-3">
            <div className="col-span-2 text-xs font-medium text-muted-foreground">OLT লগিন ক্রেডেনশিয়াল</div>
            <div className="grid gap-1">
              <Label>ইউজারনেম</Label>
              <Input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="admin" autoComplete="off" />
            </div>
            <div className="grid gap-1">
              <Label>পাসওয়ার্ড</Label>
              <div className="relative">
                <Input
                  type={showPw ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  className="pr-9"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label="পাসওয়ার্ড দেখান"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" size="sm" variant="outline" onClick={runTest} disabled={testing}>
                {testing ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <Activity className="mr-1 h-3 w-3" />}
                কানেকশন টেস্ট
              </Button>
              {testResult && (
                <div className={`text-xs ${testResult.ok ? "text-emerald-600" : "text-destructive"}`}>
                  {testResult.ok ? <CheckCircle2 className="inline h-3 w-3 mr-1" /> : <XCircle className="inline h-3 w-3 mr-1" />}
                  {testResult.msg}
                </div>
              )}
            </div>
          </div>


            <div className="grid gap-1">
              <Label>প্রোটোকল</Label>
              <Select value={protocol} onValueChange={(v) => onProtocolChange(v as Protocol)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ssh">SSH</SelectItem>
                  <SelectItem value="telnet">Telnet</SelectItem>
                  <SelectItem value="snmp">SNMP</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1">
              <Label>ম্যানেজমেন্ট পোর্ট</Label>
              <Input type="number" min={1} max={65535} value={mgmtPort} onChange={(e) => setMgmtPort(e.target.value)} placeholder={String(DEFAULT_PORT[protocol])} />
            </div>
          </div>

          {/* Custom API config */}
          <div className="grid gap-3 rounded-lg border border-border bg-muted/30 p-3">
            <div className="text-xs font-medium text-muted-foreground">কাস্টম API (অপশনাল)</div>
            <div className="grid gap-1">
              <Label>API Base URL</Label>
              <Input value={apiBaseUrl} onChange={(e) => setApiBaseUrl(e.target.value)} placeholder="https://olt-bridge.example.com" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1">
                <Label>ONU Endpoint</Label>
                <Input value={endpointOnu} onChange={(e) => setEndpointOnu(e.target.value)} placeholder="/api/onu" />
              </div>
              <div className="grid gap-1">
                <Label>Status Endpoint</Label>
                <Input value={endpointStatus} onChange={(e) => setEndpointStatus(e.target.value)} placeholder="/api/status" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="grid gap-1">
              <Label>PON পোর্ট</Label>
              <Input type="number" min={1} value={ports} onChange={(e) => setPorts(e.target.value)} />
            </div>
            <div className="grid gap-1">
              <Label>মোট ONU</Label>
              <Input type="number" min={0} value={onu} onChange={(e) => setOnu(e.target.value)} />
            </div>
            <div className="grid gap-1">
              <Label>স্ট্যাটাস</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as "online" | "offline")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="online">অনলাইন</SelectItem>
                  <SelectItem value="offline">অফলাইন</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Agent ingestion panel — edit mode only */}
          {isEdit && initial && (
            <div className="grid gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
                  <KeyRound className="h-4 w-4" /> On-Premise Agent ইনজেশন
                </div>
                <Button size="sm" variant="outline" onClick={regenerate}>
                  <RefreshCw className="mr-1 h-3 w-3" /> টোকেন রিজেন
                </Button>
              </div>
              <div className="grid gap-1">
                <Label className="text-[11px]">Ingest URL</Label>
                <CopyRow value={ingestUrl} />
              </div>
              <div className="grid gap-1">
                <Label className="text-[11px]">X-OLT-Id</Label>
                <CopyRow value={initial.dbId} mono />
              </div>
              <div className="grid gap-1">
                <Label className="text-[11px]">Agent Token (Bearer)</Label>
                <CopyRow value={agentToken} mono mask />
              </div>
              <div className="grid gap-1">
                <Label className="text-[11px]">Sample curl (agent থেকে চালান)</Label>
                <Textarea readOnly value={sampleCurl} className="font-mono text-[11px] h-32" />
              </div>
              <div className="text-[11px] text-muted-foreground">
                এজেন্ট আপনার নেটওয়ার্কে SSH/Telnet/SNMP দিয়ে OLT পোল করবে, তারপর উপরের URL-এ POST করবে। প্রতি ১০ সেকেন্ডে এই পেজ রিফ্রেশ হয়ে লাইভ ডেটা দেখাবে।
              </div>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>বন্ধ করুন</Button>
          <Button className="gradient-brand text-white" onClick={submit} disabled={submitting}>
            {submitting && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
            {isEdit ? "সেভ করুন" : "যোগ করুন"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CopyRow({ value, mono, mask }: { value: string; mono?: boolean; mask?: boolean }) {
  const [shown, setShown] = useState(!mask);
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); toast.success("কপি হয়েছে"); }
    catch { toast.error("কপি ব্যর্থ"); }
  };
  return (
    <div className="flex items-center gap-2">
      <Input readOnly value={shown ? value : "•".repeat(Math.min(value.length, 24))} className={mono ? "font-mono text-xs" : "text-xs"} />
      {mask && (
        <Button size="sm" variant="outline" onClick={() => setShown((v) => !v)} aria-label="দেখান">
          {shown ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
        </Button>
      )}
      <Button size="sm" variant="outline" onClick={copy} aria-label="কপি"><Copy className="h-3 w-3" /></Button>
    </div>
  );
}

// ============ Details Dialog (now uses live port stats from DB) ============
function DetailsDialog({ olt, onOpenChange }: { olt: Olt | null; onOpenChange: (o: boolean) => void }) {
  const getStats = useServerFn(getOltPortStats);
  const [ports, setPorts] = useState<{ idx: number; total: number; online: number; offline: number; los: number; util: number }[]>([]);

  useEffect(() => {
    if (!olt) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await getStats({ data: { oltId: olt.dbId } });
        if (cancelled) return;
        if (res.stats.length === 0) {
          // Fallback: derive evenly-distributed placeholders
          setPorts(
            Array.from({ length: olt.ports }).map((_, i) => {
              const total = olt.ports ? Math.round(olt.onu / olt.ports) : 0;
              const online = olt.status === "offline" ? 0 : total;
              return { idx: i + 1, total, online, offline: Math.max(0, total - online), los: 0, util: total ? Math.round((online / total) * 100) : 0 };
            })
          );
        } else {
          setPorts(res.stats.map((s) => ({
            idx: s.port_index, total: s.total_onu, online: s.online,
            offline: s.offline, los: s.los, util: s.util,
          })));
        }
      } catch {
        setPorts([]);
      }
    })();
    return () => { cancelled = true; };
  }, [olt, getStats]);

  if (!olt) return null;
  const ts = new Date().toISOString().replace(/[:.]/g, "-");
  const fileBase = `${olt.id}-${olt.name.replace(/\s+/g, "_")}-${ts}`;

  const exportCSV = () => {
    const esc = (v: unknown) => { const s = String(v ?? ""); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const lines = [
      `# OLT Details Export`,
      `# OLT: ${olt.name} (${olt.id})`,
      `# Brand: ${olt.brand} · IP: ${olt.ip} · Status: ${olt.status}`,
      `# Generated: ${new Date().toLocaleString()}`,
      `# Totals: ports=${olt.ports}, onu=${olt.onu}, online=${olt.online}`,
      "",
      ["PON Port", "Total ONU", "Online", "Offline", "LOS", "Utilization (%)"].join(","),
      ...ports.map((p) => [`PON${p.idx}`, p.total, p.online, p.offline, p.los, p.util].map(esc).join(",")),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `${fileBase}.csv`;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    toast.success("CSV ডাউনলোড হয়েছে");
  };

  const exportPDF = async () => {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    let y = 40;
    doc.setFontSize(14); doc.text(`OLT Details — ${olt.name}`, 40, y); y += 18;
    doc.setFontSize(10); doc.setTextColor(90);
    doc.text(`ID: ${olt.id} · Brand: ${olt.brand} · IP: ${olt.ip}`, 40, y); y += 14;
    doc.text(`Status: ${olt.status} · PON Ports: ${olt.ports} · Total ONU: ${olt.onu} · Online: ${olt.online}`, 40, y); y += 14;
    doc.text(`Generated: ${new Date().toLocaleString()}`, 40, y); y += 20;
    doc.setTextColor(0);
    const cols = [
      { k: "label", w: 70, label: "PON" }, { k: "total", w: 80, label: "Total ONU" },
      { k: "online", w: 70, label: "Online" }, { k: "offline", w: 70, label: "Offline" },
      { k: "los", w: 50, label: "LOS" }, { k: "util", w: 90, label: "Util (%)" },
    ] as const;
    doc.setFillColor(240, 240, 240); doc.rect(40, y - 12, 510, 16, "F");
    let x = 44; doc.setFont("helvetica", "bold");
    for (const c of cols) { doc.text(c.label, x, y); x += c.w; }
    y += 6; doc.setFont("helvetica", "normal");
    for (const p of ports) {
      y += 14; if (y > 780) { doc.addPage(); y = 50; }
      const row: Record<string, string | number> = { label: `PON${p.idx}`, total: p.total, online: p.online, offline: p.offline, los: p.los, util: p.util };
      x = 44; for (const c of cols) { doc.text(String(row[c.k] ?? ""), x, y); x += c.w; }
    }
    doc.save(`${fileBase}.pdf`); toast.success("PDF ডাউনলোড হয়েছে");
  };

  return (
    <Dialog open={!!olt} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{olt.name} — বিস্তারিত</DialogTitle>
          <DialogDescription>{olt.brand} · {olt.ip} · ID {olt.id}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-4 text-xs">
          <Mini label="স্ট্যাটাস" value={olt.status === "online" ? "অনলাইন" : "অফলাইন"} tone={olt.status === "online" ? "ok" : "err"} />
          <Mini label="PON পোর্ট" value={toBn(olt.ports)} />
          <Mini label="মোট ONU" value={toBn(olt.onu)} />
          <Mini label="অনলাইন ONU" value={toBn(olt.online)} tone="ok" />
        </div>
        <div className="flex items-center justify-between">
          <div className="text-xs text-muted-foreground">এজেন্ট থেকে আসা লাইভ পোর্ট স্ট্যাট</div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={exportCSV}><Download className="mr-1 h-3 w-3" /> CSV</Button>
            <Button size="sm" variant="outline" onClick={exportPDF}><Download className="mr-1 h-3 w-3" /> PDF</Button>
          </div>
        </div>
        <div className="rounded-lg border border-border overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs">
              <tr>
                <th className="p-2">PON পোর্ট</th>
                <th className="p-2 text-right">মোট ONU</th>
                <th className="p-2 text-right">অনলাইন</th>
                <th className="p-2 text-right">অফলাইন</th>
                <th className="p-2 text-right">LOS</th>
                <th className="p-2">ইউটিলাইজেশন</th>
              </tr>
            </thead>
            <tbody>
              {ports.map((p) => (
                <tr key={p.idx} className="border-t border-border">
                  <td className="p-2 font-mono">PON{toBn(p.idx)}</td>
                  <td className="p-2 text-right font-mono">{toBn(p.total)}</td>
                  <td className="p-2 text-right font-mono text-emerald-600">{toBn(p.online)}</td>
                  <td className="p-2 text-right font-mono text-slate-600">{toBn(p.offline)}</td>
                  <td className="p-2 text-right font-mono text-rose-600">{toBn(p.los)}</td>
                  <td className="p-2"><Progress value={p.util} className="h-1.5" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>বন্ধ করুন</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Mini({ label, value, tone }: { label: string; value: string; tone?: "ok" | "err" }) {
  return (
    <div className="rounded-lg border border-border bg-muted/30 p-2">
      <div className="text-muted-foreground">{label}</div>
      <div className={`text-base font-bold ${tone === "ok" ? "text-emerald-600" : tone === "err" ? "text-rose-600" : ""}`}>{value}</div>
    </div>
  );
}

// ============ Port Scan Dialog (visual only — agent পুশ করে DB-তে আপডেট দেয়) ============
function PortScanDialog({ olt, onOpenChange }: { olt: Olt | null; onOpenChange: (o: boolean) => void }) {
  const getStats = useServerFn(getOltPortStats);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [log, setLog] = useState<{ port: number; found: number; ok: boolean }[]>([]);

  if (!olt) return null;

  const start = async () => {
    setRunning(true); setProgress(0); setLog([]);
    try {
      const res = await getStats({ data: { oltId: olt.dbId } });
      const stats = res.stats;
      const total = Math.max(olt.ports, stats.length || 1);
      const list: { port: number; found: number; ok: boolean }[] = [];
      for (let i = 1; i <= total; i++) {
        await new Promise((r) => setTimeout(r, 120));
        const s = stats.find((x) => x.port_index === i);
        const found = s?.online ?? 0;
        const ok = !!s || olt.status === "online";
        list.push({ port: i, found, ok });
        setLog([...list]);
        setProgress(Math.round((i / total) * 100));
      }
      toast.success(`${olt.name}: স্ক্যান সম্পন্ন`);
    } catch (e) {
      toast.error("স্ক্যান ব্যর্থ: " + (e as Error).message);
    } finally {
      setRunning(false);
    }
  };

  return (
    <Dialog open={!!olt} onOpenChange={(o) => { if (!o) { setLog([]); setProgress(0); } onOpenChange(o); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>পোর্ট স্ক্যান — {olt.name}</DialogTitle>
          <DialogDescription>{olt.brand} · {olt.ip} · {toBn(olt.ports)} PON পোর্ট</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium">{running ? "এজেন্ট ডেটা পড়া হচ্ছে…" : progress === 100 ? "স্ক্যান সম্পন্ন" : "শুরু করতে চাপুন"}</span>
            <span className="font-mono text-muted-foreground">{toBn(progress)}%</span>
          </div>
          <Progress value={progress} className="h-2" />
          <div className="max-h-56 overflow-y-auto rounded-md border border-border bg-muted/20 p-2 text-xs">
            {log.length === 0 ? (
              <div className="text-center text-muted-foreground">এখনো কোনো ফলাফল নেই।</div>
            ) : (
              <ul className="space-y-1 font-mono">
                {log.map((l) => (
                  <li key={l.port} className="flex items-center justify-between">
                    <span>PON{toBn(l.port)}</span>
                    <span className="flex items-center gap-2">
                      <span>{toBn(l.found)} ONU</span>
                      {l.ok ? <CheckCircle2 className="h-3 w-3 text-emerald-600" /> : <XCircle className="h-3 w-3 text-rose-600" />}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={running}>বন্ধ করুন</Button>
          <Button className="gradient-brand text-white" onClick={start} disabled={running}>
            {running ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-1 h-4 w-4" />}
            {progress === 100 ? "আবার স্ক্যান" : "স্ক্যান শুরু"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
