import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/module-shell";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  Plus, Search, Wrench, Phone, UserPlus, ClipboardList, History, Receipt,
  CheckCircle2, Clock, AlertCircle, TrendingUp, Users, DollarSign, Printer,
  FileDown, FileText,
} from "lucide-react";
import {
  CollectionExpenseAreaChart, StatusDonutChart,
  type MonthlyPoint, type PieSlice,
} from "@/components/charts";
import { customers, packages, zones, bdt, toBn } from "@/lib/isp-data";
import { useDropdownLists } from "@/lib/use-dropdown-lists";
import { useCompany } from "@/lib/use-company";

export const Route = createFileRoute("/admin/sales")({ component: Page });

type OrderStatus = "new" | "scheduled" | "installed" | "cancelled";
type CallStatus = "pending" | "in-progress" | "solved";
type CallPriority = "low" | "medium" | "high" | "urgent";

type Order = {
  id: string; name: string; mobile: string; zone: string; pkg: string;
  date: string; status: OrderStatus; technician?: string; setup: number;
};
type ServiceCall = {
  id: string; cid: string; name: string; cat: string; priority: CallPriority;
  status: CallStatus; technician?: string; createdAt: string;
};
type Assignment = {
  id: string; ticket: string; technician: string; type: string; eta: string;
  status: "assigned" | "on-way" | "done"; cid: string; name: string;
};
type Followup = {
  id: string; cid: string; name: string; reason: string; due: string;
  status: "open" | "done"; by: string;
};
type HistoryRow = {
  id: string; cid: string; name: string; type: string; resolution: string;
  date: string; technician: string;
};
type ServiceInvoice = {
  id: string; cid: string; name: string; service: string; amount: number;
  status: "paid" | "due"; date: string;
};

const SUB_TABS = [
  { id: "orders", label: "নতুন সংযোগ অর্ডার", icon: UserPlus },
  { id: "calls", label: "সার্ভিস কল", icon: Phone },
  { id: "assign", label: "টেকনিশিয়ান অ্যাসাইন", icon: Wrench },
  { id: "followup", label: "কাস্টমার ফলোআপ", icon: ClipboardList },
  { id: "history", label: "সার্ভিস হিস্টোরি", icon: History },
  { id: "invoice", label: "সার্ভিস ইনভয়েস", icon: Receipt },
] as const;

const CATS = ["ইন্টারনেট নেই", "স্লো স্পিড", "ONU সমস্যা", "কেবল কাটা", "পাসওয়ার্ড রিসেট", "অন্যান্য"];
const SERVICES = ["নতুন কানেকশন সেটআপ", "ONU পরিবর্তন", "কেবল মেরামত", "রাউটার কনফিগ", "শিফটিং", "মেইনটেন্যান্স"];

function bnDate(d: number, m: number, y: number) {
  return `${toBn(d)}/${toBn(m)}/${toBn(y)}`;
}

