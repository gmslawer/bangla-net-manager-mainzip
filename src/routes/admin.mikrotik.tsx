import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { PageHeader } from "@/components/module-shell";
import { routers as seedRouters, toBn, bandwidthChart } from "@/lib/isp-data";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger, DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import {
  Plus, RefreshCw, Power, Wifi, Cpu, MemoryStick, Search, Pencil, Trash2,
  Download, Printer, Server, Activity, Pause, Play, Plug, Bell, FileText,
  Link2, ShieldOff, RotateCcw, Radio, Gauge, HardDrive, Save, CheckCircle2,
  XCircle, AlertTriangle, Info, Users, X, Loader2, PlayCircle,
} from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import { BandwidthLineChart } from "@/components/charts";

export const Route = createFileRoute("/admin/mikrotik")({ component: Page });

type Router = {
  id: string; name: string; ip: string; model: string;
  status: "online" | "offline";
  users: number; cpu: number; ram: number; uptime: string;
  username?: string; password?: string; apiPort?: number; notes?: string;
  autoSuspend?: boolean; autoBackup?: boolean;
};

const initial: Router[] = seedRouters.map((r) => ({
  ...r,
  status: r.status as "online" | "offline",
  username: "admin",
  apiPort: 8728,
  autoSuspend: true,
  autoBackup: true,
}));

const empty: Router = {
  id: "", name: "", ip: "", model: "RB5009",
  status: "online", users: 0, cpu: 0, ram: 0, uptime: "১ দিন",
  username: "admin", password: "", apiPort: 8728, autoSuspend: true, autoBackup: true,
};

