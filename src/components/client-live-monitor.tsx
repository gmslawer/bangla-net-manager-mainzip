import { useEffect, useMemo, useRef, useState } from "react";
import {
  Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from "recharts";
import {
  Activity, Wifi, Router as RouterIcon, Server, Signal, Gauge,
  ArrowDownToLine, ArrowUpFromLine, Database, Cpu, MemoryStick, Users,
  Circle, Clock, RefreshCw, Timer,
} from "lucide-react";
import { routers, olts, toBn } from "@/lib/isp-data";

type LivePoint = { t: string; down: number; up: number; ping: number };

const TOOLTIP_STYLE = {
  background: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: 12,
  fontSize: 12,
};

// Hash for stable per-client baselines
const hash = (s: string) => {
  let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
};

const fmtTime = (d: Date) =>
  toBn(`${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`);

const fmtGB = (mb: number) =>
  mb >= 1024 ? `${toBn((mb / 1024).toFixed(2))} GB` : `${toBn(mb.toFixed(0))} MB`;

export function ClientLiveMonitor({
  client,
}: {
  client: { id: string; name: string; pkg: string; ip?: string; pppoe?: string; server?: string; onuSerial?: string; zone?: string; status: string; device?: string; vendor?: string };
}) {
  // Stable baselines from client id (so values look consistent)
  const seed = hash(client.id);
  const pkgMbps = parseInt(client.pkg) || (20 + (seed % 80));
  const router = useMemo(() => {
    // Map by zone if possible, else fall back to a deterministic pick
    const match = routers.find((r) => r.name.toLowerCase().includes((client.zone || "").toLowerCase())) || routers[seed % routers.length];
    return match;
  }, [client.zone, seed]);
  const olt = useMemo(() => {
    const match = olts.find((o) => o.name.toLowerCase().includes((client.zone || "").toLowerCase())) || olts[seed % olts.length];
    return match;
  }, [client.zone, seed]);

  // Live data series
  const [series, setSeries] = useState<LivePoint[]>(() => {
    const now = Date.now();
    return Array.from({ length: 30 }).map((_, i) => {
      const t = new Date(now - (29 - i) * 2000);
      const base = pkgMbps * 0.4;
      return {
        t: fmtTime(t),
        down: Math.round(base + Math.sin(i / 3 + seed) * pkgMbps * 0.25 + Math.random() * pkgMbps * 0.15),
        up: Math.round(base * 0.35 + Math.cos(i / 4) * pkgMbps * 0.1 + Math.random() * pkgMbps * 0.08),
        ping: Math.round(8 + Math.sin(i / 2) * 4 + Math.random() * 6),
      };
    });
  });

  // Cumulative usage today (MB)
  const [usage, setUsage] = useState(() => ({
    downMb: 1200 + (seed % 8000),
    upMb: 320 + (seed % 1500),
  }));

  const [paused, setPaused] = useState(client.status !== "active");
  const [intervalMs, setIntervalMs] = useState<number>(2000);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const tick = useRef(0);

  const sample = useRef<() => void>(() => {});
  sample.current = () => {
    tick.current += 1;
    const t = new Date();
    const base = pkgMbps * 0.4;
    const i = tick.current;
    const down = Math.max(0, Math.round(base + Math.sin(i / 3 + seed) * pkgMbps * 0.3 + Math.random() * pkgMbps * 0.2));
    const up = Math.max(0, Math.round(base * 0.35 + Math.cos(i / 4) * pkgMbps * 0.1 + Math.random() * pkgMbps * 0.1));
    const ping = Math.max(1, Math.round(8 + Math.sin(i / 2) * 4 + Math.random() * 6));
    setSeries((prev) => [...prev.slice(1), { t: fmtTime(t), down, up, ping }]);
    const dt = intervalMs / 1000;
    setUsage((u) => ({
      downMb: u.downMb + (down * dt) / 8,
      upMb: u.upMb + (up * dt) / 8,
    }));
    setLastUpdated(t);
  };

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => sample.current(), intervalMs);
    return () => clearInterval(id);
  }, [paused, intervalMs]);

  const handleManualRefresh = () => sample.current();

  const INTERVAL_OPTIONS = [
    { v: 1000, label: "১ সেকেন্ড" },
    { v: 2000, label: "২ সেকেন্ড" },
    { v: 5000, label: "৫ সেকেন্ড" },
    { v: 10000, label: "১০ সেকেন্ড" },
    { v: 30000, label: "৩০ সেকেন্ড" },
    { v: 60000, label: "১ মিনিট" },
  ];

  const latest = series[series.length - 1];
  const avgPing = Math.round(series.reduce((s, p) => s + p.ping, 0) / series.length);
  const peakDown = Math.max(...series.map((p) => p.down));
  const totalGb = (usage.downMb + usage.upMb) / 1024;

  // Signal strength: stable per client, looks realistic for ONU (-18 to -28 dBm)
  const rxPower = -18 - (seed % 10) - Math.random() * 0.4;
  const txPower = 2 - (seed % 3);

  const isActive = client.status === "active";

  const SUB_TABS = [
    { id: "realtime", label: "রিয়েল-টাইম", icon: <Activity className="h-3.5 w-3.5" /> },
    { id: "summary", label: "মোট ব্যবহারের সামারি", icon: <Database className="h-3.5 w-3.5" /> },
    { id: "ping", label: "পিং পারফরম্যান্স ডিটেলস", icon: <Gauge className="h-3.5 w-3.5" /> },
    { id: "router", label: "রাউটার ইউজার স্ট্যাটাস", icon: <RouterIcon className="h-3.5 w-3.5" /> },
    { id: "onu", label: "ONU ডিটেলস", icon: <Wifi className="h-3.5 w-3.5" /> },
  ] as const;
  const [sub, setSub] = useState<typeof SUB_TABS[number]["id"]>("realtime");


  return (
    <div className="space-y-4">
      {/* Live status bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2">
        <div className="flex items-center gap-2">
          <span className={`relative inline-flex h-2.5 w-2.5 ${isActive && !paused ? "" : "opacity-50"}`}>
            {isActive && !paused && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            )}
            <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${isActive ? "bg-emerald-500" : "bg-rose-500"}`} />
          </span>
          <span className="text-sm font-semibold">
            {isActive ? (paused ? "পজড" : "লাইভ মনিটরিং চলছে") : "অফলাইন"}
          </span>
          <span className="text-xs text-muted-foreground">• প্যাকেজ: {toBn(pkgMbps)} Mbps</span>
          <span className="hidden text-[11px] text-muted-foreground sm:inline">• সর্বশেষ আপডেট: {fmtTime(lastUpdated)}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1">
            <Timer className="h-3.5 w-3.5 text-muted-foreground" />
            <label className="text-[11px] text-muted-foreground">অটো-রিফ্রেশ</label>
            <select
              value={intervalMs}
              onChange={(e) => setIntervalMs(Number(e.target.value))}
              className="bg-transparent text-xs font-semibold outline-none"
            >
              {INTERVAL_OPTIONS.map((o) => (
                <option key={o.v} value={o.v}>{o.label}</option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={handleManualRefresh}
            className="flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs hover:bg-accent"
            title="ম্যানুয়াল রিফ্রেশ"
          >
            <RefreshCw className="h-3.5 w-3.5" /> রিফ্রেশ
          </button>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            disabled={!isActive}
            className="rounded-md border border-border px-2 py-1 text-xs hover:bg-accent disabled:opacity-50"
          >
            {paused ? "▶ চালু" : "⏸ পজ"}
          </button>
        </div>
      </div>

      {/* Sub-tab pill nav */}
      <div className="-mx-1 overflow-x-auto">
        <div className="flex min-w-max gap-2 px-1">
          {SUB_TABS.map((t) => {
            const isOn = sub === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSub(t.id)}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  isOn
                    ? "border-primary bg-primary text-primary-foreground shadow-sm"
                    : "border-border bg-card text-foreground hover:bg-accent"
                }`}
              >
                {t.icon}
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Always-visible compact stat grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard tone="emerald" icon={<ArrowDownToLine className="h-4 w-4" />} label="ডাউনলোড (লাইভ)" value={`${toBn(latest?.down ?? 0)} Mbps`} sub={`পিক: ${toBn(peakDown)} Mbps`} />
        <StatCard tone="sky" icon={<ArrowUpFromLine className="h-4 w-4" />} label="আপলোড (লাইভ)" value={`${toBn(latest?.up ?? 0)} Mbps`} sub={`প্যাকেজ: ${toBn(pkgMbps)} Mbps`} />
        <StatCard tone="violet" icon={<Gauge className="h-4 w-4" />} label="পিং (লেটেন্সি)" value={`${toBn(latest?.ping ?? 0)} ms`} sub={`গড়: ${toBn(avgPing)} ms`} />
        <StatCard tone="amber" icon={<Database className="h-4 w-4" />} label="মোট ডাটা (আজ)" value={`${toBn(totalGb.toFixed(2))} GB`} sub={`↓ ${fmtGB(usage.downMb)} · ↑ ${fmtGB(usage.upMb)}`} />
      </div>

      {/* === Realtime tab === */}
      {sub === "realtime" && (
        <div className="rounded-2xl border bg-card p-4 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-primary" />
              <div>
                <div className="text-sm font-bold">লাইভ ব্যান্ডউইথ (Mbps)</div>
                <div className="text-[11px] text-muted-foreground">প্রতি ২ সেকেন্ডে আপডেট · শেষ ৬০ সেকেন্ড</div>
              </div>
            </div>
            <div className="flex gap-3 text-[11px]">
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" /> ডাউনলোড</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-sky-500" /> আপলোড</span>
            </div>
          </div>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ left: -10, right: 8, top: 4 }}>
                <defs>
                  <linearGradient id="lm-down" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="oklch(0.70 0.20 150)" stopOpacity={0.6} />
                    <stop offset="100%" stopColor="oklch(0.70 0.20 150)" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="lm-up" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="oklch(0.70 0.20 220)" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="oklch(0.70 0.20 220)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="t" stroke="var(--muted-foreground)" fontSize={10} interval={4} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Area type="monotone" dataKey="down" stroke="oklch(0.70 0.20 150)" fill="url(#lm-down)" strokeWidth={2.2} isAnimationActive={false} />
                <Area type="monotone" dataKey="up" stroke="oklch(0.70 0.20 220)" fill="url(#lm-up)" strokeWidth={2.2} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* === Usage summary tab === */}
      {sub === "summary" && (
        <div className="rounded-2xl border bg-card p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <Database className="h-4 w-4 text-primary" />
            <div className="text-sm font-bold">মোট ব্যবহারের সামারি (আজ)</div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border bg-gradient-to-br from-emerald-500/10 to-teal-500/5 p-3">
              <div className="text-[11px] font-semibold text-foreground/80">ডাউনলোড</div>
              <div className="mt-1 text-2xl font-extrabold text-emerald-600">{fmtGB(usage.downMb)}</div>
              <div className="text-[10.5px] text-muted-foreground">পিক স্পিড: {toBn(peakDown)} Mbps</div>
            </div>
            <div className="rounded-xl border bg-gradient-to-br from-sky-500/10 to-blue-500/5 p-3">
              <div className="text-[11px] font-semibold text-foreground/80">আপলোড</div>
              <div className="mt-1 text-2xl font-extrabold text-sky-600">{fmtGB(usage.upMb)}</div>
              <div className="text-[10.5px] text-muted-foreground">প্যাকেজ: {toBn(pkgMbps)} Mbps</div>
            </div>
            <div className="rounded-xl border bg-gradient-to-br from-amber-500/10 to-orange-500/5 p-3">
              <div className="text-[11px] font-semibold text-foreground/80">মোট ব্যবহার</div>
              <div className="mt-1 text-2xl font-extrabold text-amber-600">{toBn(totalGb.toFixed(2))} GB</div>
              <div className="text-[10.5px] text-muted-foreground">↓ + ↑ একসাথে</div>
            </div>
          </div>
          <div className="mt-4 space-y-1.5 text-[12px]">
            <DetailRow label="বর্তমান সেশন শুরু" value={fmtTime(new Date(Date.now() - tick.current * 2000))} />
            <DetailRow label="মাসিক প্যাকেজ স্পিড" value={`${toBn(pkgMbps)} Mbps আনলিমিটেড`} tone="emerald" />
            <DetailRow label="আজকের গড় ব্যবহার" value={`${toBn(((usage.downMb + usage.upMb) / 1024 / Math.max(1, (new Date().getHours() || 1))).toFixed(2))} GB/ঘণ্টা`} />
            <DetailRow label="অনুপাত (↓ : ↑)" value={`${toBn((usage.downMb / Math.max(1, usage.upMb)).toFixed(1))} : ১`} />
          </div>
        </div>
      )}

      {/* === Ping tab === */}
      {sub === "ping" && (
        <div className="space-y-4">
          <div className="rounded-2xl border bg-card p-4 shadow-sm">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Signal className="h-4 w-4 text-primary" />
                <div>
                  <div className="text-sm font-bold">পিং / লেটেন্সি (ms)</div>
                  <div className="text-[11px] text-muted-foreground">গ্রাহক → গেটওয়ে লেটেন্সি</div>
                </div>
              </div>
              <div className="text-[11px] text-muted-foreground">গড়: {toBn(avgPing)} ms</div>
            </div>
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={series} margin={{ left: -10, right: 8, top: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="t" stroke="var(--muted-foreground)" fontSize={10} interval={4} tickLine={false} axisLine={false} />
                  <YAxis stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Line type="monotone" dataKey="ping" stroke="oklch(0.62 0.24 285)" strokeWidth={2.2} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            <StatCard tone="emerald" icon={<Gauge className="h-4 w-4" />} label="বর্তমান" value={`${toBn(latest?.ping ?? 0)} ms`} />
            <StatCard tone="violet" icon={<Gauge className="h-4 w-4" />} label="গড়" value={`${toBn(avgPing)} ms`} />
            <StatCard tone="sky" icon={<Gauge className="h-4 w-4" />} label="সর্বনিম্ন" value={`${toBn(Math.min(...series.map(p => p.ping)))} ms`} />
            <StatCard tone="amber" icon={<Gauge className="h-4 w-4" />} label="সর্বোচ্চ" value={`${toBn(Math.max(...series.map(p => p.ping)))} ms`} />
          </div>
          <div className="rounded-xl border bg-card p-3 text-[12px]">
            <DetailRow label="প্যাকেট লস" value={`${toBn(0)}%`} tone="emerald" />
            <DetailRow label="জিটার (পরিবর্তনশীলতা)" value={`${toBn(Math.round(Math.abs((latest?.ping ?? 0) - avgPing)))} ms`} />
            <DetailRow label="কোয়ালিটি" value={avgPing < 20 ? "চমৎকার" : avgPing < 40 ? "ভালো" : "মাঝারি"} tone={avgPing < 20 ? "emerald" : avgPing < 40 ? "amber" : "rose"} />
          </div>
        </div>
      )}

      {/* === Router tab === */}
      {sub === "router" && (
        <div className="rounded-2xl border bg-card p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <RouterIcon className="h-4 w-4 text-primary" />
              <div>
                <div className="text-sm font-bold">রাউটার ({router.name})</div>
                <div className="text-[11px] text-muted-foreground">{router.model} · {router.ip}</div>
              </div>
            </div>
            <span className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${router.status === "online" ? "bg-emerald-500/15 text-emerald-600" : "bg-rose-500/15 text-rose-600"}`}>
              <Circle className="h-2 w-2 fill-current" /> {router.status === "online" ? "অনলাইন" : "অফলাইন"}
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <MiniStat icon={<Users className="h-3.5 w-3.5" />} label="মোট ইউজার" value={toBn(router.users)} tone="violet" />
            <MiniStat icon={<Clock className="h-3.5 w-3.5" />} label="আপটাইম" value={router.uptime} tone="emerald" />
            <MiniStat icon={<Cpu className="h-3.5 w-3.5" />} label="CPU লোড" value={`${toBn(router.cpu)}%`} tone="amber" bar={router.cpu} />
            <MiniStat icon={<MemoryStick className="h-3.5 w-3.5" />} label="RAM ব্যবহার" value={`${toBn(router.ram)}%`} tone="sky" bar={router.ram} />
          </div>
          <div className="mt-3 rounded-lg bg-accent/40 p-3 text-[12px] text-foreground">
            এই রাউটারের অধীনে এখন <b>{toBn(router.users)} জন</b> ইউজার সক্রিয় আছে।
          </div>
          <div className="mt-3 space-y-1.5 text-[12px]">
            <DetailRow label="রাউটার আইডি" value={router.id} mono />
            <DetailRow label="মডেল" value={router.model} />
            <DetailRow label="IP অ্যাড্রেস" value={router.ip} mono />
            <DetailRow label="স্ট্যাটাস" value={router.status === "online" ? "অনলাইন" : "অফলাইন"} tone={router.status === "online" ? "emerald" : "rose"} />
            <DetailRow label="গ্রাহকের অবস্থান" value={`${client.zone || "—"} জোন`} />
          </div>
        </div>
      )}

      {/* === ONU tab === */}
      {sub === "onu" && (
        <div className="rounded-2xl border bg-card p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wifi className="h-4 w-4 text-primary" />
              <div>
                <div className="text-sm font-bold">ONU ডিটেলস</div>
                <div className="text-[11px] text-muted-foreground">{client.vendor || olt.brand} · {client.device || "ONU"}</div>
              </div>
            </div>
            <span className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${isActive ? "bg-emerald-500/15 text-emerald-600" : "bg-rose-500/15 text-rose-600"}`}>
              <Circle className="h-2 w-2 fill-current" /> {isActive ? "অনলাইন" : "অফলাইন"}
            </span>
          </div>
          <div className="space-y-1.5 text-[12px]">
            <DetailRow label="ONU সিরিয়াল" value={client.onuSerial || "—"} mono />
            <DetailRow label="IP অ্যাড্রেস" value={client.ip || "—"} mono />
            <DetailRow label="PPPoE / ইউজারনেম" value={client.pppoe || "—"} mono />
            <DetailRow label="অপটিক্যাল RX পাওয়ার" value={`${rxPower.toFixed(1)} dBm`} tone={rxPower > -25 ? "emerald" : rxPower > -28 ? "amber" : "rose"} />
            <DetailRow label="অপটিক্যাল TX পাওয়ার" value={`${txPower.toFixed(1)} dBm`} tone="emerald" />
            <DetailRow label="দূরত্ব (OLT হতে)" value={`${toBn(120 + (seed % 1800))} মিটার`} />
            <DetailRow label="OLT" value={`${olt.name} (${olt.ip})`} />
            <DetailRow label="OLT পোর্ট ব্যবহৃত" value={`${toBn(olt.online)} / ${toBn(olt.onu)} ONU অনলাইন`} />
            <DetailRow label="সার্ভার" value={client.server || "—"} />
          </div>
        </div>
      )}
    </div>
  );
}


function StatCard({ icon, label, value, sub, tone }: {
  icon: React.ReactNode; label: string; value: string; sub?: string;
  tone: "emerald" | "sky" | "violet" | "amber";
}) {
  const map = {
    emerald: "from-emerald-500/15 to-teal-500/5 text-emerald-600",
    sky: "from-sky-500/15 to-blue-500/5 text-sky-600",
    violet: "from-violet-500/15 to-fuchsia-500/5 text-violet-600",
    amber: "from-amber-500/15 to-orange-500/5 text-amber-600",
  } as const;
  return (
    <div className={`rounded-xl border bg-gradient-to-br ${map[tone]} p-3`}>
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-foreground/80">{label}</span>
        <span>{icon}</span>
      </div>
      <div className="mt-1 text-xl font-extrabold text-foreground">{value}</div>
      {sub && <div className="mt-0.5 text-[10.5px] text-muted-foreground">{sub}</div>}
    </div>
  );
}

function MiniStat({ icon, label, value, tone, bar }: {
  icon: React.ReactNode; label: string; value: string;
  tone: "violet" | "emerald" | "amber" | "sky";
  bar?: number;
}) {
  const map = {
    violet: "text-violet-600 bg-violet-500/10",
    emerald: "text-emerald-600 bg-emerald-500/10",
    amber: "text-amber-600 bg-amber-500/10",
    sky: "text-sky-600 bg-sky-500/10",
  } as const;
  const fill = {
    violet: "bg-violet-500", emerald: "bg-emerald-500", amber: "bg-amber-500", sky: "bg-sky-500",
  } as const;
  return (
    <div className="rounded-lg border border-border p-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className={`flex h-6 w-6 items-center justify-center rounded-md ${map[tone]}`}>{icon}</span>
          <span className="text-[11px] font-semibold">{label}</span>
        </div>
        <span className="text-sm font-bold">{value}</span>
      </div>
      {typeof bar === "number" && (
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-accent">
          <div className={`h-full ${fill[tone]}`} style={{ width: `${Math.min(100, bar)}%` }} />
        </div>
      )}
    </div>
  );
}

function DetailRow({ label, value, mono, tone }: {
  label: string; value: string; mono?: boolean;
  tone?: "emerald" | "amber" | "rose";
}) {
  const toneCls = tone === "emerald" ? "text-emerald-600"
    : tone === "amber" ? "text-amber-600"
    : tone === "rose" ? "text-rose-600" : "text-foreground";
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border/50 py-1 last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className={`font-semibold ${toneCls} ${mono ? "font-mono text-[11.5px]" : ""}`}>{value}</span>
    </div>
  );
}