function Page() {
  const { employees } = useDropdownLists();
  const company = useCompany();
  const FALLBACK_TECHS = ["জামাল উদ্দিন", "করিম শেখ", "সোহেল রানা", "রফিক মিয়া", "সাজ্জাদ হোসেন"];
  const TECHS = employees && employees.length > 0 ? employees : FALLBACK_TECHS;

  // ===== Seed data =====
  const [orders, setOrders] = useState<Order[]>(() =>
    Array.from({ length: 10 }).map((_, i) => {
      const c = customers[i];
      const p = packages[i % packages.length];
      const st: OrderStatus = (["new", "scheduled", "installed", "new", "installed", "cancelled"] as const)[i % 6];
      return {
        id: `ORD-${2001 + i}`, name: c.name, mobile: c.mobile, zone: c.zone,
        pkg: p.name, date: bnDate(1 + (i % 28), 12, 2026), status: st,
        technician: i % 3 === 0 ? TECHS[i % TECHS.length] : undefined,
        setup: p.setup,
      };
    })
  );

  const [calls, setCalls] = useState<ServiceCall[]>(() =>
    Array.from({ length: 12 }).map((_, i) => {
      const c = customers[(i + 2) % customers.length];
      const st: CallStatus = (["pending", "in-progress", "solved", "pending", "solved"] as const)[i % 5];
      const pr: CallPriority = (["low", "medium", "high", "urgent", "medium"] as const)[i % 5];
      return {
        id: `SC-${3100 + i}`, cid: c.id, name: c.name, cat: CATS[i % CATS.length],
        priority: pr, status: st,
        technician: st !== "pending" ? TECHS[i % TECHS.length] : undefined,
        createdAt: bnDate(1 + (i % 28), 12, 2026),
      };
    })
  );

  const [assigns, setAssigns] = useState<Assignment[]>(() =>
    Array.from({ length: 6 }).map((_, i) => {
      const c = customers[(i + 4) % customers.length];
      const st = (["assigned", "on-way", "done", "on-way", "done", "assigned"] as const)[i % 6];
      return {
        id: `AS-${4100 + i}`, ticket: `SC-${3100 + i}`, technician: TECHS[i % TECHS.length],
        type: SERVICES[i % SERVICES.length], eta: `${toBn(i + 1)} ঘণ্টা`,
        status: st, cid: c.id, name: c.name,
      };
    })
  );

  const [followups, setFollowups] = useState<Followup[]>(() =>
    Array.from({ length: 8 }).map((_, i) => {
      const c = customers[(i + 6) % customers.length];
      const st = (["open", "done", "open", "open", "done"] as const)[i % 5];
      return {
        id: `FU-${5100 + i}`, cid: c.id, name: c.name,
        reason: ["সন্তুষ্টি যাচাই", "বিল রিমাইন্ডার", "প্যাকেজ আপগ্রেড অফার", "রিনিউ রিমাইন্ডার"][i % 4],
        due: bnDate(5 + (i % 25), 12, 2026), status: st, by: TECHS[i % TECHS.length],
      };
    })
  );

  const [history, setHistory] = useState<HistoryRow[]>(() =>
    Array.from({ length: 10 }).map((_, i) => {
      const c = customers[(i + 8) % customers.length];
      return {
        id: `HS-${6100 + i}`, cid: c.id, name: c.name,
        type: SERVICES[i % SERVICES.length],
        resolution: ["সমাধান হয়েছে", "প্রতিস্থাপন করা হয়েছে", "কনফিগ আপডেট", "নতুন কেবল"][i % 4],
        date: bnDate(1 + (i % 28), 11, 2026), technician: TECHS[i % TECHS.length],
      };
    })
  );

  const [invoices, setInvoices] = useState<ServiceInvoice[]>(() =>
    Array.from({ length: 10 }).map((_, i) => {
      const c = customers[(i + 1) % customers.length];
      const amt = [500, 800, 1200, 1500, 2000][i % 5];
      return {
        id: `SI-${7100 + i}`, cid: c.id, name: c.name,
        service: SERVICES[i % SERVICES.length], amount: amt,
        status: i % 3 === 0 ? "due" : "paid", date: bnDate(1 + (i % 28), 12, 2026),
      };
    })
  );

  const [tab, setTab] = useState<typeof SUB_TABS[number]["id"]>("orders");
  const [q, setQ] = useState("");

  // ===== Summary =====
  const summary = useMemo(() => {
    const newOrders = orders.filter((o) => o.status === "new").length;
    const installed = orders.filter((o) => o.status === "installed").length;
    const pendingCalls = calls.filter((c) => c.status !== "solved").length;
    const solvedCalls = calls.filter((c) => c.status === "solved").length;
    const openFollowups = followups.filter((f) => f.status === "open").length;
    const invTotal = invoices.reduce((a, b) => a + b.amount, 0);
    const invPaid = invoices.filter((i) => i.status === "paid").reduce((a, b) => a + b.amount, 0);
    const invDue = invTotal - invPaid;
    const technicians = TECHS.length;
    const satisfaction = Math.round((solvedCalls / Math.max(1, calls.length)) * 100);
    return { newOrders, installed, pendingCalls, solvedCalls, openFollowups, invTotal, invPaid, invDue, technicians, satisfaction };
  }, [orders, calls, followups, invoices, TECHS]);

  const monthlyTrend: MonthlyPoint[] = useMemo(() => {
    const months = ["জুলাই", "আগস্ট", "সেপ্ট", "অক্টো", "নভে", "ডিসে"];
    return months.map((m, i) => ({
      m,
      c: Math.round(40000 + i * 8500 + Math.sin(i) * 5000),
      e: Math.round(18000 + i * 3000),
    }));
  }, []);

  const callPie: PieSlice[] = useMemo(() => {
    const counts: Record<string, number> = {};
    calls.forEach((c) => { counts[c.cat] = (counts[c.cat] || 0) + 1; });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [calls]);
  const PIE_COLORS = ["oklch(0.62 0.24 285)", "oklch(0.70 0.20 200)", "oklch(0.72 0.20 40)", "oklch(0.70 0.20 150)", "oklch(0.66 0.22 20)", "oklch(0.60 0.18 320)"];

  // ===== Actions =====
  const addOrder = (o: Omit<Order, "id">) => {
    setOrders((p) => [{ ...o, id: `ORD-${2001 + p.length + Math.floor(Math.random() * 100)}` }, ...p]);
    toast.success("নতুন অর্ডার যোগ হয়েছে");
  };
  const addCall = (c: Omit<ServiceCall, "id">) => {
    setCalls((p) => [{ ...c, id: `SC-${3100 + p.length + Math.floor(Math.random() * 100)}` }, ...p]);
    toast.success("সার্ভিস কল তৈরি হয়েছে");
  };
  const addAssign = (a: Omit<Assignment, "id">) => {
    setAssigns((p) => [{ ...a, id: `AS-${4100 + p.length + Math.floor(Math.random() * 100)}` }, ...p]);
    toast.success("টেকনিশিয়ান অ্যাসাইন হয়েছে");
  };
  const addFollowup = (f: Omit<Followup, "id">) => {
    setFollowups((p) => [{ ...f, id: `FU-${5100 + p.length + Math.floor(Math.random() * 100)}` }, ...p]);
    toast.success("ফলোআপ যোগ হয়েছে");
  };
  const addInvoice = (inv: Omit<ServiceInvoice, "id">) => {
    setInvoices((p) => [{ ...inv, id: `SI-${7100 + p.length + Math.floor(Math.random() * 100)}` }, ...p]);
    toast.success("ইনভয়েস তৈরি হয়েছে");
  };

  const filt = <T extends Record<string, any>>(rows: T[], keys: (keyof T)[]) =>
    q.trim() ? rows.filter((r) => keys.some((k) => String(r[k] ?? "").toLowerCase().includes(q.toLowerCase()))) : rows;

  // ===== Export helpers =====
  const TAB_EXPORT: Record<string, { name: string; headers: string[]; rows: () => (string | number)[][] }> = {
    orders: {
      name: "নতুন-সংযোগ-অর্ডার",
      headers: ["অর্ডার আইডি", "নাম", "মোবাইল", "এরিয়া", "প্যাকেজ", "তারিখ", "টেকনিশিয়ান", "সেটআপ ফি", "স্ট্যাটাস"],
      rows: () => filt(orders, ["id", "name", "mobile", "zone", "pkg"]).map((o) => [
        o.id, o.name, o.mobile, o.zone, o.pkg, o.date, o.technician || "—", bdt(o.setup), o.status,
      ]),
    },
    calls: {
      name: "সার্ভিস-কল",
      headers: ["টিকেট", "গ্রাহক আইডি", "নাম", "ক্যাটাগরি", "প্রায়োরিটি", "টেকনিশিয়ান", "তৈরি", "স্ট্যাটাস"],
      rows: () => filt(calls, ["id", "cid", "name", "cat"]).map((c) => [
        c.id, c.cid, c.name, c.cat, c.priority, c.technician || "—", c.createdAt, c.status,
      ]),
    },
    assign: {
      name: "টেকনিশিয়ান-অ্যাসাইন",
      headers: ["আইডি", "টিকেট", "গ্রাহক", "টেকনিশিয়ান", "সার্ভিস", "ETA", "স্ট্যাটাস"],
      rows: () => filt(assigns, ["id", "ticket", "name", "technician", "type"]).map((a) => [
        a.id, a.ticket, `${a.cid} • ${a.name}`, a.technician, a.type, a.eta, a.status,
      ]),
    },
    followup: {
      name: "কাস্টমার-ফলোআপ",
      headers: ["আইডি", "গ্রাহক আইডি", "নাম", "কারণ", "ডিউ", "দায়িত্বে", "স্ট্যাটাস"],
      rows: () => filt(followups, ["id", "cid", "name", "reason", "by"]).map((f) => [
        f.id, f.cid, f.name, f.reason, f.due, f.by, f.status,
      ]),
    },
    history: {
      name: "সার্ভিস-হিস্টোরি",
      headers: ["আইডি", "গ্রাহক আইডি", "নাম", "সার্ভিস", "সমাধান", "তারিখ", "টেকনিশিয়ান"],
      rows: () => filt(history, ["id", "cid", "name", "type", "technician"]).map((h) => [
        h.id, h.cid, h.name, h.type, h.resolution, h.date, h.technician,
      ]),
    },
    invoice: {
      name: "সার্ভিস-ইনভয়েস",
      headers: ["ইনভয়েস", "গ্রাহক আইডি", "নাম", "সার্ভিস", "অ্যামাউন্ট", "তারিখ", "স্ট্যাটাস"],
      rows: () => filt(invoices, ["id", "cid", "name", "service"]).map((iv) => [
        iv.id, iv.cid, iv.name, iv.service, iv.amount, iv.date, iv.status === "paid" ? "পরিশোধিত" : "বকেয়া",
      ]),
    },
  };

  const exportCSV = () => {
    const cfg = TAB_EXPORT[tab];
    const esc = (v: any) => {
      const s = String(v ?? "");
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [cfg.headers.map(esc).join(","), ...cfg.rows().map((r) => r.map(esc).join(","))];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `${cfg.name}-${Date.now()}.csv`; a.click();
    URL.revokeObjectURL(url);
    toast.success("CSV ডাউনলোড হয়েছে");
  };

  const exportPDF = () => {
    const cfg = TAB_EXPORT[tab];
    const rows = cfg.rows();
    const html = `<!doctype html><html><head><meta charset="utf-8"/>
<title>${cfg.name}</title>
<style>
  body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;padding:24px;color:#111}
  h1{margin:0 0 4px;font-size:18px}.sub{color:#666;font-size:12px;margin-bottom:16px}
  table{width:100%;border-collapse:collapse;font-size:12px}
  th,td{border:1px solid #ddd;padding:6px 8px;text-align:left}
  th{background:#f3f4f6}
  .head{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:12px;border-bottom:2px solid #111;padding-bottom:8px}
  .head .r{text-align:right;font-size:11px;color:#444}
</style></head><body>
<div class="head">
  <div><h1>${company.name}</h1><div class="sub">${company.tagline} • ${company.address}</div></div>
  <div class="r">${company.phone}<br/>${company.email}<br/>${company.website}</div>
</div>
<h2 style="font-size:14px;margin:8px 0">${cfg.name.replace(/-/g, " ")}</h2>
<table><thead><tr>${cfg.headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead>
<tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${String(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>
<script>window.onload=()=>{setTimeout(()=>window.print(),200)}</script>
</body></html>`;
    const w = window.open("", "_blank", "width=900,height=700");
    if (!w) return toast.error("পপ-আপ ব্লক করা হয়েছে");
    w.document.write(html); w.document.close();
  };

  const printInvoice = (iv: ServiceInvoice) => {
    const html = `<!doctype html><html><head><meta charset="utf-8"/>
<title>${iv.id}</title>
<style>
  body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;padding:32px;color:#111;max-width:780px;margin:auto}
  .head{display:flex;justify-content:space-between;border-bottom:3px solid #111;padding-bottom:12px;margin-bottom:18px}
  h1{margin:0;font-size:20px}.sub{color:#555;font-size:12px}
  .meta{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:12px 0 18px;font-size:13px}
  .box{border:1px solid #e5e7eb;border-radius:8px;padding:10px 12px}
  .box b{display:block;font-size:11px;color:#666;margin-bottom:4px;text-transform:uppercase;letter-spacing:.5px}
  table{width:100%;border-collapse:collapse;font-size:13px;margin-top:10px}
  th,td{border:1px solid #e5e7eb;padding:8px 10px;text-align:left}
  th{background:#f3f4f6}
  .total{margin-top:14px;text-align:right;font-size:16px;font-weight:700}
  .status{display:inline-block;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:600}
  .paid{background:#dcfce7;color:#166534}.due{background:#fee2e2;color:#991b1b}
  .footer{margin-top:36px;display:flex;justify-content:space-between;font-size:12px;color:#555}
  .sig{border-top:1px solid #999;width:180px;text-align:center;padding-top:4px}
</style></head><body>
<div class="head">
  <div><h1>${company.name}</h1><div class="sub">${company.tagline}</div><div class="sub">${company.address}</div></div>
  <div style="text-align:right">
    <div style="font-size:22px;font-weight:700">INVOICE</div>
    <div class="sub">#${iv.id}</div>
    <div class="sub">তারিখ: ${iv.date}</div>
  </div>
</div>
<div class="meta">
  <div class="box"><b>বিল প্রাপক</b>${iv.name}<div class="sub">গ্রাহক আইডি: ${iv.cid}</div></div>
  <div class="box"><b>যোগাযোগ</b>${company.phone}<div class="sub">${company.email}</div><div class="sub">${company.website}</div></div>
</div>
<table>
  <thead><tr><th>বিবরণ</th><th style="text-align:right">অ্যামাউন্ট</th></tr></thead>
  <tbody><tr><td>${iv.service}</td><td style="text-align:right">${bdt(iv.amount)}</td></tr></tbody>
</table>
<div class="total">মোট: ${bdt(iv.amount)} <span class="status ${iv.status}">${iv.status === "paid" ? "পরিশোধিত" : "বকেয়া"}</span></div>
<div class="footer"><div>ধন্যবাদান্তে,<br/>${company.name}</div><div class="sig">অনুমোদিত স্বাক্ষর</div></div>
<script>window.onload=()=>{setTimeout(()=>window.print(),200)}</script>
</body></html>`;
    const w = window.open("", "_blank", "width=820,height=900");
    if (!w) return toast.error("পপ-আপ ব্লক করা হয়েছে");
    w.document.write(html); w.document.close();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="সেলস ও সার্ভিস"
        subtitle="নতুন সংযোগ, সার্ভিস কল ও ফলোআপ ব্যবস্থাপনা।"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="অনুসন্ধান..." className="w-56 pl-8" />
            </div>
            <Button variant="outline" size="sm" onClick={exportCSV}><FileDown className="mr-1.5 h-4 w-4" />CSV</Button>
            <Button variant="outline" size="sm" onClick={exportPDF}><FileText className="mr-1.5 h-4 w-4" />PDF</Button>
            <Button variant="outline" size="sm" onClick={() => window.print()}><Printer className="mr-1.5 h-4 w-4" />প্রিন্ট</Button>
          </div>
        }
      />

      {/* Summary cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
        <SummaryCard icon={<UserPlus className="h-4 w-4" />} label="নতুন অর্ডার" value={toBn(summary.newOrders)} tone="violet" hint={`ইনস্টল: ${toBn(summary.installed)}`} />
        <SummaryCard icon={<Phone className="h-4 w-4" />} label="পেন্ডিং কল" value={toBn(summary.pendingCalls)} tone="rose" hint={`সমাধান: ${toBn(summary.solvedCalls)}`} />
        <SummaryCard icon={<Wrench className="h-4 w-4" />} label="টেকনিশিয়ান" value={toBn(summary.technicians)} tone="sky" hint="অ্যাকটিভ" />
        <SummaryCard icon={<ClipboardList className="h-4 w-4" />} label="ওপেন ফলোআপ" value={toBn(summary.openFollowups)} tone="amber" hint="পেন্ডিং" />
        <SummaryCard icon={<DollarSign className="h-4 w-4" />} label="ইনভয়েস কালেকশন" value={bdt(summary.invPaid)} tone="emerald" hint={`বকেয়া: ${bdt(summary.invDue)}`} />
        <SummaryCard icon={<TrendingUp className="h-4 w-4" />} label="সন্তুষ্টি হার" value={`${toBn(summary.satisfaction)}%`} tone="indigo" hint="সমাধানের হার" />
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm lg:col-span-2">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">মাসিক সার্ভিস রেভিনিউ ট্রেন্ড</h3>
            <Badge variant="secondary">৬ মাস</Badge>
          </div>
          <CollectionExpenseAreaChart data={monthlyTrend} height={240} />
        </div>
        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">কল ক্যাটাগরি</h3>
            <Badge variant="secondary">{toBn(calls.length)}</Badge>
          </div>
          {callPie.length > 0 ? (
            <>
              <StatusDonutChart data={callPie} colors={PIE_COLORS} height={200} />
              <div className="mt-2 grid grid-cols-2 gap-1 text-xs">
                {callPie.map((s, i) => (
                  <div key={s.name} className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                    <span className="text-muted-foreground truncate">{s.name}</span>
                    <span className="ml-auto font-medium">{toBn(s.value)}</span>
                  </div>
                ))}
              </div>
            </>
          ) : <div className="grid h-[200px] place-items-center text-sm text-muted-foreground">কোনো ডাটা নেই</div>}
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-border bg-card p-1.5">
        {SUB_TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium transition ${
                active ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Sections */}
      {tab === "orders" && (
        <Section title="নতুন সংযোগ অর্ডার" action={<AddOrderDialog techs={TECHS} onAdd={addOrder} />}>
          <Table
            headers={["অর্ডার আইডি", "নাম", "মোবাইল", "এরিয়া", "প্যাকেজ", "তারিখ", "টেকনিশিয়ান", "সেটআপ ফি", "স্ট্যাটাস"]}
            rows={filt(orders, ["id", "name", "mobile", "zone", "pkg"]).map((o) => [
              <span className="font-mono text-xs">{o.id}</span>,
              o.name, o.mobile, o.zone, o.pkg, o.date,
              o.technician || <span className="text-muted-foreground">—</span>,
              bdt(o.setup),
              <OrderBadge s={o.status} />,
            ])}
          />
        </Section>
      )}

      {tab === "calls" && (
        <Section title="সার্ভিস কল ট্র্যাকিং" action={<AddCallDialog techs={TECHS} onAdd={addCall} />}>
          <Table
            headers={["টিকেট", "গ্রাহক আইডি", "নাম", "ক্যাটাগরি", "প্রায়োরিটি", "টেকনিশিয়ান", "তৈরি", "স্ট্যাটাস"]}
            rows={filt(calls, ["id", "cid", "name", "cat"]).map((c) => [
              <span className="font-mono text-xs">{c.id}</span>,
              c.cid, c.name, c.cat,
              <PriorityBadge p={c.priority} />,
              c.technician || <span className="text-muted-foreground">—</span>,
              c.createdAt,
              <CallBadge s={c.status} />,
            ])}
          />
        </Section>
      )}

      {tab === "assign" && (
        <Section title="টেকনিশিয়ান অ্যাসাইন" action={<AddAssignDialog techs={TECHS} calls={calls} onAdd={addAssign} />}>
          <Table
            headers={["আইডি", "টিকেট", "গ্রাহক", "টেকনিশিয়ান", "সার্ভিস", "ETA", "স্ট্যাটাস"]}
            rows={filt(assigns, ["id", "ticket", "name", "technician", "type"]).map((a) => [
              <span className="font-mono text-xs">{a.id}</span>,
              a.ticket, `${a.cid} • ${a.name}`, a.technician, a.type, a.eta,
              <AssignBadge s={a.status} />,
            ])}
          />
        </Section>
      )}

      {tab === "followup" && (
        <Section title="কাস্টমার ফলোআপ" action={<AddFollowupDialog techs={TECHS} onAdd={addFollowup} />}>
          <Table
            headers={["আইডি", "গ্রাহক আইডি", "নাম", "কারণ", "ডিউ", "দায়িত্বে", "স্ট্যাটাস"]}
            rows={filt(followups, ["id", "cid", "name", "reason", "by"]).map((f) => [
              <span className="font-mono text-xs">{f.id}</span>,
              f.cid, f.name, f.reason, f.due, f.by,
              f.status === "done"
                ? <Badge className="bg-emerald-500/15 text-emerald-600">সম্পন্ন</Badge>
                : <Badge className="bg-amber-500/15 text-amber-600">ওপেন</Badge>,
            ])}
          />
        </Section>
      )}

      {tab === "history" && (
        <Section title="সার্ভিস হিস্টোরি">
          <Table
            headers={["আইডি", "গ্রাহক", "সার্ভিস", "সমাধান", "তারিখ", "টেকনিশিয়ান"]}
            rows={filt(history, ["id", "cid", "name", "type", "technician"]).map((h) => [
              <span className="font-mono text-xs">{h.id}</span>,
              `${h.cid} • ${h.name}`, h.type, h.resolution, h.date, h.technician,
            ])}
          />
        </Section>
      )}

      {tab === "invoice" && (
        <Section title="সার্ভিস ইনভয়েস" action={<AddInvoiceDialog onAdd={addInvoice} />}>
          <Table
            headers={["ইনভয়েস", "গ্রাহক আইডি", "নাম", "সার্ভিস", "অ্যামাউন্ট", "তারিখ", "স্ট্যাটাস", "অ্যাকশন"]}
            rows={filt(invoices, ["id", "cid", "name", "service"]).map((iv) => [
              <span className="font-mono text-xs">{iv.id}</span>,
              iv.cid, iv.name, iv.service, bdt(iv.amount), iv.date,
              iv.status === "paid"
                ? <Badge className="bg-emerald-500/15 text-emerald-600">পরিশোধিত</Badge>
                : <Badge className="bg-rose-500/15 text-rose-600">বকেয়া</Badge>,
              <Button size="sm" variant="outline" className="h-7 px-2" onClick={() => printInvoice(iv)}>
                <Printer className="mr-1 h-3 w-3" />প্রিন্ট
              </Button>,
            ])}
          />
        </Section>
      )}
    </div>
  );
}

/* ============ Helpers / sub-components ============ */

function SummaryCard({
  icon, label, value, hint, tone,
}: { icon: React.ReactNode; label: string; value: string; hint?: string;
  tone: "violet" | "rose" | "sky" | "amber" | "emerald" | "indigo"; }) {
  const map: Record<string, string> = {
    violet: "bg-violet-500/10 text-violet-600",
    rose: "bg-rose-500/10 text-rose-600",
    sky: "bg-sky-500/10 text-sky-600",
    amber: "bg-amber-500/10 text-amber-600",
    emerald: "bg-emerald-500/10 text-emerald-600",
    indigo: "bg-indigo-500/10 text-indigo-600",
  };
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">{label}</span>
        <span className={`grid h-7 w-7 place-items-center rounded-lg ${map[tone]}`}>{icon}</span>
      </div>
      <div className="mt-2 text-xl font-bold text-foreground">{value}</div>
      {hint && <div className="mt-0.5 text-[11px] text-muted-foreground">{hint}</div>}
    </div>
  );
}

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {action}
      </div>
      {children}
    </div>
  );
}