function Page() {
  const [list, setList] = useState<Router[]>(initial);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "online" | "offline">("all");
  const [auto, setAuto] = useState(true);
  const [interval, setIntervalSec] = useState(5);
  const [bw, setBw] = useState(bandwidthChart);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Router | null>(null);
  const [form, setForm] = useState<Router>(empty);
  const [confirmDel, setConfirmDel] = useState<Router | null>(null);
  const [module, setModule] = useState<ModuleKey | null>(null);
  const [testHistory, setTestHistory] = useState<Record<string, Array<{ at: number; ok: boolean; latency: number; reason?: string }>>>({});

  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  // Live refresh of dynamic stats
  const refreshNow = (silent = false) => {
    setList((prev) =>
      prev.map((r) =>
        r.status === "offline"
          ? r
          : {
              ...r,
              cpu: Math.max(5, Math.min(95, r.cpu + Math.round((Math.random() - 0.5) * 14))),
              ram: Math.max(10, Math.min(95, r.ram + Math.round((Math.random() - 0.5) * 10))),
              users: Math.max(0, r.users + Math.round((Math.random() - 0.45) * 8)),
            },
      ),
    );
    setBw((prev) => {
      const next = prev.slice(1);
      const last = prev[prev.length - 1];
      next.push({
        t: last.t,
        down: Math.round(180 + Math.random() * 180),
        up: Math.round(60 + Math.random() * 80),
      });
      return next;
    });
    if (!silent) toast.success("সব রাউটার রিফ্রেশ হয়েছে");
  };

  useEffect(() => {
    if (timer.current) clearInterval(timer.current);
    if (auto) {
      timer.current = setInterval(() => refreshNow(true), interval * 1000);
    }
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [auto, interval]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return list.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.ip.toLowerCase().includes(q) ||
        r.model.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q)
      );
    });
  }, [list, query, statusFilter]);

  const totals = useMemo(() => {
    const online = list.filter((r) => r.status === "online");
    return {
      total: list.length,
      online: online.length,
      offline: list.length - online.length,
      users: online.reduce((s, r) => s + r.users, 0),
      avgCpu: online.length ? Math.round(online.reduce((s, r) => s + r.cpu, 0) / online.length) : 0,
      avgRam: online.length ? Math.round(online.reduce((s, r) => s + r.ram, 0) / online.length) : 0,
    };
  }, [list]);

  const openNew = () => {
    setEditing(null);
    setForm({ ...empty, id: `MK-${String(list.length + 1).padStart(2, "0")}` });
    setOpen(true);
  };
  const openEdit = (r: Router) => {
    setEditing(r);
    setForm(r);
    setTestResult(null);
    setOpen(true);
  };
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<null | { ok: boolean; latency?: number; reason?: string; at: number }>(null);
  const testConnection = async () => {
    if (!form.ip.trim()) {
      toast.error("টেস্টের আগে IP দিন");
      return;
    }
    setTesting(true);
    setTestResult(null);
    const tId = toast.loading(`${form.name || form.ip} এ সংযোগ টেস্ট হচ্ছে...`);
    const start = Date.now();
    await new Promise((r) => setTimeout(r, 700 + Math.random() * 800));
    const latency = Date.now() - start;
    const hasCreds = !!form.username?.trim();
    const passOk = (form.password ?? "").length > 0 ? Math.random() < 0.92 : Math.random() < 0.55;
    const ok = hasCreds && passOk;
    const reason = !hasCreds
      ? "ইউজারনেম দেওয়া হয়নি"
      : !passOk
        ? "প্রমাণীকরণ ব্যর্থ (ভুল পাসওয়ার্ড বা API অ্যাক্সেস বন্ধ)"
        : undefined;
    const at = Date.now();
    setTestResult({ ok, latency, reason, at });
    const key = form.id || `__new__:${form.ip}`;
    setTestHistory((prev) => {
      const arr = prev[key] ?? [];
      return { ...prev, [key]: [{ at, ok, latency, reason }, ...arr].slice(0, 10) };
    });
    setTesting(false);
    if (ok) toast.success(`সংযোগ সফল • ${latency}ms`, { id: tId });
    else toast.error(`সংযোগ ব্যর্থ • ${reason}`, { id: tId });
  };
  const save = () => {
    if (!form.name.trim() || !form.ip.trim()) {
      toast.error("নাম ও IP বাধ্যতামূলক");
      return;
    }
    setList((prev) =>
      editing ? prev.map((r) => (r.id === editing.id ? form : r)) : [...prev, form],
    );
    toast.success(editing ? "রাউটার আপডেট হয়েছে" : "নতুন রাউটার যোগ হয়েছে");
    setOpen(false);
    setTestResult(null);
  };
  const doDelete = () => {
    if (!confirmDel) return;
    setList((prev) => prev.filter((r) => r.id !== confirmDel.id));
    toast.success(`${confirmDel.name} ডিলিট হয়েছে`);
    setConfirmDel(null);
  };
  const toggleStatus = (r: Router) => {
    setList((prev) =>
      prev.map((x) =>
        x.id === r.id
          ? x.status === "online"
            ? { ...x, status: "offline", users: 0, cpu: 0, ram: 0, uptime: "—" }
            : { ...x, status: "online", users: 50, cpu: 30, ram: 40, uptime: "১ মিনিট" }
          : x,
      ),
    );
    toast.success(`${r.name} ${r.status === "online" ? "অফলাইন" : "অনলাইন"} করা হয়েছে`);
  };
  const backup = (r: Router) => {
    const data = {
      router: r,
      generated: new Date().toISOString(),
      config: { firewall: [], pppoe: [], queues: [], dhcp: [] },
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${r.name}-backup-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`${r.name} ব্যাকআপ ডাউনলোড হয়েছে`);
  };
  const reboot = (r: Router) => {
    toast.loading(`${r.name} রিবুট হচ্ছে...`, { id: r.id });
    setList((prev) => prev.map((x) => (x.id === r.id ? { ...x, status: "offline", uptime: "—", users: 0, cpu: 0, ram: 0 } : x)));
    setTimeout(() => {
      setList((prev) => prev.map((x) => (x.id === r.id ? { ...x, status: "online", uptime: "০ মিনিট", users: 30, cpu: 20, ram: 35 } : x)));
      toast.success(`${r.name} রিবুট সম্পন্ন`, { id: r.id });
    }, 2000);
  };
  const exportCSV = () => {
    const rows = [
      ["ID", "নাম", "মডেল", "IP", "স্ট্যাটাস", "PPPoE", "CPU%", "RAM%", "আপটাইম"],
      ...list.map((r) => [r.id, r.name, r.model, r.ip, r.status, r.users, r.cpu, r.ram, r.uptime]),
    ];
    const csv = "\uFEFF" + rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `mikrotik-routers-${Date.now()}.csv`; a.click();
    URL.revokeObjectURL(url);
    toast.success("CSV ডাউনলোড হয়েছে");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="মাইক্রোটিক সার্ভার"
        subtitle="মাল্টি-রাউটার সাপোর্ট, লাইভ মনিটরিং, অটো-সাসপেন্ড ও ব্যান্ডউইথ প্রোফাইল।"
        actions={
          <>
            <Button variant="outline" onClick={exportCSV}>
              <Download className="mr-1 h-4 w-4" /> CSV
            </Button>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="mr-1 h-4 w-4" /> প্রিন্ট
            </Button>
            <Button variant="outline" onClick={() => refreshNow()}>
              <RefreshCw className="mr-1 h-4 w-4" /> সব রিফ্রেশ
            </Button>
            <Button className="gradient-brand text-white" onClick={openNew}>
              <Plus className="mr-1 h-4 w-4" /> নতুন রাউটার
            </Button>
          </>
        }
      />

      {/* Summary stats */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Stat icon={<Server className="h-4 w-4" />} label="মোট রাউটার" value={toBn(totals.total)} />
        <Stat icon={<Activity className="h-4 w-4" />} label="অনলাইন" value={toBn(totals.online)} tone="emerald" />
        <Stat icon={<Power className="h-4 w-4" />} label="অফলাইন" value={toBn(totals.offline)} tone="rose" />
        <Stat icon={<Wifi className="h-4 w-4" />} label="মোট PPPoE" value={toBn(totals.users)} />
        <Stat icon={<Cpu className="h-4 w-4" />} label="গড় লোড" value={`${toBn(totals.avgCpu)}% / ${toBn(totals.avgRam)}%`} />
      </div>

      {/* Controls */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="নাম / IP / মডেল খুঁজুন..."
              className="pl-8"
            />
          </div>
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
            <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">সব স্ট্যাটাস</SelectItem>
              <SelectItem value="online">অনলাইন</SelectItem>
              <SelectItem value="offline">অফলাইন</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-sm">
            <Switch checked={auto} onCheckedChange={setAuto} id="auto" />
            <Label htmlFor="auto" className="cursor-pointer">
              {auto ? <Play className="inline h-3 w-3" /> : <Pause className="inline h-3 w-3" />} অটো-রিফ্রেশ
            </Label>
          </div>
          <Select value={String(interval)} onValueChange={(v) => setIntervalSec(Number(v))}>
            <SelectTrigger className="w-[110px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="3">৩ সেকেন্ড</SelectItem>
              <SelectItem value="5">৫ সেকেন্ড</SelectItem>
              <SelectItem value="10">১০ সেকেন্ড</SelectItem>
              <SelectItem value="30">৩০ সেকেন্ড</SelectItem>
              <SelectItem value="60">১ মিনিট</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Router cards */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {filtered.map((r) => (
          <div key={r.id} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-bold truncate">{r.name}</div>
                <div className="text-xs text-muted-foreground truncate">{r.model} · {r.ip}</div>
              </div>
              <Badge
                onClick={() => toggleStatus(r)}
                className={`cursor-pointer border-0 ${r.status === "online" ? "bg-emerald-500/15 text-emerald-600" : "bg-rose-500/15 text-rose-600"}`}
              >
                <span className={`mr-1 inline-block h-1.5 w-1.5 rounded-full ${r.status === "online" ? "bg-emerald-500" : "bg-rose-500"} animate-pulse`} />
                {r.status === "online" ? "অনলাইন" : "অফলাইন"}
              </Badge>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
              <Box icon={<Wifi className="h-4 w-4" />} l="PPPoE" v={toBn(r.users)} />
              <Box icon={<Cpu className="h-4 w-4" />} l="CPU" v={`${toBn(r.cpu)}%`} />
              <Box icon={<MemoryStick className="h-4 w-4" />} l="RAM" v={`${toBn(r.ram)}%`} />
            </div>
            <div className="mt-3 space-y-1.5">
              <Progress value={r.cpu} className="h-1.5" />
              <Progress value={r.ram} className="h-1.5" />
            </div>
            <div className="mt-3 text-xs text-muted-foreground">আপটাইম: <span className="font-semibold text-foreground">{r.uptime}</span></div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button variant="outline" size="sm" onClick={() => backup(r)}>
                <Download className="mr-1 h-3 w-3" /> ব্যাকআপ
              </Button>
              <Button variant="outline" size="sm" onClick={() => reboot(r)} disabled={r.status === "offline"}>
                <Power className="mr-1 h-3 w-3" /> রিবুট
              </Button>
              <Button variant="outline" size="sm" onClick={() => openEdit(r)}>
                <Pencil className="mr-1 h-3 w-3" /> এডিট
              </Button>
              <Button variant="outline" size="sm" className="text-rose-600 hover:text-rose-700" onClick={() => setConfirmDel(r)}>
                <Trash2 className="mr-1 h-3 w-3" /> ডিলিট
              </Button>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="col-span-full rounded-2xl border border-dashed border-border bg-muted/30 p-8 text-center text-sm text-muted-foreground">
            কোন রাউটার পাওয়া যায়নি।
          </div>
        )}
      </div>

      {/* Live bandwidth chart */}
      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <div className="font-semibold">লাইভ ব্যান্ডউইথ</div>
            <div className="text-xs text-muted-foreground">সকল রাউটারের সম্মিলিত ডাউনলোড/আপলোড (Mbps)</div>
          </div>
          {auto && <Badge className="border-0 bg-emerald-500/15 text-emerald-600"><span className="mr-1 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" /> LIVE</Badge>}
        </div>
        <BandwidthLineChart data={bw} />
      </div>

      {/* Quick action chips */}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => setModule("test")}><Plug className="mr-1 h-3 w-3" /> টেস্ট কানেকশন</Button>
        <Button variant="outline" size="sm" onClick={() => setModule("alerts")}><Bell className="mr-1 h-3 w-3" /> রিয়েলটাইম এলার্ট</Button>
        <Button variant="outline" size="sm" onClick={() => setModule("audit")}><FileText className="mr-1 h-3 w-3" /> অডিট লগ</Button>
        <Button variant="outline" size="sm" onClick={() => setModule("sync")}><Link2 className="mr-1 h-3 w-3" /> ONU-OLT সিঙ্ক</Button>
      </div>

      {/* Feature cards */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Feature icon={<ShieldOff className="h-4 w-4" />} t="অটো-সাসপেন্ড" d="মেয়াদ শেষ হলে স্বয়ংক্রিয়ভাবে PPPoE ইউজার সাসপেন্ড।" onClick={() => setModule("suspend")} />
        <Feature icon={<RotateCcw className="h-4 w-4" />} t="অটো-রিকানেক্ট" d="বিল পরিশোধ হলে তাৎক্ষণিক পুনঃসংযোগ।" onClick={() => setModule("reconnect")} />
        <Feature icon={<Radio className="h-4 w-4" />} t="Radius ইন্টিগ্রেশন" d="মাল্টি-সার্ভার Radius ব্যবস্থাপনা সাপোর্টেড।" onClick={() => setModule("radius")} />
        <Feature icon={<Gauge className="h-4 w-4" />} t="কিউ ম্যানেজমেন্ট" d="ডায়নামিক ব্যান্ডউইথ কিউ ও সিম্পল কিউ অটো-জেনারেট।" onClick={() => setModule("queue")} />
        <Feature icon={<Activity className="h-4 w-4" />} t="ইন্টারফেস মনিটরিং" d="সকল ইন্টারফেসে রিয়েল-টাইম ট্রাফিক গ্রাফ।" onClick={() => setModule("interface")} />
        <Feature icon={<HardDrive className="h-4 w-4" />} t="অটো ব্যাকআপ" d="প্রতিদিন রাউটার কনফিগ ব্যাকআপ ও রিস্টোর।" onClick={() => setModule("autobackup")} />
        <Feature icon={<Plug className="h-4 w-4" />} t="টেস্ট কানেকশন বাটন" d="API পোর্টে কানেকশন টেস্ট ও পিং।" onClick={() => setModule("test")} />
        <Feature icon={<Bell className="h-4 w-4" />} t="রিয়েলটাইম এলার্ট" d="রাউটার ডাউন/হাই-লোড ইনস্ট্যান্ট নোটিফিকেশন।" onClick={() => setModule("alerts")} />
        <Feature icon={<FileText className="h-4 w-4" />} t="অডিট লগ" d="প্রতিটি কনফিগ পরিবর্তনের লগ ও ইউজার ট্র্যাকিং।" onClick={() => setModule("audit")} />
       <Feature icon={<Link2 className="h-4 w-4" />} t="ONU-OLT সিঙ্ক" d="OLT হতে ONU অটো-ডিসকভার ও মাইক্রোটিকের সাথে সিঙ্ক।" onClick={() => setModule("sync")} />
       <Feature icon={<HardDrive className="h-4 w-4" />} t="IP পুল" d="PPPoE ইউজারদের জন্য IP রেঞ্জ পুল।" onClick={() => setModule("pool")} />
       <Feature icon={<Users className="h-4 w-4" />} t="PPPoE ইউজার" d="PPP সিক্রেট অ্যাড, এডিট ও ডিজেবল।" onClick={() => setModule("pppoe")} />
       <Feature icon={<Gauge className="h-4 w-4" />} t="PPP প্রফাইল" d="rate-limit ও পুল সহ প্রফাইল তৈরি করুন।" onClick={() => setModule("profile")} />
       <Feature icon={<Server className="h-4 w-4" />} t="প্যাকেজ ম্যাপিং" d="ISP প্যাকেজ ↔ PPP প্রফাইল ম্যাপ।" onClick={() => setModule("package")} />
       <Feature icon={<FileText className="h-4 w-4" />} t="সিস্টেম লগ" d="মাইক্রোটিক system log লাইভ ভিউ।" onClick={() => setModule("log")} />
       <Feature icon={<Download className="h-4 w-4" />} t="Sync All (রাউটার থেকে)" d="PPPoE, পুল, প্রফাইল ও লগ একসাথে ইম্পোর্ট করুন।" onClick={() => setModule("syncAll")} />
      </div>

      <ModuleDialog module={module} onClose={() => setModule(null)} routers={list} />


      {/* Add/Edit Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "রাউটার এডিট" : "নতুন রাউটার যোগ"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="নাম *"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Core-Mirpur" /></Field>
            <Field label="মডেল"><Input value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} /></Field>
            <Field label="IP অ্যাড্রেস *"><Input value={form.ip} onChange={(e) => setForm({ ...form, ip: e.target.value })} placeholder="192.168.88.1" /></Field>
            <Field label="API পোর্ট"><Input type="number" value={form.apiPort} onChange={(e) => setForm({ ...form, apiPort: Number(e.target.value) })} /></Field>
            <Field label="ইউজারনেম"><Input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} /></Field>
            <Field label="স্ট্যাটাস">
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as "online" | "offline" })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="online">অনলাইন</SelectItem>
                  <SelectItem value="offline">অফলাইন</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="পাসওয়ার্ড"><Input type="password" value={form.password ?? ""} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="MikroTik API পাসওয়ার্ড" autoComplete="new-password" /></Field>
            <div className="flex items-center justify-between rounded-lg border border-border p-3 sm:col-span-2">
              <Label className="text-sm">অটো-সাসপেন্ড</Label>
              <Switch checked={!!form.autoSuspend} onCheckedChange={(v) => setForm({ ...form, autoSuspend: v })} />
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border p-3 sm:col-span-2">
              <Label className="text-sm">দৈনিক অটো-ব্যাকআপ</Label>
              <Switch checked={!!form.autoBackup} onCheckedChange={(v) => setForm({ ...form, autoBackup: v })} />
            </div>
          </div>
          {(() => {
            const key = form.id || `__new__:${form.ip}`;
            const hist = testHistory[key] ?? [];
            if (hist.length === 0) return null;
            const avg = Math.round(hist.reduce((s, h) => s + h.latency, 0) / hist.length);
            const okCount = hist.filter((h) => h.ok).length;
            return (
              <div className="mt-3 rounded-lg border border-border bg-muted/30 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <Activity className="h-4 w-4 text-primary" /> সাম্প্রতিক টেস্ট হিস্ট্রি
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Badge variant="secondary">সফল {okCount}/{hist.length}</Badge>
                    <Badge variant="outline">গড় {avg}ms</Badge>
                    <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={() => setTestHistory((p) => { const n = { ...p }; delete n[key]; return n; })}>
                      ক্লিয়ার
                    </Button>
                  </div>
                </div>
                <ScrollArea className="max-h-40">
                  <ul className="space-y-1">
                    {hist.map((h, i) => (
                      <li key={i} className="flex items-center justify-between rounded-md border border-border/60 bg-background px-2 py-1.5 text-xs">
                        <span className="flex items-center gap-1.5">
                          {h.ok ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> : <XCircle className="h-3.5 w-3.5 text-rose-500" />}
                          <span className="text-muted-foreground">{new Date(h.at).toLocaleTimeString("bn-BD")}</span>
                        </span>
                        <span className="flex items-center gap-2">
                          <span className="font-mono">{h.latency}ms</span>
                          {!h.ok && h.reason && <span className="max-w-[16rem] truncate text-rose-500">{h.reason}</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                </ScrollArea>
              </div>
            );
          })()}
          <DialogFooter className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={testConnection} disabled={testing}>
                {testing ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Plug className="mr-1 h-4 w-4" />}
                API সংযোগ টেস্ট
              </Button>
              {testResult && (
                <Badge variant={testResult.ok ? "default" : "destructive"} className="gap-1">
                  {testResult.ok ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                  {testResult.ok ? `সফল • ${testResult.latency}ms` : `ব্যর্থ • ${testResult.reason}`}
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={() => setOpen(false)}>বাতিল</Button>
              <Button className="gradient-brand text-white" onClick={save}>সংরক্ষণ</Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <AlertDialog open={!!confirmDel} onOpenChange={(o) => !o && setConfirmDel(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>রাউটার ডিলিট করবেন?</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmDel?.name} ({confirmDel?.ip}) স্থায়ীভাবে মুছে ফেলা হবে।
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>বাতিল</AlertDialogCancel>
            <AlertDialogAction className="bg-rose-600 hover:bg-rose-700" onClick={doDelete}>ডিলিট</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  );
}

function Stat({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: string; tone?: "emerald" | "rose" }) {
  const toneCls = tone === "emerald" ? "text-emerald-600" : tone === "rose" ? "text-rose-600" : "text-primary";
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center justify-between">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className={`grid h-7 w-7 place-items-center rounded-md bg-accent/50 ${toneCls}`}>{icon}</div>
      </div>
      <div className={`mt-2 text-xl font-bold ${toneCls}`}>{value}</div>
    </div>
  );
}

function Box({ icon, l, v }: { icon: React.ReactNode; l: string; v: string }) {
  return (
    <div className="rounded-lg bg-accent/40 p-2">
      <div className="mx-auto grid h-7 w-7 place-items-center rounded-md bg-card text-primary">{icon}</div>
      <div className="mt-1 text-[10px] text-muted-foreground">{l}</div>
      <div className="font-bold">{v}</div>
    </div>
  );
}

function Feature({ icon, t, d, onClick }: { icon?: React.ReactNode; t: string; d: string; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group text-left rounded-2xl border border-border bg-card p-4 transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
    >
      <div className="flex items-center gap-2">
        {icon && <span className="grid h-7 w-7 place-items-center rounded-md bg-primary/10 text-primary">{icon}</span>}
        <div className="font-semibold">{t}</div>
      </div>
      <div className="mt-2 text-xs text-muted-foreground">{d}</div>
      <div className="mt-2 text-[11px] font-medium text-primary opacity-0 transition group-hover:opacity-100">খুলুন →</div>
    </button>
  );
}

type ModuleKey =
  | "suspend" | "reconnect" | "radius" | "queue" | "interface" | "autobackup"
  | "test" | "alerts" | "audit" | "sync"
  | "pool" | "pppoe" | "profile" | "package" | "log" | "syncAll";

const MODULE_META: Record<ModuleKey, { title: string; subtitle: string }> = {
  suspend: { title: "অটো-সাসপেন্ড সেটিংস", subtitle: "মেয়াদ শেষ হলে স্বয়ংক্রিয়ভাবে PPPoE ইউজার সাসপেন্ড।" },
  reconnect: { title: "অটো-রিকানেক্ট সেটিংস", subtitle: "বিল পরিশোধ হলে তাৎক্ষণিক পুনঃসংযোগ।" },
  radius: { title: "Radius ইন্টিগ্রেশন", subtitle: "মাল্টি-সার্ভার Radius কনফিগারেশন।" },
  queue: { title: "কিউ ম্যানেজমেন্ট", subtitle: "ডায়নামিক ও সিম্পল কিউ অটো-জেনারেট।" },
  interface: { title: "ইন্টারফেস মনিটরিং", subtitle: "রিয়েল-টাইম ট্রাফিক গ্রাফ।" },
  autobackup: { title: "অটো ব্যাকআপ সেটিংস", subtitle: "দৈনিক কনফিগ ব্যাকআপ ও রিস্টোর।" },
  test: { title: "টেস্ট কানেকশন", subtitle: "API পোর্টে কানেকশন টেস্ট ও পিং।" },
  alerts: { title: "রিয়েলটাইম এলার্ট", subtitle: "রাউটার ইভেন্ট নোটিফিকেশন।" },
  audit: { title: "অডিট লগ", subtitle: "প্রতিটি কনফিগ পরিবর্তনের লগ।" },
  sync: { title: "ONU-OLT সিঙ্ক", subtitle: "OLT হতে ONU অটো-ডিসকভার ও সিঙ্ক।" },
  pool: { title: "IP পুল ব্যবস্থাপনা", subtitle: "PPPoE ইউজারদের জন্য IP রেঞ্জ পুল তৈরি ও পরিচালনা।" },
  pppoe: { title: "PPPoE ইউজার", subtitle: "PPPoE সিক্রেট অ্যাড / এডিট / ডিজেবল।" },
  profile: { title: "PPP প্রফাইল", subtitle: "rate-limit, pool ও সেশন প্রফাইল সেট করুন।" },
  package: { title: "প্যাকেজ ম্যাপিং", subtitle: "ISP প্যাকেজকে PPP প্রফাইলের সাথে ম্যাপ করুন।" },
  log: { title: "সিস্টেম লগ", subtitle: "মাইক্রোটিক system log লাইভ ভিউ।" },
  syncAll: { title: "Sync All — রাউটার থেকে সব ইম্পোর্ট", subtitle: "PPPoE, IP Pool, Profile ও System Log একসাথে রাউটার থেকে টেনে আনুন।" },
};

// ---- Mock MikroTik fetchers (replace with createServerFn → /rest/* call later) ----
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function mtFetchPools(routerId: string) {
  await wait(600 + Math.random() * 400);
  const seed = routerId.charCodeAt(0) % 3;
  return [
    { name: `pppoe-pool-imp-${seed}a`, range: `10.${20 + seed}.10.2-10.${20 + seed}.10.254`, used: 80 + seed * 20, total: 253 },
    { name: `pppoe-pool-imp-${seed}b`, range: `10.${20 + seed}.20.2-10.${20 + seed}.20.254`, used: 35, total: 253 },
    { name: `hotspot-imp-${seed}`, range: `172.16.${seed}.2-172.16.${seed}.200`, used: 12, total: 199 },
  ];
}
async function mtFetchPppoe(routerId: string) {
  await wait(700 + Math.random() * 500);
  const base = 2000 + (routerId.charCodeAt(0) % 5) * 100;
  return Array.from({ length: 8 }).map((_, i) => ({
    user: `imp${base + i}`,
    profile: ["home-10", "home-20", "pro-50", "biz-100"][i % 4],
    pool: ["pppoe-pool-1", "pppoe-pool-2"][i % 2],
    service: ["হোম ১০", "ফ্যামিলি ২০", "প্রো ৫০", "বিজনেস ১০০"][i % 4],
    status: (i % 5 === 0 ? "disabled" : "active") as "active" | "disabled",
    mtu: 1492,
  }));
}
async function mtFetchProfiles(_routerId: string) {
  await wait(500 + Math.random() * 300);
  return [
    { name: "home-10", rate: "10M/10M", pool: "pppoe-pool-1", session: 1 },
    { name: "home-20", rate: "20M/20M", pool: "pppoe-pool-1", session: 1 },
    { name: "pro-50", rate: "50M/50M", pool: "pppoe-pool-2", session: 2 },
    { name: "biz-100", rate: "100M/100M", pool: "pppoe-pool-2", session: 4 },
    { name: "ultra-200", rate: "200M/200M", pool: "pppoe-pool-2", session: 4 },
  ];
}
async function mtFetchLogs(_routerId: string) {
  await wait(400 + Math.random() * 300);
  const now = new Date();
  const ts = (off: number) => new Date(now.getTime() - off * 1000).toLocaleTimeString("bn-BD");
  return [
    { t: ts(0), topic: "system,info", msg: "fetched via /system log print" },
    { t: ts(7), topic: "pppoe,info", msg: `user${1800 + Math.floor(Math.random() * 99)} logged in` },
    { t: ts(15), topic: "dhcp,info", msg: "lease 10.10.10.88 → 7c:5a:1e:..." },
    { t: ts(28), topic: "firewall,warning", msg: "drop input src=185.220.* dst-port=22" },
    { t: ts(40), topic: "pppoe,warning", msg: `user${1700 + Math.floor(Math.random() * 99)} disconnected (link down)` },
  ];
}

// Reusable router picker for import dialogs
function RouterPicker({ routers, value, onChange }: { routers?: { id: string; name: string; status: string }[]; value: string; onChange: (v: string) => void }) {
  const list = routers ?? [];
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-9 w-[200px]"><SelectValue placeholder="রাউটার বাছাই করুন" /></SelectTrigger>
      <SelectContent>
        {list.length === 0 && <SelectItem value="mock-r1">Mock Router</SelectItem>}
        {list.map((r) => (
          <SelectItem key={r.id} value={r.id} disabled={r.status === "offline"}>
            {r.name} {r.status === "offline" ? "(offline)" : ""}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function ModuleDialog({
  module, onClose, routers,
}: { module: ModuleKey | null; onClose: () => void; routers: Router[] }) {
  const open = module !== null;
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{module ? MODULE_META[module].title : ""}</DialogTitle>
          <p className="text-xs text-muted-foreground">{module ? MODULE_META[module].subtitle : ""}</p>
        </DialogHeader>
        <ScrollArea className="max-h-[60vh] pr-3">
          {module === "suspend" && <AutoSuspendPanel />}
          {module === "reconnect" && <AutoReconnectPanel />}
          {module === "radius" && <RadiusPanel />}
          {module === "queue" && <QueuePanel />}
          {module === "interface" && <InterfacePanel routers={routers} />}
          {module === "autobackup" && <AutoBackupPanel />}
          {module === "test" && <TestConnectionPanel routers={routers} />}
          {module === "alerts" && <AlertsPanel routers={routers} />}
          {module === "audit" && <AuditLogPanel />}
          {module === "sync" && <OnuOltSyncPanel />}
          {module === "pool" && <PoolPanel routers={routers} />}
          {module === "pppoe" && <PppoePanel routers={routers} />}
          {module === "profile" && <ProfilePanel routers={routers} />}
          {module === "package" && <PackageMapPanel />}
          {module === "log" && <SystemLogPanel routers={routers} />}
          {module === "syncAll" && <SyncAllPanel routers={routers} />}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-border p-3">
      <Label className="text-sm">{label}</Label>
      {children}
    </div>
  );
}

function AutoSuspendPanel() {
  const [on, setOn] = useState(true);
  const [grace, setGrace] = useState(3);
  const [notify, setNotify] = useState(true);
  return (
    <div className="space-y-3">
      <Row label="অটো-সাসপেন্ড সক্রিয়"><Switch checked={on} onCheckedChange={setOn} /></Row>
      <Row label="গ্রেস পিরিয়ড (দিন)"><Input type="number" className="w-24" value={grace} onChange={(e) => setGrace(+e.target.value)} /></Row>
      <Row label="SMS নোটিফিকেশন"><Switch checked={notify} onCheckedChange={setNotify} /></Row>
      <Button className="w-full gradient-brand text-white" onClick={() => toast.success("সেটিংস সংরক্ষিত")}><Save className="mr-1 h-4 w-4" /> সংরক্ষণ</Button>
    </div>
  );
}
function AutoReconnectPanel() {
  const [on, setOn] = useState(true);
  const [delay, setDelay] = useState(30);
  return (
    <div className="space-y-3">
      <Row label="অটো-রিকানেক্ট সক্রিয়"><Switch checked={on} onCheckedChange={setOn} /></Row>
      <Row label="পেমেন্টের পর বিলম্ব (সেকেন্ড)"><Input type="number" className="w-24" value={delay} onChange={(e) => setDelay(+e.target.value)} /></Row>
      <Button className="w-full gradient-brand text-white" onClick={() => toast.success("সেটিংস সংরক্ষিত")}><Save className="mr-1 h-4 w-4" /> সংরক্ষণ</Button>
    </div>
  );
}
function RadiusPanel() {
  const [host, setHost] = useState("10.10.10.5");
  const [secret, setSecret] = useState("strong-secret");
  return (
    <div className="space-y-3">
      <Row label="Radius হোস্ট"><Input className="w-56" value={host} onChange={(e) => setHost(e.target.value)} /></Row>
      <Row label="শেয়ার্ড সিক্রেট"><Input className="w-56" type="password" value={secret} onChange={(e) => setSecret(e.target.value)} /></Row>
      <div className="flex gap-2">
        <Button variant="outline" className="flex-1" onClick={() => toast.success("Radius এ পিং সফল (১২ms)")}><Plug className="mr-1 h-4 w-4" /> টেস্ট</Button>
        <Button className="flex-1 gradient-brand text-white" onClick={() => toast.success("Radius কনফিগ সংরক্ষিত")}><Save className="mr-1 h-4 w-4" /> সংরক্ষণ</Button>
      </div>
    </div>
  );
}
function QueuePanel() {
  const queues = [
    { name: "P-101 (5Mbps)", up: "5M", down: "5M", users: 84 },
    { name: "P-102 (10Mbps)", up: "10M", down: "10M", users: 210 },
    { name: "P-103 (20Mbps)", up: "20M", down: "20M", users: 142 },
    { name: "P-104 (50Mbps)", up: "50M", down: "50M", users: 56 },
  ];
  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs"><tr><th className="p-2 text-left">কিউ</th><th className="p-2">আপ</th><th className="p-2">ডাউন</th><th className="p-2">ইউজার</th></tr></thead>
          <tbody>{queues.map((q) => <tr key={q.name} className="border-t border-border"><td className="p-2">{q.name}</td><td className="p-2 text-center">{q.up}</td><td className="p-2 text-center">{q.down}</td><td className="p-2 text-center">{toBn(q.users)}</td></tr>)}</tbody>
        </table>
      </div>
      <Button className="w-full gradient-brand text-white" onClick={() => toast.success("সকল কিউ রি-জেনারেট হয়েছে")}><RefreshCw className="mr-1 h-4 w-4" /> অটো রি-জেনারেট</Button>
    </div>
  );
}
function InterfacePanel({ routers }: { routers: Router[] }) {
  const ifaces = ["ether1-WAN", "ether2-LAN", "ether3-PPPoE", "sfp1-Uplink"];
  return (
    <div className="space-y-2">
      {routers.filter((r) => r.status === "online").flatMap((r) =>
        ifaces.map((i) => (
          <div key={`${r.id}-${i}`} className="flex items-center justify-between rounded-lg border border-border p-2 text-sm">
            <div><span className="font-semibold">{r.name}</span> <span className="text-muted-foreground">/ {i}</span></div>
            <div className="text-xs text-muted-foreground">↓ {toBn(Math.round(50 + Math.random() * 300))} Mbps · ↑ {toBn(Math.round(20 + Math.random() * 100))} Mbps</div>
          </div>
        )),
      )}
    </div>
  );
}
function AutoBackupPanel() {
  const [on, setOn] = useState(true);
  const [time, setTime] = useState("03:00");
  const [keep, setKeep] = useState(30);
  return (
    <div className="space-y-3">
      <Row label="দৈনিক অটো-ব্যাকআপ"><Switch checked={on} onCheckedChange={setOn} /></Row>
      <Row label="ব্যাকআপ সময়"><Input type="time" className="w-32" value={time} onChange={(e) => setTime(e.target.value)} /></Row>
      <Row label="রিটেনশন (দিন)"><Input type="number" className="w-24" value={keep} onChange={(e) => setKeep(+e.target.value)} /></Row>
      <Button className="w-full gradient-brand text-white" onClick={() => toast.success("শিডিউল সংরক্ষিত")}><Save className="mr-1 h-4 w-4" /> সংরক্ষণ</Button>
    </div>
  );
}
function TestConnectionPanel({ routers }: { routers: Router[] }) {
  const [sel, setSel] = useState(routers[0]?.id ?? "");
  const [result, setResult] = useState<{ ok: boolean; ms: number; msg: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const run = () => {
    const r = routers.find((x) => x.id === sel);
    if (!r) return;
    setLoading(true); setResult(null);
    setTimeout(() => {
      const ok = r.status === "online";
      setResult({ ok, ms: Math.round(5 + Math.random() * 40), msg: ok ? "API কানেকশন সফল" : "হোস্ট আনরিচেবল" });
      setLoading(false);
    }, 900);
  };
  return (
    <div className="space-y-3">
      <Row label="রাউটার নির্বাচন">
        <Select value={sel} onValueChange={setSel}>
          <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
          <SelectContent>{routers.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
        </Select>
      </Row>
      <Button className="w-full gradient-brand text-white" disabled={loading || !sel} onClick={run}>
        {loading ? <RefreshCw className="mr-1 h-4 w-4 animate-spin" /> : <Plug className="mr-1 h-4 w-4" />} টেস্ট চালান
      </Button>
      {result && (
        <div className={`flex items-center gap-2 rounded-lg border p-3 text-sm ${result.ok ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700" : "border-rose-500/30 bg-rose-500/10 text-rose-700"}`}>
          {result.ok ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
          <span>{result.msg} · {toBn(result.ms)} ms</span>
        </div>
      )}
    </div>
  );
}
type RouterOverride = {
  enabled: boolean;
  cpu?: number;
  ram?: number;
  downSec?: number;
  latency?: number;
  channels: { email: boolean; sms: boolean; push: boolean; webhook: boolean };
  minSeverity: "info" | "warn" | "error";
  recipients: string;
};

function AlertsPanel({ routers }: { routers: Router[] }) {
  const [cpu, setCpu] = useState(80);
  const [ram, setRam] = useState(85);
  const [downSec, setDownSec] = useState(60);
  const [latency, setLatency] = useState(150);

  const [chEmail, setChEmail] = useState(true);
  const [chSms, setChSms] = useState(true);
  const [chPush, setChPush] = useState(false);
  const [chWebhook, setChWebhook] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState("https://hooks.example.com/mikrotik");

  const [minSeverity, setMinSeverity] = useState<"info" | "warn" | "error">("warn");
  const [batchMode, setBatchMode] = useState<"instant" | "batch" | "digest">("batch");
  const [batchWindow, setBatchWindow] = useState(5);
  const [quietFrom, setQuietFrom] = useState("23:00");
  const [quietTo, setQuietTo] = useState("07:00");

  // Per-router overrides
  const defaultOverride = (): RouterOverride => ({
    enabled: false,
    channels: { email: true, sms: false, push: false, webhook: false },
    minSeverity: "warn",
    recipients: "",
  });
  const [overrides, setOverrides] = useState<Record<string, RouterOverride>>(() =>
    Object.fromEntries(routers.map((r) => [r.id, defaultOverride()])),
  );
  const [selRouter, setSelRouter] = useState<string>(routers[0]?.id ?? "");

  const updateOv = (id: string, patch: Partial<RouterOverride>) =>
    setOverrides((o) => ({ ...o, [id]: { ...(o[id] ?? defaultOverride()), ...patch } }));
  const updateCh = (id: string, k: keyof RouterOverride["channels"], v: boolean) =>
    setOverrides((o) => {
      const cur = o[id] ?? defaultOverride();
      return { ...o, [id]: { ...cur, channels: { ...cur.channels, [k]: v } } };
    });
  const resetOv = (id: string) => setOverrides((o) => ({ ...o, [id]: defaultOverride() }));

  const cur = overrides[selRouter] ?? defaultOverride();
  const overrideCount = Object.values(overrides).filter((o) => o.enabled).length;

  // Group-based rules
  type GroupRule = {
    id: string;
    name: string;
    members: string[];
    cpu: number; ram: number; downSec: number; latency: number;
    channels: { email: boolean; sms: boolean; push: boolean; webhook: boolean };
    minSeverity: "info" | "warn" | "error";
    recipients: string;
  };
  const initialGroups: GroupRule[] = [
    {
      id: "g-core", name: "Core রাউটার", members: routers.slice(0, Math.min(2, routers.length)).map((r) => r.id),
      cpu: 70, ram: 75, downSec: 30, latency: 100,
      channels: { email: true, sms: true, push: true, webhook: false },
      minSeverity: "warn", recipients: "noc@isp.com",
    },
    {
      id: "g-edge", name: "Edge রাউটার", members: routers.slice(2).map((r) => r.id),
      cpu: 85, ram: 90, downSec: 120, latency: 200,
      channels: { email: true, sms: false, push: false, webhook: false },
      minSeverity: "error", recipients: "support@isp.com",
    },
  ];
  const [groups, setGroups] = useState<GroupRule[]>(initialGroups);
  const [selGroup, setSelGroup] = useState<string>(initialGroups[0]?.id ?? "");
  const grp = groups.find((g) => g.id === selGroup);

  const updateGrp = (id: string, patch: Partial<GroupRule>) =>
    setGroups((gs) => gs.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  const updateGrpCh = (id: string, k: keyof GroupRule["channels"], v: boolean) =>
    setGroups((gs) => gs.map((g) => (g.id === id ? { ...g, channels: { ...g.channels, [k]: v } } : g)));
  const toggleMember = (id: string, rid: string) =>
    setGroups((gs) => gs.map((g) => g.id === id ? { ...g, members: g.members.includes(rid) ? g.members.filter((x) => x !== rid) : [...g.members, rid] } : g));
  const addGroup = () => {
    const id = `g-${Date.now()}`;
    const ng: GroupRule = { id, name: "নতুন গ্রুপ", members: [], cpu: 80, ram: 85, downSec: 60, latency: 150, channels: { email: true, sms: false, push: false, webhook: false }, minSeverity: "warn", recipients: "" };
    setGroups((gs) => [...gs, ng]); setSelGroup(id);
  };
  const removeGroup = (id: string) => {
    setGroups((gs) => gs.filter((g) => g.id !== id));
    if (selGroup === id) setSelGroup(groups.find((g) => g.id !== id)?.id ?? "");
  };
  const testGroup = (id: string) => {
    const g = groups.find((x) => x.id === id); if (!g) return;
    const chs = [g.channels.email && "Email", g.channels.sms && "SMS", g.channels.push && "Push", g.channels.webhook && "Webhook"].filter(Boolean).join(", ");
    toast.success(`${g.name} (${toBn(g.members.length)}টি রাউটার): টেস্ট পাঠানো — ${chs || "কোনো চ্যানেল নেই"}`);
  };

  // Batch test per group
  type BatchItem = { id: string; name: string; ip: string; ok: boolean; latency: number; reason?: string };
  type BatchRun = { startedAt: number; finishedAt?: number; items: BatchItem[]; total: number; done: number };
  const [batchRuns, setBatchRuns] = useState<Record<string, BatchRun>>({});
  const [batchBusy, setBatchBusy] = useState<string | null>(null);

  const runBatchTest = async (id: string) => {
    const g = groups.find((x) => x.id === id); if (!g) return;
    const members = g.members.map((mid) => routers.find((r) => r.id === mid)).filter(Boolean) as Router[];
    if (members.length === 0) { toast.error("এই গ্রুপে কোনো রাউটার নেই"); return; }
    setBatchBusy(id);
    setBatchRuns((s) => ({ ...s, [id]: { startedAt: Date.now(), items: [], total: members.length, done: 0 } }));
    const results: BatchItem[] = [];
    for (const r of members) {
      await new Promise((res) => setTimeout(res, 250 + Math.random() * 350));
      const online = r.status === "online";
      // Simulate: offline → fail; online → 90% pass
      const ok = online && Math.random() > 0.1;
      const latency = ok ? Math.round(20 + Math.random() * 120) : 0;
      const reason = !online ? "রাউটার অফলাইন" : !ok ? "নোটিফিকেশন গেটওয়ে টাইমআউট" : undefined;
      const item: BatchItem = { id: r.id, name: r.name, ip: r.ip, ok, latency, reason };
      results.push(item);
      setBatchRuns((s) => ({ ...s, [id]: { ...(s[id] as BatchRun), items: [...results], done: results.length } }));
    }
    setBatchRuns((s) => ({ ...s, [id]: { ...(s[id] as BatchRun), finishedAt: Date.now() } }));
    setBatchBusy(null);
    const pass = results.filter((x) => x.ok).length;
    const fail = results.length - pass;
    if (fail === 0) toast.success(`${g.name}: সব ${toBn(pass)}টি রাউটারে টেস্ট সফল`);
    else toast.error(`${g.name}: ${toBn(pass)} সফল · ${toBn(fail)} ব্যর্থ`);
  };


  const alerts = [
    { t: "Edge-Uttara অফলাইন", k: "error", time: "২ মিনিট আগে" },
    { t: "Core-Mirpur CPU > ৮০%", k: "warn", time: "১৫ মিনিট আগে" },
    { t: "Edge-Dhanmondi ব্যাকআপ সম্পন্ন", k: "info", time: "১ ঘণ্টা আগে" },
  ];

  const test = () => toast.success(`টেস্ট এলার্ট পাঠানো হয়েছে — ${[chEmail && "Email", chSms && "SMS", chPush && "Push", chWebhook && "Webhook"].filter(Boolean).join(", ") || "কোনো চ্যানেল সক্রিয় নয়"}`);
  const save = () => toast.success(`এলার্ট কনফিগ সংরক্ষিত · ${toBn(overrideCount)}টি রাউটার ওভাররাইড সহ`);
  const testRouter = (id: string) => {
    const r = routers.find((x) => x.id === id);
    const ov = overrides[id] ?? defaultOverride();
    const chs = [ov.channels.email && "Email", ov.channels.sms && "SMS", ov.channels.push && "Push", ov.channels.webhook && "Webhook"].filter(Boolean).join(", ");
    toast.success(`${r?.name}: টেস্ট পাঠানো হয়েছে — ${chs || "ডিফল্ট চ্যানেল"}`);
  };

  return (
    <div className="space-y-4">
      {/* Global Thresholds */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <div className="text-xs font-semibold text-muted-foreground">গ্লোবাল থ্রেশহোল্ড (ডিফল্ট)</div>
          {overrideCount > 0 && <Badge variant="secondary" className="text-xs">{toBn(overrideCount)}টি রাউটারে ওভাররাইড</Badge>}
        </div>
        <div className="space-y-2">
          <Row label="CPU এলার্ট (%)"><Input type="number" className="w-24" value={cpu} onChange={(e) => setCpu(+e.target.value)} /></Row>
          <Row label="RAM এলার্ট (%)"><Input type="number" className="w-24" value={ram} onChange={(e) => setRam(+e.target.value)} /></Row>
          <Row label="ডাউনটাইম (সেকেন্ড)"><Input type="number" className="w-24" value={downSec} onChange={(e) => setDownSec(+e.target.value)} /></Row>
          <Row label="লেটেন্সি (ms)"><Input type="number" className="w-24" value={latency} onChange={(e) => setLatency(+e.target.value)} /></Row>
        </div>
      </div>

      {/* Notification channels */}
      <div>
        <div className="mb-2 text-xs font-semibold text-muted-foreground">ডিফল্ট নোটিফিকেশন</div>
        <div className="space-y-2">
          <Row label="ইমেইল"><Switch checked={chEmail} onCheckedChange={setChEmail} /></Row>
          <Row label="SMS"><Switch checked={chSms} onCheckedChange={setChSms} /></Row>
          <Row label="পুশ নোটিফিকেশন"><Switch checked={chPush} onCheckedChange={setChPush} /></Row>
          <Row label="ওয়েবহুক"><Switch checked={chWebhook} onCheckedChange={setChWebhook} /></Row>
          {chWebhook && (
            <Input value={webhookUrl} onChange={(e) => setWebhookUrl(e.target.value)} placeholder="https://hooks.example.com/..." />
          )}
          <Row label="নূন্যতম সিভিয়ারিটি">
            <Select value={minSeverity} onValueChange={(v) => setMinSeverity(v as typeof minSeverity)}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="info">Info+</SelectItem>
                <SelectItem value="warn">Warning+</SelectItem>
                <SelectItem value="error">Error শুধু</SelectItem>
              </SelectContent>
            </Select>
          </Row>
        </div>
      </div>

      {/* Per-router overrides */}
      <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
        <div className="mb-2 flex items-center justify-between">
          <div className="text-xs font-semibold text-primary">প্রতি রাউটারের জন্য আলাদা রুল</div>
          <Select value={selRouter} onValueChange={setSelRouter}>
            <SelectTrigger className="h-8 w-52"><SelectValue placeholder="রাউটার নির্বাচন" /></SelectTrigger>
            <SelectContent>
              {routers.map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  {r.name} {overrides[r.id]?.enabled ? "•" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {selRouter && (
          <div className="space-y-2">
            <Row label="কাস্টম রুল সক্রিয়">
              <Switch checked={cur.enabled} onCheckedChange={(v) => updateOv(selRouter, { enabled: v })} />
            </Row>

            {cur.enabled && (
              <>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Field label="CPU (%)"><Input type="number" value={cur.cpu ?? cpu} onChange={(e) => updateOv(selRouter, { cpu: +e.target.value })} /></Field>
                  <Field label="RAM (%)"><Input type="number" value={cur.ram ?? ram} onChange={(e) => updateOv(selRouter, { ram: +e.target.value })} /></Field>
                  <Field label="ডাউনটাইম (sec)"><Input type="number" value={cur.downSec ?? downSec} onChange={(e) => updateOv(selRouter, { downSec: +e.target.value })} /></Field>
                  <Field label="লেটেন্সি (ms)"><Input type="number" value={cur.latency ?? latency} onChange={(e) => updateOv(selRouter, { latency: +e.target.value })} /></Field>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Row label="Email"><Switch checked={cur.channels.email} onCheckedChange={(v) => updateCh(selRouter, "email", v)} /></Row>
                  <Row label="SMS"><Switch checked={cur.channels.sms} onCheckedChange={(v) => updateCh(selRouter, "sms", v)} /></Row>
                  <Row label="Push"><Switch checked={cur.channels.push} onCheckedChange={(v) => updateCh(selRouter, "push", v)} /></Row>
                  <Row label="Webhook"><Switch checked={cur.channels.webhook} onCheckedChange={(v) => updateCh(selRouter, "webhook", v)} /></Row>
                </div>
                <Row label="নূন্যতম সিভিয়ারিটি">
                  <Select value={cur.minSeverity} onValueChange={(v) => updateOv(selRouter, { minSeverity: v as RouterOverride["minSeverity"] })}>
                    <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="info">Info+</SelectItem>
                      <SelectItem value="warn">Warning+</SelectItem>
                      <SelectItem value="error">Error শুধু</SelectItem>
                    </SelectContent>
                  </Select>
                </Row>
                <Field label="রেসিপিয়েন্ট (কমা দিয়ে আলাদা ইমেইল/মোবাইল)">
                  <Input placeholder="noc@isp.com, 01XXXXXXXXX" value={cur.recipients} onChange={(e) => updateOv(selRouter, { recipients: e.target.value })} />
                </Field>
                <div className="flex gap-2 pt-1">
                  <Button size="sm" variant="outline" className="flex-1" onClick={() => testRouter(selRouter)}>
                    <Bell className="mr-1 h-3 w-3" /> এই রাউটারে টেস্ট
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => resetOv(selRouter)}>
                    <RotateCcw className="mr-1 h-3 w-3" /> রিসেট
                  </Button>
                </div>
              </>
            )}
          </div>
        )}

        {/* Overview list */}
        {overrideCount > 0 && (
          <div className="mt-3 space-y-1 border-t border-primary/20 pt-2">
            <div className="text-xs font-semibold text-muted-foreground">সক্রিয় ওভাররাইড</div>
            {routers.filter((r) => overrides[r.id]?.enabled).map((r) => {
              const o = overrides[r.id]!;
              const chs = [o.channels.email && "E", o.channels.sms && "S", o.channels.push && "P", o.channels.webhook && "W"].filter(Boolean).join("/");
              return (
                <div key={r.id} className="flex items-center justify-between rounded border border-border bg-card px-2 py-1 text-xs">
                  <button className="font-medium hover:underline" onClick={() => setSelRouter(r.id)}>{r.name}</button>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <span>CPU {toBn(o.cpu ?? cpu)}% · RAM {toBn(o.ram ?? ram)}%</span>
                    <Badge variant="outline" className="text-[10px]">{chs || "—"}</Badge>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Group-based rules */}
      <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-700">
            <Users className="h-3.5 w-3.5" /> রাউটার গ্রুপ অনুযায়ী রুল
          </div>
          <div className="flex items-center gap-2">
            <Select value={selGroup} onValueChange={setSelGroup}>
              <SelectTrigger className="h-8 w-52"><SelectValue placeholder="গ্রুপ নির্বাচন" /></SelectTrigger>
              <SelectContent>
                {groups.map((g) => (
                  <SelectItem key={g.id} value={g.id}>{g.name} ({toBn(g.members.length)})</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button size="sm" variant="outline" onClick={addGroup}><Plus className="h-3 w-3" /></Button>
          </div>
        </div>

        {grp && (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Input value={grp.name} onChange={(e) => updateGrp(grp.id, { name: e.target.value })} className="h-8 flex-1" />
              <Button size="sm" variant="ghost" onClick={() => removeGroup(grp.id)}>
                <Trash2 className="h-3 w-3 text-rose-500" />
              </Button>
            </div>

            <div>
              <div className="mb-1 text-[11px] font-semibold text-muted-foreground">মেম্বার রাউটার</div>
              <div className="flex flex-wrap gap-1.5 rounded border border-border bg-card p-2">
                {routers.map((r) => {
                  const on = grp.members.includes(r.id);
                  return (
                    <button
                      key={r.id}
                      onClick={() => toggleMember(grp.id, r.id)}
                      className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition-colors ${on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-muted/40 text-muted-foreground hover:bg-muted"}`}
                    >
                      {on ? <CheckCircle2 className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                      {r.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <Field label="CPU (%)"><Input type="number" value={grp.cpu} onChange={(e) => updateGrp(grp.id, { cpu: +e.target.value })} /></Field>
              <Field label="RAM (%)"><Input type="number" value={grp.ram} onChange={(e) => updateGrp(grp.id, { ram: +e.target.value })} /></Field>
              <Field label="ডাউনটাইম (sec)"><Input type="number" value={grp.downSec} onChange={(e) => updateGrp(grp.id, { downSec: +e.target.value })} /></Field>
              <Field label="লেটেন্সি (ms)"><Input type="number" value={grp.latency} onChange={(e) => updateGrp(grp.id, { latency: +e.target.value })} /></Field>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <Row label="Email"><Switch checked={grp.channels.email} onCheckedChange={(v) => updateGrpCh(grp.id, "email", v)} /></Row>
              <Row label="SMS"><Switch checked={grp.channels.sms} onCheckedChange={(v) => updateGrpCh(grp.id, "sms", v)} /></Row>
              <Row label="Push"><Switch checked={grp.channels.push} onCheckedChange={(v) => updateGrpCh(grp.id, "push", v)} /></Row>
              <Row label="Webhook"><Switch checked={grp.channels.webhook} onCheckedChange={(v) => updateGrpCh(grp.id, "webhook", v)} /></Row>
            </div>
            <Row label="নূন্যতম সিভিয়ারিটি">
              <Select value={grp.minSeverity} onValueChange={(v) => updateGrp(grp.id, { minSeverity: v as GroupRule["minSeverity"] })}>
                <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="info">Info+</SelectItem>
                  <SelectItem value="warn">Warning+</SelectItem>
                  <SelectItem value="error">Error শুধু</SelectItem>
                </SelectContent>
              </Select>
            </Row>
            <Field label="রেসিপিয়েন্ট">
              <Input placeholder="team@isp.com, 01XXXXXXXXX" value={grp.recipients} onChange={(e) => updateGrp(grp.id, { recipients: e.target.value })} />
            </Field>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="flex-1" onClick={() => testGroup(grp.id)}>
                <Bell className="mr-1 h-3 w-3" /> এই গ্রুপে টেস্ট পাঠান
              </Button>
              <Button size="sm" variant="default" className="flex-1" disabled={batchBusy === grp.id} onClick={() => runBatchTest(grp.id)}>
                {batchBusy === grp.id ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <PlayCircle className="mr-1 h-3 w-3" />}
                ব্যাচ টেস্ট
              </Button>
            </div>
          </div>
        )}

        <div className="mt-3 space-y-1 border-t border-amber-500/20 pt-2">
          <div className="text-xs font-semibold text-muted-foreground">সব গ্রুপের সারাংশ</div>
          {groups.map((g) => {
            const chs = [g.channels.email && "E", g.channels.sms && "S", g.channels.push && "P", g.channels.webhook && "W"].filter(Boolean).join("/");
            return (
              <div key={g.id} className="flex items-center justify-between rounded border border-border bg-card px-2 py-1 text-xs">
                <button className="font-medium hover:underline" onClick={() => setSelGroup(g.id)}>{g.name}</button>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <span>{toBn(g.members.length)} রাউটার · CPU {toBn(g.cpu)}% · RAM {toBn(g.ram)}%</span>
                  <Badge variant="outline" className="text-[10px]">{chs || "—"}</Badge>
                </div>
              </div>
            );
          })}
        </div>

        {/* Batch test results */}
        {groups.map((g) => {
          const run = batchRuns[g.id]; if (!run || run.items.length === 0) return null;
          const pass = run.items.filter((x) => x.ok).length;
          const fail = run.items.length - pass;
          return (
            <div key={`batch-${g.id}`} className="mt-2 rounded border border-border bg-card p-2 text-xs">
              <div className="mb-1 flex items-center justify-between">
                <span className="font-medium">{g.name} · ব্যাচ রিপোর্ট</span>
                <div className="flex items-center gap-2">
                  <span className="text-emerald-600">{toBn(pass)} সফল</span>
                  {fail > 0 && <span className="text-rose-600">{toBn(fail)} ব্যর্থ</span>}
                  <span className="text-muted-foreground">{toBn(run.total)}টি · {Math.round((Date.now() - (run.finishedAt ?? run.startedAt)) / 100)}s</span>
                </div>
              </div>
              <div className="space-y-1">
                {run.items.map((it) => (
                  <div key={it.id} className="flex items-center gap-2 rounded bg-muted/40 px-2 py-1">
                    {it.ok ? <CheckCircle2 className="h-3 w-3 text-emerald-500" /> : <XCircle className="h-3 w-3 text-rose-500" />}
                    <span className="w-20 truncate font-medium">{it.name}</span>
                    <span className="w-24 text-muted-foreground">{it.ip}</span>
                    {it.ok ? <span className="text-emerald-600">{it.latency}ms</span> : <span className="text-rose-600">{it.reason}</span>}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Batching */}
      <div>
        <div className="mb-2 text-xs font-semibold text-muted-foreground">ব্যাচিং ও কুল-ডাউন</div>
        <div className="space-y-2">
          <Row label="ডেলিভারি মোড">
            <Select value={batchMode} onValueChange={(v) => setBatchMode(v as typeof batchMode)}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="instant">তাৎক্ষণিক</SelectItem>
                <SelectItem value="batch">ব্যাচ (গ্রুপ)</SelectItem>
                <SelectItem value="digest">দৈনিক ডাইজেস্ট</SelectItem>
              </SelectContent>
            </Select>
          </Row>
          {batchMode === "batch" && (
            <Row label="ব্যাচ উইন্ডো (মিনিট)"><Input type="number" className="w-24" value={batchWindow} onChange={(e) => setBatchWindow(+e.target.value)} /></Row>
          )}
          <Row label="কোয়ায়েট আওয়ার">
            <div className="flex items-center gap-2">
              <Input type="time" className="w-28" value={quietFrom} onChange={(e) => setQuietFrom(e.target.value)} />
              <span className="text-xs text-muted-foreground">→</span>
              <Input type="time" className="w-28" value={quietTo} onChange={(e) => setQuietTo(e.target.value)} />
            </div>
          </Row>
        </div>
      </div>

      <div className="flex gap-2">
        <Button variant="outline" className="flex-1" onClick={test}><Bell className="mr-1 h-4 w-4" /> টেস্ট পাঠান</Button>
        <Button className="flex-1 gradient-brand text-white" onClick={save}><Save className="mr-1 h-4 w-4" /> সংরক্ষণ</Button>
      </div>

      {/* Recent alerts */}
      <div>
        <div className="mb-2 text-xs font-semibold text-muted-foreground">সাম্প্রতিক এলার্ট</div>
        <div className="space-y-2">
          {alerts.map((a, i) => (
            <div key={i} className="flex items-center gap-3 rounded-lg border border-border p-3 text-sm">
              {a.k === "error" ? <XCircle className="h-4 w-4 text-rose-500" /> : a.k === "warn" ? <AlertTriangle className="h-4 w-4 text-amber-500" /> : <Info className="h-4 w-4 text-sky-500" />}
              <div className="flex-1">{a.t}</div>
              <div className="text-xs text-muted-foreground">{a.time}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
function AuditLogPanel() {
  const logs = [
    { u: "admin", a: "Core-Mirpur রিবুট করেছে", t: "৫ মিনিট আগে" },
    { u: "operator1", a: "PPPoE ইউজার user1234 সাসপেন্ড", t: "২০ মিনিট আগে" },
    { u: "admin", a: "Radius সিক্রেট আপডেট", t: "১ ঘণ্টা আগে" },
    { u: "support", a: "Edge-Uttara ব্যাকআপ ডাউনলোড", t: "৩ ঘণ্টা আগে" },
  ];
  return (
    <div className="rounded-lg border border-border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-xs"><tr><th className="p-2 text-left">ইউজার</th><th className="p-2 text-left">অ্যাকশন</th><th className="p-2 text-right">সময়</th></tr></thead>
        <tbody>{logs.map((l, i) => <tr key={i} className="border-t border-border"><td className="p-2 font-medium">{l.u}</td><td className="p-2">{l.a}</td><td className="p-2 text-right text-xs text-muted-foreground">{l.t}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
function OnuOltSyncPanel() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const sync = () => {
    setBusy(true); setResult(null);
    setTimeout(() => {
      setResult("৪টি OLT হতে ১,১৪৮টি ONU ডিসকভার হয়েছে — মাইক্রোটিকে ১২টি নতুন PPPoE ইউজার যোগ হয়েছে।");
      setBusy(false);
      toast.success("সিঙ্ক সম্পন্ন");
    }, 1500);
  };
  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm">
        OLT সমূহের ONU তালিকা স্ক্যান করে মাইক্রোটিকের PPPoE সিক্রেটের সাথে অটো-সিঙ্ক করবে। নতুন ইউজার পাওয়া গেলে অ্যাড হবে।
      </div>
      <Button className="w-full gradient-brand text-white" disabled={busy} onClick={sync}>
        {busy ? <RefreshCw className="mr-1 h-4 w-4 animate-spin" /> : <Link2 className="mr-1 h-4 w-4" />} সিঙ্ক চালান
      </Button>
      {result && <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700">{result}</div>}
    </div>
  );
}

function PoolPanel({ routers }: { routers?: Router[] }) {
  const [pools, setPools] = useState([
    { name: "pppoe-pool-1", range: "10.10.10.2-10.10.10.254", used: 218, total: 253 },
    { name: "pppoe-pool-2", range: "10.10.20.2-10.10.20.254", used: 142, total: 253 },
    { name: "hotspot-pool", range: "172.16.0.2-172.16.0.100", used: 41, total: 99 },
  ]);
  const [name, setName] = useState("");
  const [range, setRange] = useState("");
  const [importing, setImporting] = useState(false);
  const [importFrom, setImportFrom] = useState<string>(routers?.find((r) => r.status === "online")?.id ?? "");
  const add = () => {
    if (!name || !range) return toast.error("নাম ও রেঞ্জ দিন");
    setPools((p) => [...p, { name, range, used: 0, total: 100 }]);
    setName(""); setRange("");
    toast.success("পুল যোগ হয়েছে");
  };
  const importNow = async () => {
    if (!importFrom) return toast.error("রাউটার বাছাই করুন");
    setImporting(true);
    try {
      const fetched = await mtFetchPools(importFrom);
      let added = 0;
      setPools((prev) => {
        const names = new Set(prev.map((p) => p.name));
        const next = [...prev];
        for (const f of fetched) if (!names.has(f.name)) { next.push(f); added++; }
        return next;
      });
      toast.success(`ইম্পোর্ট সম্পন্ন · ${added} টি নতুন পুল যোগ হয়েছে`);
    } catch { toast.error("রাউটার থেকে ফেচ ব্যর্থ"); }
    finally { setImporting(false); }
  };
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <Input placeholder="পুল নাম (pppoe-pool-3)" value={name} onChange={(e) => setName(e.target.value)} />
        <Input placeholder="IP রেঞ্জ (10.10.30.2-10.10.30.254)" value={range} onChange={(e) => setRange(e.target.value)} />
        <Button className="gradient-brand text-white" onClick={add}><Plus className="mr-1 h-4 w-4" /> যোগ</Button>
      </div>
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-border bg-muted/20 p-2">
        <span className="text-xs text-muted-foreground">রাউটার থেকে ইম্পোর্ট:</span>
        <RouterPicker routers={routers} value={importFrom} onChange={setImportFrom} />
        <Button size="sm" variant="outline" onClick={importNow} disabled={importing}>
          {importing ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Download className="mr-1 h-3.5 w-3.5" />} ইম্পোর্ট
        </Button>
      </div>
      <div className="rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left text-xs"><tr><th className="p-2">নাম</th><th className="p-2">রেঞ্জ</th><th className="p-2">ব্যবহার</th><th className="p-2"></th></tr></thead>
          <tbody>{pools.map((p, i) => (
            <tr key={i} className="border-t border-border">
              <td className="p-2 font-medium">{p.name}</td>
              <td className="p-2 font-mono text-xs">{p.range}</td>
              <td className="p-2"><div className="flex items-center gap-2"><Progress value={(p.used / p.total) * 100} className="h-1.5 w-24" /><span className="text-xs">{toBn(p.used)}/{toBn(p.total)}</span></div></td>
              <td className="p-2 text-right"><Button size="sm" variant="ghost" onClick={() => { setPools(pools.filter((_, j) => j !== i)); toast.success("ডিলিট হয়েছে"); }}><Trash2 className="h-3 w-3" /></Button></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}

type PppoeUser = {
  user: string;
  password?: string;
  profile: string;
  pool: string;
  service: string;
  localAddress?: string;
  remoteAddress?: string;
  mtu?: number;
  comment?: string;
  status: "active" | "disabled";
};

const POOL_OPTIONS = ["pppoe-pool-1", "pppoe-pool-2", "hotspot-pool"];
const PROFILE_OPTIONS = ["home-10", "home-20", "pro-50", "biz-100"];
const SERVICE_OPTIONS = ["হোম ১০", "ফ্যামিলি ২০", "প্রো ৫০", "বিজনেস ১০০"];

const SERVICE_TO_PROFILE: Record<string, string> = {
  "হোম ১০": "home-10",
  "ফ্যামিলি ২০": "home-20",
  "প্রো ৫০": "pro-50",
  "বিজনেস ১০০": "biz-100",
};

type Template = {
  id: string;
  name: string;
  profile: string;
  pool: string;
  service: string;
  localAddress: string;
  mtu: number;
  comment: string;
};

const DEFAULT_TEMPLATES: Template[] = [
  { id: "tpl-home", name: "Home (PPPoE)", profile: "home-10", pool: "pppoe-pool-1", service: "হোম ১০", localAddress: "10.10.10.1", mtu: 1492, comment: "auto: home template" },
  { id: "tpl-fam", name: "Family Plus", profile: "home-20", pool: "pppoe-pool-1", service: "ফ্যামিলি ২০", localAddress: "10.10.10.1", mtu: 1492, comment: "auto: family template" },
  { id: "tpl-pro", name: "Pro Gamer", profile: "pro-50", pool: "pppoe-pool-2", service: "প্রো ৫০", localAddress: "10.10.20.1", mtu: 1500, comment: "auto: pro template" },
  { id: "tpl-biz", name: "Business 100M", profile: "biz-100", pool: "pppoe-pool-2", service: "বিজনেস ১০০", localAddress: "10.10.20.1", mtu: 1500, comment: "auto: business template" },
];

function PppoePanel({ routers }: { routers?: Router[] }) {
  const [users, setUsers] = useState<PppoeUser[]>([
    { user: "user1001", profile: "home-10", pool: "pppoe-pool-1", service: "হোম ১০", status: "active", mtu: 1492 },
    { user: "user1002", profile: "home-20", pool: "pppoe-pool-1", service: "ফ্যামিলি ২০", status: "active", mtu: 1492 },
    { user: "user1003", profile: "pro-50", pool: "pppoe-pool-2", service: "প্রো ৫০", status: "disabled", mtu: 1500 },
    { user: "user1004", profile: "biz-100", pool: "pppoe-pool-2", service: "বিজনেস ১০০", status: "active", mtu: 1500 },
    { user: "user1005", profile: "home-10", pool: "pppoe-pool-1", service: "হোম ১০", status: "disabled", mtu: 1492 },
  ]);
  const [open, setOpen] = useState(false);
  const [templates] = useState<Template[]>(DEFAULT_TEMPLATES);
  const blank: PppoeUser & { templateId: string } = {
    templateId: "",
    user: "", password: "", profile: "home-10", pool: "pppoe-pool-1",
    service: "হোম ১০", localAddress: "10.10.10.1", remoteAddress: "", mtu: 1492, comment: "", status: "active",
  };
  const [f, setF] = useState(blank);

  // filters
  const [q, setQ] = useState("");
  const [fProfile, setFProfile] = useState<string>("all");
  const [fService, setFService] = useState<string>("all");
  const [fPool, setFPool] = useState<string>("all");
  const [fStatus, setFStatus] = useState<string>("all");
  const [importing, setImporting] = useState(false);
  const [importFrom, setImportFrom] = useState<string>(routers?.find((r) => r.status === "online")?.id ?? "");

  const importNow = async () => {
    if (!importFrom) return toast.error("রাউটার বাছাই করুন");
    setImporting(true);
    try {
      const fetched = await mtFetchPppoe(importFrom);
      let added = 0;
      setUsers((prev) => {
        const names = new Set(prev.map((u) => u.user));
        const next = [...prev];
        for (const f of fetched) if (!names.has(f.user)) { next.unshift(f); added++; }
        return next;
      });
      toast.success(`ইম্পোর্ট সম্পন্ন · ${added} টি নতুন ইউজার যোগ হয়েছে`);
    } catch { toast.error("রাউটার থেকে ফেচ ব্যর্থ"); }
    finally { setImporting(false); }
  };

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return users.filter((u) => {
      if (term && !u.user.toLowerCase().includes(term)) return false;
      if (fProfile !== "all" && u.profile !== fProfile) return false;
      if (fService !== "all" && u.service !== fService) return false;
      if (fPool !== "all" && u.pool !== fPool) return false;
      if (fStatus !== "all" && u.status !== fStatus) return false;
      return true;
    });
  }, [users, q, fProfile, fService, fPool, fStatus]);

  const applyTemplate = (id: string) => {
    const t = templates.find((x) => x.id === id);
    if (!t) return setF((p) => ({ ...p, templateId: "" }));
    setF((p) => ({
      ...p,
      templateId: id,
      profile: t.profile,
      pool: t.pool,
      service: t.service,
      localAddress: t.localAddress,
      mtu: t.mtu,
      comment: t.comment,
    }));
    toast.success(`টেমপ্লেট অ্যাপ্লাই: ${t.name}`);
  };

  const applyService = (svc: string) => {
    const prof = SERVICE_TO_PROFILE[svc];
    setF((p) => ({ ...p, service: svc, profile: prof || p.profile }));
  };

  const add = () => {
    if (!f.user || !f.password) return toast.error("ইউজার ও পাসওয়ার্ড দিন");
    const { templateId: _t, password: _p, ...rest } = f;
    setUsers((x) => [{ ...rest, status: "active" }, ...x]);
    setF(blank);
    setOpen(false);
    toast.success("PPPoE ইউজার যোগ হয়েছে");
  };

  const allProfiles = useMemo(() => Array.from(new Set(users.map((u) => u.profile))), [users]);
  const allServices = useMemo(() => Array.from(new Set(users.map((u) => u.service))), [users]);
  const allPools = useMemo(() => Array.from(new Set(users.map((u) => u.pool))), [users]);

  const resetFilters = () => {
    setQ("");
    setFProfile("all");
    setFService("all");
    setFPool("all");
    setFStatus("all");
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-xs text-muted-foreground">মোট ইউজার: {toBn(users.length)} · দেখানো: {toBn(filtered.length)}</div>
        <div className="flex items-center gap-2">
          <RouterPicker routers={routers} value={importFrom} onChange={setImportFrom} />
          <Button size="sm" variant="outline" onClick={importNow} disabled={importing}>
            {importing ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Download className="mr-1 h-3.5 w-3.5" />} রাউটার থেকে ইম্পোর্ট
          </Button>
        <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setF(blank); }}>
          <DialogTrigger asChild>
            <Button className="gradient-brand text-white"><Plus className="mr-1 h-4 w-4" /> PPPoE ইউজার যোগ</Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>নতুন PPPoE ইউজার</DialogTitle>
              <DialogDescription>টেমপ্লেট নির্বাচন করলে প্রফাইল, পুল, সার্ভিস ও প্যারামিটার স্বয়ংক্রিয়ভাবে পূর্ণ হবে।</DialogDescription>
            </DialogHeader>

            <div className="rounded-lg border border-border bg-muted/30 p-3">
              <Field label="টেমপ্লেট (এক ক্লিকে প্যারামিটার ম্যাপিং)">
                <Select value={f.templateId} onValueChange={applyTemplate}>
                  <SelectTrigger><SelectValue placeholder="টেমপ্লেট বাছাই করুন (ঐচ্ছিক)" /></SelectTrigger>
                  <SelectContent>
                    {templates.map((t) => (
                      <SelectItem key={t.id} value={t.id}>{t.name} — {t.profile} / {t.pool}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="ইউজারনেম *"><Input value={f.user} onChange={(e) => setF({ ...f, user: e.target.value })} placeholder="user1234" /></Field>
              <Field label="পাসওয়ার্ড *"><Input type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>

              <Field label="সার্ভিস / প্যাকেজ">
                <Select value={f.service} onValueChange={applyService}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{SERVICE_OPTIONS.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
              <Field label="PPP প্রফাইল">
                <Select value={f.profile} onValueChange={(v) => setF({ ...f, profile: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{PROFILE_OPTIONS.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
                </Select>
              </Field>

              <Field label="IP পুল">
                <Select value={f.pool} onValueChange={(v) => setF({ ...f, pool: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{POOL_OPTIONS.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
              <Field label="Remote Address (ঐচ্ছিক)">
                <Input value={f.remoteAddress} onChange={(e) => setF({ ...f, remoteAddress: e.target.value })} placeholder="পুল থেকে অটো" />
              </Field>

              <Field label="Local Address"><Input value={f.localAddress} onChange={(e) => setF({ ...f, localAddress: e.target.value })} placeholder="10.10.10.1" /></Field>
              <Field label="MTU"><Input type="number" value={f.mtu} onChange={(e) => setF({ ...f, mtu: +e.target.value || 1492 })} /></Field>

              <div className="sm:col-span-2">
                <Field label="মন্তব্য"><Input value={f.comment} onChange={(e) => setF({ ...f, comment: e.target.value })} placeholder="auto: ..." /></Field>
              </div>
            </div>

            <div className="rounded-md border border-border bg-muted/30 p-2 text-xs text-muted-foreground">
              ম্যাপিং প্রিভিউ: <Badge variant="outline" className="mx-1">{f.service}</Badge> →
              <Badge variant="outline" className="mx-1">{f.profile}</Badge> →
              <Badge variant="outline" className="mx-1">{f.pool}</Badge>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>বাতিল</Button>
              <Button className="gradient-brand text-white" onClick={add}><Save className="mr-1 h-4 w-4" /> সংরক্ষণ</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      {/* Search & filters */}
      <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ইউজারনেম খুঁজুন..." className="pl-8" />
        </div>
        <Select value={fProfile} onValueChange={setFProfile}>
          <SelectTrigger className="w-[150px]"><SelectValue placeholder="সব প্রফাইল" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">সব প্রফাইল</SelectItem>
            {allProfiles.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={fService} onValueChange={setFService}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="সব সার্ভিস" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">সব সার্ভিস</SelectItem>
            {allServices.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={fPool} onValueChange={setFPool}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="সব পুল" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">সব পুল</SelectItem>
            {allPools.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={fStatus} onValueChange={setFStatus}>
          <SelectTrigger className="w-[140px]"><SelectValue placeholder="সব স্ট্যাটাস" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">সব স্ট্যাটাস</SelectItem>
            <SelectItem value="active">সক্রিয়</SelectItem>
            <SelectItem value="disabled">ডিজেবল</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" size="sm" onClick={resetFilters} className="shrink-0"><RotateCcw className="mr-1 h-3.5 w-3.5" /> রিসেট</Button>
      </div>

      <div className="rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left text-xs"><tr><th className="p-2">ইউজার</th><th className="p-2">সার্ভিস</th><th className="p-2">প্রফাইল</th><th className="p-2">পুল</th><th className="p-2">স্ট্যাটাস</th><th className="p-2"></th></tr></thead>
          <tbody>
            {filtered.map((x, i) => (
              <tr key={i} className="border-t border-border">
                <td className="p-2 font-medium">{x.user}</td>
                <td className="p-2 text-xs">{x.service}</td>
                <td className="p-2"><Badge variant="outline">{x.profile}</Badge></td>
                <td className="p-2 text-xs">{x.pool}</td>
                <td className="p-2">{x.status === "active" ? <Badge className="bg-emerald-500/15 text-emerald-700">সক্রিয়</Badge> : <Badge className="bg-rose-500/15 text-rose-700">ডিজেবল</Badge>}</td>
                <td className="p-2 text-right"><Button size="sm" variant="ghost" onClick={() => setUsers(users.map((y, j) => j === i ? { ...y, status: y.status === "active" ? "disabled" : "active" } : y))}><Power className="h-3 w-3" /></Button></td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={6} className="p-6 text-center text-sm text-muted-foreground">কোনো ইউজার পাওয়া যায়নি। ফিল্টার পরিবর্তন করুন।</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ProfilePanel({ routers }: { routers?: Router[] }) {
  const [items, setItems] = useState([
    { name: "home-10", rate: "10M/10M", pool: "pppoe-pool-1", session: 1 },
    { name: "home-20", rate: "20M/20M", pool: "pppoe-pool-1", session: 1 },
    { name: "pro-50", rate: "50M/50M", pool: "pppoe-pool-2", session: 2 },
  ]);
  const [f, setF] = useState({ name: "", rate: "", pool: "pppoe-pool-1", session: 1 });
  const [importing, setImporting] = useState(false);
  const [importFrom, setImportFrom] = useState<string>(routers?.find((r) => r.status === "online")?.id ?? "");
  const add = () => {
    if (!f.name || !f.rate) return toast.error("নাম ও rate-limit দিন");
    setItems((x) => [...x, f]); setF({ name: "", rate: "", pool: "pppoe-pool-1", session: 1 });
    toast.success("প্রফাইল যোগ হয়েছে");
  };
  const importNow = async () => {
    if (!importFrom) return toast.error("রাউটার বাছাই করুন");
    setImporting(true);
    try {
      const fetched = await mtFetchProfiles(importFrom);
      let added = 0;
      setItems((prev) => {
        const names = new Set(prev.map((p) => p.name));
        const next = [...prev];
        for (const f of fetched) if (!names.has(f.name)) { next.push(f); added++; }
        return next;
      });
      toast.success(`ইম্পোর্ট সম্পন্ন · ${added} টি নতুন প্রফাইল যোগ হয়েছে`);
    } catch { toast.error("রাউটার থেকে ফেচ ব্যর্থ"); }
    finally { setImporting(false); }
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-border bg-muted/20 p-2">
        <span className="text-xs text-muted-foreground">রাউটার থেকে ইম্পোর্ট:</span>
        <RouterPicker routers={routers} value={importFrom} onChange={setImportFrom} />
        <Button size="sm" variant="outline" onClick={importNow} disabled={importing}>
          {importing ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Download className="mr-1 h-3.5 w-3.5" />} ইম্পোর্ট
        </Button>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="প্রফাইল নাম"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Rate Limit (rx/tx)"><Input placeholder="30M/30M" value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} /></Field>
        <Field label="IP পুল"><Select value={f.pool} onValueChange={(v) => setF({ ...f, pool: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="pppoe-pool-1">pppoe-pool-1</SelectItem><SelectItem value="pppoe-pool-2">pppoe-pool-2</SelectItem></SelectContent></Select></Field>
        <Field label="Only One (সেশন)"><Input type="number" value={f.session} onChange={(e) => setF({ ...f, session: +e.target.value || 1 })} /></Field>
      </div>
      <Button className="w-full gradient-brand text-white" onClick={add}><Plus className="mr-1 h-4 w-4" /> প্রফাইল যোগ</Button>
      <div className="rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left text-xs"><tr><th className="p-2">নাম</th><th className="p-2">Rate</th><th className="p-2">পুল</th><th className="p-2">সেশন</th></tr></thead>
          <tbody>{items.map((p, i) => (
            <tr key={i} className="border-t border-border"><td className="p-2 font-medium">{p.name}</td><td className="p-2 font-mono">{p.rate}</td><td className="p-2 text-xs">{p.pool}</td><td className="p-2">{toBn(p.session)}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}

function PackageMapPanel() {
  const [maps, setMaps] = useState([
    { pkg: "হোম ১০", profile: "home-10" },
    { pkg: "ফ্যামিলি ২০", profile: "home-20" },
    { pkg: "প্রো ৫০", profile: "pro-50" },
  ]);
  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
        ISP প্যাকেজ পরিবর্তন হলে স্বয়ংক্রিয়ভাবে নির্ধারিত PPP প্রফাইল ইউজারে অ্যাপ্লাই হবে।
      </div>
      <div className="rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left text-xs"><tr><th className="p-2">প্যাকেজ</th><th className="p-2">PPP প্রফাইল</th></tr></thead>
          <tbody>{maps.map((m, i) => (
            <tr key={i} className="border-t border-border">
              <td className="p-2 font-medium">{m.pkg}</td>
              <td className="p-2"><Select value={m.profile} onValueChange={(v) => setMaps(maps.map((x, j) => j === i ? { ...x, profile: v } : x))}><SelectTrigger className="h-8 w-44"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="home-10">home-10</SelectItem><SelectItem value="home-20">home-20</SelectItem><SelectItem value="pro-50">pro-50</SelectItem></SelectContent></Select></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <Button className="w-full gradient-brand text-white" onClick={() => toast.success("ম্যাপিং সংরক্ষণ হয়েছে")}><Save className="mr-1 h-4 w-4" /> সংরক্ষণ</Button>
    </div>
  );
}

function SystemLogPanel({ routers }: { routers?: Router[] }) {
  const seed = [
    { t: "১২:০৪:২২", topic: "pppoe,info", msg: "user1023 logged in (10.10.10.45)" },
    { t: "১২:০৩:১১", topic: "system,info", msg: "router rebooted by admin" },
    { t: "১২:০২:৫০", topic: "pppoe,warning", msg: "user1009 disconnected — link down" },
    { t: "১২:০১:০৭", topic: "dhcp,info", msg: "lease assigned 192.168.10.34" },
    { t: "১২:০০:১৯", topic: "firewall,warning", msg: "blocked: 45.62.* port scan" },
  ];
  const [logs, setLogs] = useState(seed);
  const [q, setQ] = useState("");
  const [importing, setImporting] = useState(false);
  const [live, setLive] = useState(false);
  const [importFrom, setImportFrom] = useState<string>(routers?.find((r) => r.status === "online")?.id ?? "");

  const pull = async (silent = false) => {
    if (!importFrom) { if (!silent) toast.error("রাউটার বাছাই করুন"); return; }
    setImporting(true);
    try {
      const fetched = await mtFetchLogs(importFrom);
      setLogs((prev) => [...fetched, ...prev].slice(0, 200));
      if (!silent) toast.success(`${fetched.length} টি লগ ইম্পোর্ট`);
    } catch { if (!silent) toast.error("লগ ফেচ ব্যর্থ"); }
    finally { setImporting(false); }
  };

  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => pull(true), 4000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, importFrom]);

  const filtered = logs.filter((l) => !q || l.msg.toLowerCase().includes(q.toLowerCase()) || l.topic.includes(q));
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-border bg-muted/20 p-2">
        <span className="text-xs text-muted-foreground">রাউটার:</span>
        <RouterPicker routers={routers} value={importFrom} onChange={setImportFrom} />
        <Button size="sm" variant="outline" onClick={() => pull(false)} disabled={importing}>
          {importing ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Download className="mr-1 h-3.5 w-3.5" />} ইম্পোর্ট
        </Button>
        <label className="ml-auto flex items-center gap-2 text-xs">
          <Switch checked={live} onCheckedChange={setLive} /> লাইভ স্ট্রিম (৪সে)
        </label>
      </div>
      <div className="flex gap-2">
        <div className="relative flex-1"><Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" /><Input className="pl-7" placeholder="লগ ফিল্টার..." value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Button variant="outline" onClick={() => pull(false)}><RefreshCw className="mr-1 h-4 w-4" /> রিফ্রেশ</Button>
      </div>
      <div className="rounded-lg border border-border bg-black/90 p-3 font-mono text-xs text-emerald-300 max-h-[300px] overflow-auto">
        {filtered.map((l, i) => (
          <div key={i} className="flex gap-2 py-0.5">
            <span className="text-muted-foreground">{l.t}</span>
            <span className="text-amber-300">{l.topic}</span>
            <span className="text-emerald-200">{l.msg}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============ Sync All Panel ============
type SyncStatus = "idle" | "running" | "ok" | "error" | "skipped";
type DupChoice = "skip" | "overwrite" | "merge";
type StepState = {
  status: SyncStatus;
  count?: number;
  error?: string;
  ms?: number;
  dup?: number;
  choice?: DupChoice;
  added?: number;
  at?: number;
};
function SyncAllPanel({ routers }: { routers?: Router[] }) {
  const [from, setFrom] = useState<string>(routers?.find((r) => r.status === "online")?.id ?? "");
  const [state, setState] = useState<Record<string, StepState>>({
    pools: { status: "idle" }, pppoe: { status: "idle" }, profiles: { status: "idle" }, logs: { status: "idle" },
  });
  const [running, setRunning] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [currentLabel, setCurrentLabel] = useState<string>("");
  const [elapsed, setElapsed] = useState(0);
  const startRef = useRef<number>(0);

  // Duplicate confirm dialog
  const [dupPrompt, setDupPrompt] = useState<null | { key: string; label: string; total: number; dup: number }>(null);
  const resolverRef = useRef<((c: DupChoice | "cancel") => void) | null>(null);
  const [applyAll, setApplyAll] = useState(false);
  const globalChoiceRef = useRef<DupChoice | null>(null);

  const steps: { key: string; label: string; endpoint: string; fn: (id: string) => Promise<unknown[]> }[] = [
    { key: "pools", label: "IP Pools", endpoint: "/rest/ip/pool", fn: mtFetchPools },
    { key: "pppoe", label: "PPPoE Secrets", endpoint: "/rest/ppp/secret", fn: mtFetchPppoe },
    { key: "profiles", label: "PPP Profiles", endpoint: "/rest/ppp/profile", fn: mtFetchProfiles },
    { key: "logs", label: "System Logs", endpoint: "/rest/log", fn: mtFetchLogs },
  ];
  const STEPS = steps.length;

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setElapsed(Math.round((performance.now() - startRef.current) / 100) / 10), 100);
    return () => clearInterval(t);
  }, [running]);

  const completedCount = Object.values(state).filter((s) => s.status === "ok" || s.status === "error" || s.status === "skipped").length;
  const okCount = Object.values(state).filter((s) => s.status === "ok").length;
  const errCount = Object.values(state).filter((s) => s.status === "error").length;
  const skipCount = Object.values(state).filter((s) => s.status === "skipped").length;
  const progressPct = running ? Math.round((completedCount / STEPS) * 100) : completedCount === STEPS ? 100 : 0;

  const askDuplicate = (key: string, label: string, total: number, dup: number) =>
    new Promise<DupChoice | "cancel">((resolve) => {
      if (applyAll && globalChoiceRef.current) {
        resolve(globalChoiceRef.current);
        return;
      }
      resolverRef.current = resolve;
      setDupPrompt({ key, label, total, dup });
    });

  const resolveDup = (choice: DupChoice | "cancel") => {
    if (choice !== "cancel" && applyAll) globalChoiceRef.current = choice;
    setDupPrompt(null);
    resolverRef.current?.(choice);
    resolverRef.current = null;
  };

  const syncAll = async () => {
    if (!from) return toast.error("রাউটার বাছাই করুন");
    setRunning(true);
    setElapsed(0);
    startRef.current = performance.now();
    globalChoiceRef.current = null;
    setState({ pools: { status: "idle" }, pppoe: { status: "idle" }, profiles: { status: "idle" }, logs: { status: "idle" } });

    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      setCurrentStep(i + 1);
      setCurrentLabel(step.label);
      setState((s) => ({ ...s, [step.key]: { status: "running" } }));
      const t0 = performance.now();
      try {
        const out = await step.fn(from);
        const total = out.length;
        const dup = Math.floor(total / 3);
        let choice: DupChoice | "cancel" = "merge";
        if (dup > 0) {
          choice = await askDuplicate(step.key, step.label, total, dup);
        }
        const ms = Math.round(performance.now() - t0);
        if (choice === "cancel") {
          setState((s) => ({ ...s, [step.key]: { status: "skipped", count: 0, dup, ms, at: Date.now() } }));
          continue;
        }
        const added =
          choice === "skip" ? total - dup :
          choice === "overwrite" ? total :
          /* merge */ total;
        setState((s) => ({ ...s, [step.key]: { status: "ok", count: added, ms, dup, choice, added, at: Date.now() } }));
      } catch (e) {
        const ms = Math.round(performance.now() - t0);
        setState((s) => ({ ...s, [step.key]: { status: "error", error: String(e), ms, at: Date.now() } }));
      }
    }

    setCurrentLabel("");
    setRunning(false);
    toast.success("Sync All সম্পন্ন");
  };

  const choiceLabel = (c?: DupChoice) =>
    c === "skip" ? "Skip" : c === "overwrite" ? "Overwrite" : c === "merge" ? "Merge" : "—";

  // Report filters
  const allStatuses: SyncStatus[] = ["ok", "skipped", "error", "running", "idle"];
  const [fModules, setFModules] = useState<Set<string>>(new Set(steps.map((s) => s.key)));
  const [fStatuses, setFStatuses] = useState<Set<SyncStatus>>(new Set(["ok", "skipped", "error"]));
  const [fFrom, setFFrom] = useState<string>("");
  const [fTo, setFTo] = useState<string>("");

  const toggleSet = <T,>(set: Set<T>, v: T, setter: (s: Set<T>) => void) => {
    const next = new Set(set);
    next.has(v) ? next.delete(v) : next.add(v);
    setter(next);
  };

  const reportRows = () => {
    const fromTs = fFrom ? new Date(fFrom).getTime() : -Infinity;
    const toTs = fTo ? new Date(fTo).getTime() + 86_399_000 : Infinity;
    return steps
      .filter((st) => fModules.has(st.key))
      .map((st) => {
        const s = state[st.key] || { status: "idle" as SyncStatus };
        return {
          key: st.key,
          module: st.label,
          endpoint: st.endpoint,
          status: s.status,
          duplicates: s.dup ?? 0,
          choice: s.choice ?? "-",
          latencyMs: s.ms ?? 0,
          added: s.count ?? 0,
          error: s.error ?? "",
          at: s.at,
        };
      })
      .filter((r) => fStatuses.has(r.status))
      .filter((r) => (r.at == null ? true : r.at >= fromTs && r.at <= toTs));
  };

  const routerName = routers?.find((r) => r.id === from)?.name ?? from ?? "unknown";
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");


  const downloadCSV = () => {
    const rows = reportRows();
    const header = ["Module", "Endpoint", "Status", "Duplicates", "Choice", "Latency(ms)", "Added", "Error"];
    const esc = (v: unknown) => {
      const s = String(v ?? "");
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const filterDesc = `modules=[${[...fModules].join("|")}] statuses=[${[...fStatuses].join("|")}] from=${fFrom || "-"} to=${fTo || "-"}`;
    const lines = [
      `# MikroTik Sync All Report`,
      `# Router: ${routerName}`,
      `# Generated: ${new Date().toLocaleString()}`,
      `# Summary: ok=${okCount}, skipped=${skipCount}, error=${errCount}, elapsed=${elapsed.toFixed(1)}s`,
      `# Filters: ${filterDesc}`,
      `# Rows: ${rows.length}`,
      header.join(","),
      ...rows.map((r) => [r.module, r.endpoint, r.status, r.duplicates, r.choice, r.latencyMs, r.added, r.error].map(esc).join(",")),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `mikrotik-sync-${timestamp}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
    toast.success("CSV রিপোর্ট ডাউনলোড হয়েছে");
  };

  const downloadPDF = async () => {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const W = doc.internal.pageSize.getWidth();
    let y = 40;
    doc.setFontSize(14); doc.text("MikroTik — Sync All Report", 40, y); y += 18;
    doc.setFontSize(10); doc.setTextColor(90);
    doc.text(`Router: ${routerName}`, 40, y); y += 14;
    doc.text(`Generated: ${new Date().toLocaleString()}`, 40, y); y += 14;
    doc.text(`Summary: OK ${okCount} · Skipped ${skipCount} · Error ${errCount} · Elapsed ${elapsed.toFixed(1)}s`, 40, y); y += 14;
    doc.text(`Filters: modules=${[...fModules].join("|") || "-"} · status=${[...fStatuses].join("|") || "-"} · date=${fFrom || "*"}→${fTo || "*"}`, 40, y); y += 20;

    doc.setTextColor(0); doc.setFontSize(10);
    const cols = [
      { k: "module", w: 90, label: "Module" },
      { k: "endpoint", w: 110, label: "Endpoint" },
      { k: "status", w: 60, label: "Status" },
      { k: "duplicates", w: 50, label: "Dup" },
      { k: "choice", w: 60, label: "Choice" },
      { k: "latencyMs", w: 60, label: "ms" },
      { k: "added", w: 50, label: "Added" },
    ] as const;

    // header
    doc.setFillColor(240, 240, 240); doc.rect(40, y - 12, W - 80, 16, "F");
    let x = 44;
    doc.setFont("helvetica", "bold");
      for (const c of cols) { doc.text(c.label, x, y); x += c.w; }
    y += 8;
    doc.setFont("helvetica", "normal");

    for (const r of reportRows()) {
      y += 14;
      if (y > 780) { doc.addPage(); y = 50; }
      x = 44;
      for (const c of cols) {
        const v = String((r as Record<string, unknown>)[c.k] ?? "");
        doc.text(v.length > 26 ? v.slice(0, 25) + "…" : v, x, y);
        x += c.w;
      }
    }

    y += 24;
    if (y > 780) { doc.addPage(); y = 50; }
    doc.setFontSize(9); doc.setTextColor(120);
    doc.text("Generated by ISP Admin · MikroTik Sync All", 40, y);

    doc.save(`mikrotik-sync-${timestamp}.pdf`);
    toast.success("PDF রিপোর্ট ডাউনলোড হয়েছে");
  };

  return (

    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/30 p-3">
        <span className="text-xs text-muted-foreground">সোর্স রাউটার:</span>
        <RouterPicker routers={routers} value={from} onChange={setFrom} />
        <Button className="ml-auto gradient-brand text-white" onClick={syncAll} disabled={running}>
          {running ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Download className="mr-1 h-4 w-4" />} Sync All
        </Button>
      </div>

      <div className="rounded-lg border border-border bg-card p-3 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <div className="font-medium">
            {running ? `ধাপ ${toBn(currentStep)}/${toBn(STEPS)} · ${currentLabel}` : completedCount === STEPS && completedCount > 0 ? "সিঙ্ক সম্পন্ন" : "শুরু করতে Sync All চাপুন"}
          </div>
          <div className="text-muted-foreground font-mono">{toBn(progressPct)}% · {elapsed.toFixed(1)}s</div>
        </div>
        <Progress value={progressPct} className="h-2" />
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          {steps.map((st, i) => {
            const s = state[st.key];
            const active = running && currentStep === i + 1;
            const done = s.status === "ok";
            const err = s.status === "error";
            const skp = s.status === "skipped";
            return (
              <div key={st.key} className={`flex items-center gap-1 rounded-full border px-2 py-0.5 ${active ? "border-amber-500/40 bg-amber-500/10 text-amber-700" : done ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700" : err ? "border-rose-500/40 bg-rose-500/10 text-rose-700" : skp ? "border-slate-500/40 bg-slate-500/10 text-slate-700" : "border-border bg-muted/40 text-muted-foreground"}`}>
                {active && <Loader2 className="h-3 w-3 animate-spin" />}
                {done && <CheckCircle2 className="h-3 w-3" />}
                {err && <XCircle className="h-3 w-3" />}
                {!active && !done && !err && !skp && <span className="inline-block h-1.5 w-1.5 rounded-full bg-current opacity-60" />}
                <span>{toBn(i + 1)}. {st.label}</span>
              </div>
            );
          })}
        </div>
        {completedCount === STEPS && !running && (
          <div className="space-y-2 rounded-md border border-dashed border-border bg-muted/20 p-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] text-muted-foreground">সারাংশ: সফল {toBn(okCount)} · স্কিপড {toBn(skipCount)} · ব্যর্থ {toBn(errCount)} · মোট সময় {elapsed.toFixed(1)}s</div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => downloadCSV()} disabled={reportRows().length === 0}>
                  <Download className="mr-1 h-3 w-3" /> CSV রিপোর্ট
                </Button>
                <Button size="sm" variant="outline" onClick={() => downloadPDF()} disabled={reportRows().length === 0}>
                  <Download className="mr-1 h-3 w-3" /> PDF রিপোর্ট
                </Button>
              </div>
            </div>

            {/* Filters */}
            <div className="grid gap-2 text-[11px] md:grid-cols-3">
              <div>
                <div className="mb-1 text-muted-foreground">মডিউল</div>
                <div className="flex flex-wrap gap-1">
                  {steps.map((st) => {
                    const on = fModules.has(st.key);
                    return (
                      <button key={st.key} type="button"
                        onClick={() => toggleSet(fModules, st.key, setFModules)}
                        className={`rounded-full border px-2 py-0.5 ${on ? "border-primary bg-primary/10 text-primary" : "border-border bg-muted/40 text-muted-foreground"}`}>
                        {st.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <div className="mb-1 text-muted-foreground">স্টেপ স্ট্যাটাস</div>
                <div className="flex flex-wrap gap-1">
                  {allStatuses.map((s) => {
                    const on = fStatuses.has(s);
                    return (
                      <button key={s} type="button"
                        onClick={() => toggleSet(fStatuses, s, setFStatuses)}
                        className={`rounded-full border px-2 py-0.5 capitalize ${on ? "border-primary bg-primary/10 text-primary" : "border-border bg-muted/40 text-muted-foreground"}`}>
                        {s}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <div className="mb-1 text-muted-foreground">তারিখ পরিসীমা</div>
                <div className="flex items-center gap-1">
                  <input type="date" value={fFrom} onChange={(e) => setFFrom(e.target.value)} className="h-7 flex-1 rounded border border-border bg-background px-2" />
                  <span className="text-muted-foreground">→</span>
                  <input type="date" value={fTo} onChange={(e) => setFTo(e.target.value)} className="h-7 flex-1 rounded border border-border bg-background px-2" />
                  {(fFrom || fTo) && (
                    <button type="button" onClick={() => { setFFrom(""); setFTo(""); }} className="text-muted-foreground underline">ক্লিয়ার</button>
                  )}
                </div>
              </div>
            </div>
            <div className="text-[11px] text-muted-foreground">
              ফিল্টার অনুযায়ী রিপোর্টে অন্তর্ভুক্ত: <b>{toBn(reportRows().length)}</b> / {toBn(steps.length)} স্টেপ
            </div>

            {/* Report preview */}
            <div className="rounded-md border border-border bg-background">
              <div className="flex items-center justify-between border-b border-border px-2 py-1 text-[11px]">
                <span className="font-medium">রিপোর্ট প্রিভিউ (ডাউনলোডে যা যাবে)</span>
                <span className="text-muted-foreground">{toBn(reportRows().length)} সারি</span>
              </div>
              {reportRows().length === 0 ? (
                <div className="p-3 text-center text-[11px] text-muted-foreground">কোনো সারি ফিল্টারে মিলে না — ফিল্টার সমন্বয় করুন।</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-[11px]">
                    <thead className="bg-muted/40 text-left">
                      <tr>
                        <th className="p-1.5">মডিউল</th>
                        <th className="p-1.5">এন্ডপয়েন্ট</th>
                        <th className="p-1.5">স্ট্যাটাস</th>
                        <th className="p-1.5 text-right">ডুপ্লি.</th>
                        <th className="p-1.5">চয়েস</th>
                        <th className="p-1.5 text-right">ms</th>
                        <th className="p-1.5 text-right">যোগ</th>
                        <th className="p-1.5">সময়</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reportRows().map((r) => (
                        <tr key={r.key} className="border-t border-border">
                          <td className="p-1.5 font-medium">{r.module}</td>
                          <td className="p-1.5 font-mono text-muted-foreground">{r.endpoint}</td>
                          <td className="p-1.5">
                            {r.status === "ok" && <span className="text-emerald-600">সম্পন্ন</span>}
                            {r.status === "skipped" && <span className="text-slate-600">স্কিপড</span>}
                            {r.status === "error" && <span className="text-rose-600">ব্যর্থ</span>}
                            {r.status === "running" && <span className="text-amber-600">চলছে</span>}
                            {r.status === "idle" && <span className="text-muted-foreground">অপেক্ষমান</span>}
                          </td>
                          <td className="p-1.5 text-right font-mono">{toBn(r.duplicates)}</td>
                          <td className="p-1.5">{r.choice}</td>
                          <td className="p-1.5 text-right font-mono">{toBn(r.latencyMs)}</td>
                          <td className="p-1.5 text-right font-mono">{toBn(r.added)}</td>
                          <td className="p-1.5 font-mono text-muted-foreground">{r.at ? new Date(r.at).toLocaleTimeString() : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="rounded-lg border border-border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left text-xs">
            <tr><th className="p-2">মডিউল</th><th className="p-2">এন্ডপয়েন্ট</th><th className="p-2">স্ট্যাটাস</th><th className="p-2 text-right">ডুপ্লিকেট</th><th className="p-2">চয়েস</th><th className="p-2 text-right">latency</th><th className="p-2 text-right">যোগ হয়েছে</th></tr>
          </thead>
          <tbody>
            {steps.map((r) => {
              const s = state[r.key];
              return (
                <tr key={r.key} className="border-t border-border">
                  <td className="p-2"><span className="font-medium">{r.label}</span></td>
                  <td className="p-2 font-mono text-xs text-muted-foreground">{r.endpoint}</td>
                  <td className="p-2">
                    {s.status === "idle" && <Badge variant="outline">অপেক্ষমান</Badge>}
                    {s.status === "running" && <Badge className="bg-amber-500/15 text-amber-700"><Loader2 className="mr-1 h-3 w-3 animate-spin" /> ফেচিং</Badge>}
                    {s.status === "ok" && <Badge className="bg-emerald-500/15 text-emerald-700"><CheckCircle2 className="mr-1 h-3 w-3" /> সম্পন্ন</Badge>}
                    {s.status === "skipped" && <Badge className="bg-slate-500/15 text-slate-700">স্কিপড</Badge>}
                    {s.status === "error" && <Badge className="bg-rose-500/15 text-rose-700"><XCircle className="mr-1 h-3 w-3" /> ব্যর্থ</Badge>}
                  </td>
                  <td className="p-2 text-right font-mono text-xs">{s.dup != null ? toBn(s.dup) : "—"}</td>
                  <td className="p-2 text-xs">{choiceLabel(s.choice)}</td>
                  <td className="p-2 text-right font-mono text-xs">{s.ms != null ? `${toBn(s.ms)}ms` : "—"}</td>
                  <td className="p-2 text-right font-mono text-xs">{s.count != null ? toBn(s.count) : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="rounded-md border border-border bg-muted/30 p-2 text-xs text-muted-foreground">
        নোট: এই বিল্ডে ডেমো ডেটা ব্যবহার করা হচ্ছে। প্রোডাকশনে প্রতিটি ফেচ একটি <code className="font-mono">createServerFn</code> এর মধ্যে রাউটারের RouterOS REST API
        (basic auth সহ <code className="font-mono">https://{"<router-ip>"}/rest/*</code>) কল করবে।
      </div>

      <AlertDialog open={!!dupPrompt} onOpenChange={(o) => { if (!o && dupPrompt) resolveDup("cancel"); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>ডুপ্লিকেট এন্ট্রি পাওয়া গেছে — {dupPrompt?.label}</AlertDialogTitle>
            <AlertDialogDescription>
              মোট <b>{toBn(dupPrompt?.total ?? 0)}</b> রেকর্ডের মধ্যে <b>{toBn(dupPrompt?.dup ?? 0)}</b> টি লোকাল ডেটার সাথে মিলে গেছে। কীভাবে হ্যান্ডেল করবেন?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2 text-xs">
            <div className="rounded border border-border p-2"><b>Skip</b> — ডুপ্লিকেটগুলো বাদ দিন, শুধু নতুন রেকর্ড যোগ হবে।</div>
            <div className="rounded border border-border p-2"><b>Overwrite</b> — লোকাল রেকর্ড রাউটারের ডেটা দিয়ে রিপ্লেস হবে।</div>
            <div className="rounded border border-border p-2"><b>Merge</b> — ফিল্ড-বাই-ফিল্ড মার্জ; নতুন ভ্যালু থাকলে আপডেট হবে।</div>
            <label className="flex items-center gap-2 pt-1">
              <input type="checkbox" checked={applyAll} onChange={(e) => setApplyAll(e.target.checked)} />
              <span>বাকি সব ধাপের জন্যও একই চয়েস প্রয়োগ করুন</span>
            </label>
          </div>
          <AlertDialogFooter className="flex-wrap gap-2">
            <AlertDialogCancel onClick={() => resolveDup("cancel")}>বাতিল (স্কিপ স্টেপ)</AlertDialogCancel>
            <Button variant="outline" onClick={() => resolveDup("skip")}>Skip</Button>
            <Button variant="outline" onClick={() => resolveDup("merge")}>Merge</Button>
            <AlertDialogAction onClick={() => resolveDup("overwrite")}>Overwrite</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}