function Table({ headers, rows }: { headers: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full text-sm">
        <thead className="bg-muted/40">
          <tr>
            {headers.map((h) => (
              <th key={h} className="px-3 py-2 text-left text-xs font-semibold text-muted-foreground">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr><td colSpan={headers.length} className="px-3 py-8 text-center text-sm text-muted-foreground">কোনো ডাটা পাওয়া যায়নি</td></tr>
          )}
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-border hover:bg-muted/30">
              {r.map((c, j) => <td key={j} className="px-3 py-2 text-foreground/90">{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function OrderBadge({ s }: { s: OrderStatus }) {
  const map = {
    new: { c: "bg-violet-500/15 text-violet-600", l: "নতুন", i: <Clock className="mr-1 h-3 w-3" /> },
    scheduled: { c: "bg-sky-500/15 text-sky-600", l: "সিডিউলড", i: <Clock className="mr-1 h-3 w-3" /> },
    installed: { c: "bg-emerald-500/15 text-emerald-600", l: "ইনস্টলড", i: <CheckCircle2 className="mr-1 h-3 w-3" /> },
    cancelled: { c: "bg-rose-500/15 text-rose-600", l: "বাতিল", i: <AlertCircle className="mr-1 h-3 w-3" /> },
  }[s];
  return <Badge className={map.c}>{map.i}{map.l}</Badge>;
}
function CallBadge({ s }: { s: CallStatus }) {
  const map = {
    pending: { c: "bg-amber-500/15 text-amber-600", l: "পেন্ডিং" },
    "in-progress": { c: "bg-sky-500/15 text-sky-600", l: "চলমান" },
    solved: { c: "bg-emerald-500/15 text-emerald-600", l: "সমাধান" },
  }[s];
  return <Badge className={map.c}>{map.l}</Badge>;
}
function PriorityBadge({ p }: { p: CallPriority }) {
  const map = {
    low: { c: "bg-slate-500/15 text-slate-600", l: "নিম্ন" },
    medium: { c: "bg-sky-500/15 text-sky-600", l: "মধ্যম" },
    high: { c: "bg-amber-500/15 text-amber-600", l: "উচ্চ" },
    urgent: { c: "bg-rose-500/15 text-rose-600", l: "জরুরি" },
  }[p];
  return <Badge className={map.c}>{map.l}</Badge>;
}
function AssignBadge({ s }: { s: Assignment["status"] }) {
  const map = {
    assigned: { c: "bg-violet-500/15 text-violet-600", l: "অ্যাসাইনড" },
    "on-way": { c: "bg-sky-500/15 text-sky-600", l: "পথে" },
    done: { c: "bg-emerald-500/15 text-emerald-600", l: "সম্পন্ন" },
  }[s];
  return <Badge className={map.c}>{map.l}</Badge>;
}

/* ============ Add Dialogs ============ */

function AddOrderDialog({ techs, onAdd }: { techs: string[]; onAdd: (o: Omit<Order, "id">) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(""); const [mobile, setMobile] = useState("");
  const [zone, setZone] = useState(zones[0]); const [pkg, setPkg] = useState(packages[0].name);
  const [tech, setTech] = useState<string>(""); const [status, setStatus] = useState<OrderStatus>("new");
  const submit = () => {
    if (!name || !mobile) return toast.error("নাম ও মোবাইল আবশ্যক");
    const p = packages.find((x) => x.name === pkg)!;
    onAdd({ name, mobile, zone, pkg, status, technician: tech || undefined, setup: p.setup, date: bnDate(new Date().getDate(), 12, 2026) });
    setOpen(false); setName(""); setMobile("");
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm"><Plus className="mr-1 h-4 w-4" />নতুন অর্ডার</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>নতুন সংযোগ অর্ডার</DialogTitle></DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="নাম"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="মোবাইল"><Input value={mobile} onChange={(e) => setMobile(e.target.value)} /></Field>
          <Field label="এরিয়া"><SimpleSelect value={zone} onChange={setZone} options={zones} /></Field>
          <Field label="প্যাকেজ"><SimpleSelect value={pkg} onChange={setPkg} options={packages.map((p) => p.name)} /></Field>
          <Field label="টেকনিশিয়ান"><SimpleSelect value={tech} onChange={setTech} options={["", ...techs]} /></Field>
          <Field label="স্ট্যাটাস">
            <SimpleSelect value={status} onChange={(v) => setStatus(v as OrderStatus)} options={["new", "scheduled", "installed", "cancelled"]} />
          </Field>
        </div>
        <DialogFooter><Button onClick={submit}>সংরক্ষণ</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AddCallDialog({ techs, onAdd }: { techs: string[]; onAdd: (c: Omit<ServiceCall, "id">) => void }) {
  const [open, setOpen] = useState(false);
  const [cid, setCid] = useState(customers[0].id);
  const [cat, setCat] = useState(CATS[0]);
  const [pr, setPr] = useState<CallPriority>("medium");
  const [tech, setTech] = useState("");
  const [st, setSt] = useState<CallStatus>("pending");
  const submit = () => {
    const cust = customers.find((c) => c.id === cid)!;
    onAdd({ cid, name: cust.name, cat, priority: pr, status: st, technician: tech || undefined, createdAt: bnDate(new Date().getDate(), 12, 2026) });
    setOpen(false);
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm"><Plus className="mr-1 h-4 w-4" />নতুন কল</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>নতুন সার্ভিস কল</DialogTitle></DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="গ্রাহক"><SimpleSelect value={cid} onChange={setCid} options={customers.map((c) => c.id)} labels={customers.map((c) => `${c.id} • ${c.name}`)} /></Field>
          <Field label="ক্যাটাগরি"><SimpleSelect value={cat} onChange={setCat} options={CATS} /></Field>
          <Field label="প্রায়োরিটি"><SimpleSelect value={pr} onChange={(v) => setPr(v as CallPriority)} options={["low", "medium", "high", "urgent"]} /></Field>
          <Field label="স্ট্যাটাস"><SimpleSelect value={st} onChange={(v) => setSt(v as CallStatus)} options={["pending", "in-progress", "solved"]} /></Field>
          <Field label="টেকনিশিয়ান"><SimpleSelect value={tech} onChange={setTech} options={["", ...techs]} /></Field>
        </div>
        <DialogFooter><Button onClick={submit}>সংরক্ষণ</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AddAssignDialog({ techs, calls, onAdd }: { techs: string[]; calls: ServiceCall[]; onAdd: (a: Omit<Assignment, "id">) => void }) {
  const [open, setOpen] = useState(false);
  const [ticket, setTicket] = useState(calls[0]?.id || "");
  const [tech, setTech] = useState(techs[0]);
  const [type, setType] = useState(SERVICES[0]);
  const [eta, setEta] = useState("১");
  const submit = () => {
    const c = calls.find((x) => x.id === ticket);
    onAdd({ ticket, technician: tech, type, eta: `${toBn(Number(eta) || 1)} ঘণ্টা`, status: "assigned", cid: c?.cid || "—", name: c?.name || "—" });
    setOpen(false);
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm"><Plus className="mr-1 h-4 w-4" />অ্যাসাইন</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>টেকনিশিয়ান অ্যাসাইন</DialogTitle></DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="টিকেট"><SimpleSelect value={ticket} onChange={setTicket} options={calls.map((c) => c.id)} labels={calls.map((c) => `${c.id} • ${c.name}`)} /></Field>
          <Field label="টেকনিশিয়ান"><SimpleSelect value={tech} onChange={setTech} options={techs} /></Field>
          <Field label="সার্ভিস"><SimpleSelect value={type} onChange={setType} options={SERVICES} /></Field>
          <Field label="ETA (ঘণ্টা)"><Input type="number" value={eta} onChange={(e) => setEta(e.target.value)} /></Field>
        </div>
        <DialogFooter><Button onClick={submit}>সংরক্ষণ</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AddFollowupDialog({ techs, onAdd }: { techs: string[]; onAdd: (f: Omit<Followup, "id">) => void }) {
  const [open, setOpen] = useState(false);
  const [cid, setCid] = useState(customers[0].id);
  const [reason, setReason] = useState("সন্তুষ্টি যাচাই");
  const [by, setBy] = useState(techs[0]);
  const submit = () => {
    const cust = customers.find((c) => c.id === cid)!;
    onAdd({ cid, name: cust.name, reason, due: bnDate(new Date().getDate(), 12, 2026), status: "open", by });
    setOpen(false);
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm"><Plus className="mr-1 h-4 w-4" />ফলোআপ</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>নতুন ফলোআপ</DialogTitle></DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="গ্রাহক"><SimpleSelect value={cid} onChange={setCid} options={customers.map((c) => c.id)} labels={customers.map((c) => `${c.id} • ${c.name}`)} /></Field>
          <Field label="কারণ"><Input value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
          <Field label="দায়িত্বে"><SimpleSelect value={by} onChange={setBy} options={techs} /></Field>
        </div>
        <DialogFooter><Button onClick={submit}>সংরক্ষণ</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AddInvoiceDialog({ onAdd }: { onAdd: (i: Omit<ServiceInvoice, "id">) => void }) {
  const [open, setOpen] = useState(false);
  const [cid, setCid] = useState(customers[0].id);
  const [service, setService] = useState(SERVICES[0]);
  const [amount, setAmount] = useState("৫০০");
  const [status, setStatus] = useState<"paid" | "due">("due");
  const submit = () => {
    const cust = customers.find((c) => c.id === cid)!;
    const amt = Number(amount.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)))) || 0;
    onAdd({ cid, name: cust.name, service, amount: amt, status, date: bnDate(new Date().getDate(), 12, 2026) });
    setOpen(false);
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm"><Plus className="mr-1 h-4 w-4" />নতুন ইনভয়েস</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>নতুন সার্ভিস ইনভয়েস</DialogTitle></DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="গ্রাহক"><SimpleSelect value={cid} onChange={setCid} options={customers.map((c) => c.id)} labels={customers.map((c) => `${c.id} • ${c.name}`)} /></Field>
          <Field label="সার্ভিস"><SimpleSelect value={service} onChange={setService} options={SERVICES} /></Field>
          <Field label="অ্যামাউন্ট"><Input value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
          <Field label="স্ট্যাটাস"><SimpleSelect value={status} onChange={(v) => setStatus(v as any)} options={["due", "paid"]} /></Field>
        </div>
        <DialogFooter><Button onClick={submit}>সংরক্ষণ</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function SimpleSelect({
  value, onChange, options, labels,
}: { value: string; onChange: (v: string) => void; options: string[]; labels?: string[] }) {
  const SENTINEL = "__none__";
  return (
    <Select value={value === "" ? SENTINEL : value} onValueChange={(v) => onChange(v === SENTINEL ? "" : v)}>
      <SelectTrigger><SelectValue placeholder="নির্বাচন করুন" /></SelectTrigger>
      <SelectContent>
        {options.map((o, i) => (
          <SelectItem key={o || `__${i}`} value={o === "" ? SENTINEL : o}>
            {labels ? labels[i] : (o || "— কোনো নয় —")}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
