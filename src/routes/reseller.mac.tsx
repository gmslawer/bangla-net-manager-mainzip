import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import {
  Search, Wifi, ChevronLeft, ChevronRight,
  Power, PowerOff, X, Check, Printer,
  Eye, Pencil, Trash2, CalendarClock,
  CheckSquare2, MinusSquare,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  useMacBindings, useRecharges, useCommissionConfigs,
  addRecharge, updateMacBinding, deleteMacBinding,
  type MacBinding,
} from "@/lib/use-mac-reseller";
import { useResellerSession } from "@/lib/use-reseller-auth";
import { toBn, bdt } from "@/lib/isp-data";
import { toast } from "sonner";

export const Route = createFileRoute("/reseller/mac")({
  component: ResellerMacPage,
});

const PAGE_SIZE = 15;

const STATUS_COLORS: Record<string, string> = {
  active:    "bg-emerald-500/15 text-emerald-700 border-emerald-200",
  suspended: "bg-amber-100 text-amber-700 border-amber-200",
  expired:   "bg-red-100 text-red-700 border-red-200",
};
const STATUS_LABELS: Record<string, string> = {
  active: "সক্রিয়", suspended: "স্থগিত", expired: "মেয়াদোত্তীর্ণ",
};
const PAY_OPT_COLORS: Record<string, string> = {
  "নগদ":    "bg-green-100 text-green-700",
  "বিকাশ":  "bg-pink-100 text-pink-700",
  "রকেট":   "bg-purple-100 text-purple-700",
  "ব্যাংক": "bg-blue-100 text-blue-700",
  "রেকর্ড": "bg-slate-100 text-slate-600",
};
const PAY_OPTIONS = ["নগদ", "বিকাশ", "রকেট", "ব্যাংক", "রেকর্ড"];

type Dialog =
  | { type: "pay";      mac: MacBinding }
  | { type: "view";     mac: MacBinding }
  | { type: "edit";     mac: MacBinding }
  | { type: "delete";   mac: MacBinding }
  | { type: "bulkPay";  macs: MacBinding[] }
  | null;

function ResellerMacPage() {
  const session     = useResellerSession();
  const allBindings  = useMacBindings();
  const allRecharges = useRecharges();
  const commissions  = useCommissionConfigs();
  const myId = session?.id ?? -1;

  const myBindings  = useMemo(() => allBindings.filter((b) => b.resellerId === myId),  [allBindings, myId]);
  const myRecharges = useMemo(() => allRecharges.filter((r) => r.resellerId === myId), [allRecharges, myId]);
  const commRate    = commissions.find((c) => c.resellerId === myId)?.rate ?? 0;

  const [search,       setSearch]       = useState("");
  const [filterZone,   setFilterZone]   = useState("all");
  const [filterPkg,    setFilterPkg]    = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterAgent,  setFilterAgent]  = useState("all");
  const [page,         setPage]         = useState(1);
  const [togglingId,   setTogglingId]   = useState<string | null>(null);
  const [dialog,       setDialog]       = useState<Dialog>(null);
  const [selected,     setSelected]     = useState<Set<string>>(new Set());

  const zones  = useMemo(() => [...new Set(myBindings.map((b) => b.zone))],                                          [myBindings]);
  const pkgs   = useMemo(() => [...new Set(myBindings.map((b) => b.pkg))],                                           [myBindings]);
  const agents = useMemo(() => [...new Set(myBindings.map((b) => b.collectionAgent).filter(Boolean))] as string[],   [myBindings]);

  const filtered = useMemo(() => myBindings.filter((b) => {
    const q = search.toLowerCase();
    const matchQ = !q || b.clientName.toLowerCase().includes(q) || b.id.toLowerCase().includes(q) || (b.mobile ?? "").includes(q) || b.mac.toLowerCase().includes(q);
    return matchQ &&
      (filterZone   === "all" || b.zone === filterZone) &&
      (filterPkg    === "all" || b.pkg  === filterPkg) &&
      (filterStatus === "all" || b.status === filterStatus) &&
      (filterAgent  === "all" || b.collectionAgent === filterAgent);
  }), [myBindings, search, filterZone, filterPkg, filterStatus, filterAgent]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE) || 1;
  const slice      = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // Selection helpers (scoped to current page slice)
  const sliceIds    = useMemo(() => slice.map((b) => b.id), [slice]);
  const allSelected = sliceIds.length > 0 && sliceIds.every((id) => selected.has(id));
  const someSelected = sliceIds.some((id) => selected.has(id)) && !allSelected;
  const toggleOne   = (id: string) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const toggleAll   = () => setSelected((s) => {
    const n = new Set(s);
    if (allSelected) sliceIds.forEach((id) => n.delete(id));
    else             sliceIds.forEach((id) => n.add(id));
    return n;
  });
  const clearSelection = () => setSelected(new Set());
  const selectedList   = useMemo(() => myBindings.filter((b) => selected.has(b.id)), [myBindings, selected]);

  // Aggregates
  const activeCount     = myBindings.filter((b) => b.status === "active").length;
  const suspendedCount  = myBindings.filter((b) => b.status === "suspended").length;
  const expiredCount    = myBindings.filter((b) => b.status === "expired").length;
  const totalRecharge   = myRecharges.reduce((s, r) => s + r.amount, 0);
  const paidRecharge    = myRecharges.filter((r) => r.status === "paid").reduce((s, r) => s + r.amount, 0);
  const dueRecharge     = myRecharges.filter((r) => r.status !== "paid").reduce((s, r) => s + r.amount, 0);
  const totalCommission = Math.round(totalRecharge * commRate / 100);

  // ── Toggle handler ─────────────────────────────────────────────────────────
  const handleToggle = (b: MacBinding) => {
    const next = b.status === "active" ? "suspended" : "active";
    setTogglingId(b.id);
    setTimeout(() => {
      updateMacBinding(b.id, { status: next });
      setTogglingId(null);
      toast.success(`${b.clientName} — ${next === "active" ? "সক্রিয়" : "স্থগিত"} করা হয়েছে`);
    }, 500);
  };

  const handleDelete = (b: MacBinding) => {
    deleteMacBinding(b.id);
    setSelected((s) => { const n = new Set(s); n.delete(b.id); return n; });
    setDialog(null);
    toast.success(`${b.clientName} মুছে ফেলা হয়েছে`);
  };

  // ── Print helpers ──────────────────────────────────────────────────────────
  const esc = (s: string) => String(s ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[m]!);

  const printCustomer = (b: MacBinding) => {
    const dateStr = new Date().toLocaleDateString("bn-BD", { year: "numeric", month: "long", day: "numeric" });
    const overdue = b.overdueBill ?? 0;
    const html = `<!DOCTYPE html><html lang="bn"><head><meta charset="UTF-8">
<title>কাস্টমার ইনভয়েস — ${esc(b.clientName)}</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:"SolaimanLipi","Noto Sans Bengali",Arial,sans-serif;font-size:13px;color:#1a1a2e;padding:14mm}
  .header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #4f46e5;padding-bottom:10px;margin-bottom:16px}
  h1{font-size:20px;font-weight:800;color:#4f46e5}
  .co{font-size:13px;font-weight:700;text-align:right;color:#1e293b}
  .meta{font-size:10px;color:#64748b;text-align:right;margin-top:2px}
  .avatar{width:52px;height:52px;border-radius:12px;background:linear-gradient(135deg,#4f46e5,#7c3aed);color:#fff;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:800;margin-bottom:12px}
  .name{font-size:17px;font-weight:800}.id{font-size:11px;color:#64748b;margin-top:2px}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}
  .row{border:1px solid #e2e8f0;border-radius:8px;padding:8px 12px;background:#f8fafc}
  .lbl{font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:.5px}
  .val{font-size:14px;font-weight:700;margin-top:2px}
  .val.green{color:#059669}.val.red{color:#dc2626}.val.indigo{color:#4f46e5}
  .status{display:inline-block;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600}
  .status-active{background:#dcfce7;color:#059669}.status-suspended{background:#fef9c3;color:#d97706}.status-expired{background:#fee2e2;color:#dc2626}
  .footer{margin-top:20px;border-top:1px solid #e2e8f0;padding-top:8px;display:flex;justify-content:space-between;font-size:10px;color:#94a3b8}
  @media print{body{padding:10mm}@page{margin:10mm;size:A5}}
</style></head><body>
<div class="header">
  <div><h1>কাস্টমার ইনভয়েস</h1><div style="font-size:11px;color:#64748b;margin-top:3px">তারিখ: ${dateStr}</div></div>
  <div><div class="co">MYSOFTBD NET</div><div class="meta">হটলাইন: 01717-366366</div><div class="meta">www.mysoftbd.com</div></div>
</div>
<div class="avatar">${esc(b.clientName.charAt(0))}</div>
<div class="name">${esc(b.clientName)}</div>
<div class="id">${esc(b.id)} &nbsp;|&nbsp; MAC: ${esc(b.mac)}</div>
<span class="status status-${b.status}">${STATUS_LABELS[b.status] ?? b.status}</span>
<div class="grid">
  <div class="row"><div class="lbl">মোবাইল</div><div class="val">${esc(b.mobile ?? "—")}</div></div>
  <div class="row"><div class="lbl">জোন</div><div class="val">${esc(b.zone)}</div></div>
  <div class="row"><div class="lbl">প্যাকেজ</div><div class="val">${esc(b.pkg)}</div></div>
  <div class="row"><div class="lbl">ব্যান্ডউইথ</div><div class="val">${b.bandwidthDown}↓/${b.bandwidthUp}↑ Mbps</div></div>
  <div class="row"><div class="lbl">পেমেন্ট বিল</div><div class="val green">৳ ${(b.paymentBill ?? 0).toLocaleString("en-US")}</div></div>
  <div class="row"><div class="lbl">বকেয়া বিল</div><div class="val ${overdue > 0 ? "red" : "green"}">৳ ${overdue.toLocaleString("en-US")}</div></div>
  <div class="row"><div class="lbl">পেমেন্ট অপশন</div><div class="val indigo">${esc(b.paymentOption ?? "—")}</div></div>
  <div class="row"><div class="lbl">কালেকশন</div><div class="val">${esc(b.collectionAgent ?? "—")}</div></div>
  <div class="row"><div class="lbl">মেয়াদ</div><div class="val">${esc(b.expiry ?? "—")}</div></div>
  <div class="row"><div class="lbl">পরবর্তী বিলিং</div><div class="val">${esc(b.nextBilling ?? "—")}</div></div>
  <div class="row"><div class="lbl">যোগ তারিখ</div><div class="val">${esc(b.createdAt)}</div></div>
  <div class="row"><div class="lbl">রেসেলার</div><div class="val">${esc(session?.name ?? "—")}</div></div>
</div>
<div class="footer"><span>MYsoftBD — Powered by MYSOFTBD NET</span><span>মুদ্রণ: ${dateStr}</span></div>
<script>window.addEventListener("load",()=>setTimeout(()=>window.print(),300));</script>
</body></html>`;
    const w = window.open("", "_blank", "width=700,height=900");
    if (!w) { toast.error("পপ-আপ ব্লক করা আছে"); return; }
    w.document.write(html); w.document.close();
  };

  const printMultiple = (rows: MacBinding[]) => {
    if (rows.length === 0) return;
    const dateStr = new Date().toLocaleDateString("bn-BD", { year: "numeric", month: "long", day: "numeric" });
    const cards = rows.map((b) => {
      const overdue = b.overdueBill ?? 0;
      return `<div class="bill">
        <div class="hd">
          <span class="avatar">${esc(b.clientName.charAt(0))}</span>
          <div>
            <div class="name">${esc(b.clientName)}</div>
            <div class="sub">${esc(b.id)} &nbsp;|&nbsp; ${esc(b.mac)} &nbsp;|&nbsp; ${esc(b.mobile ?? "—")}</div>
          </div>
          <span class="status status-${b.status}">${STATUS_LABELS[b.status] ?? b.status}</span>
        </div>
        <div class="zone">${esc(b.zone)} · ${esc(b.pkg)} · ${b.bandwidthDown}↓/${b.bandwidthUp}↑ Mbps</div>
        <table><tbody>
          <tr><td>পেমেন্ট বিল</td><td class="green">৳ ${(b.paymentBill ?? 0).toLocaleString()}</td></tr>
          <tr><td>বকেয়া বিল</td><td class="${overdue > 0 ? "red" : "green"}">৳ ${overdue.toLocaleString()}</td></tr>
          <tr><td>পেমেন্ট অপশন</td><td>${esc(b.paymentOption ?? "—")}</td></tr>
          <tr><td>কালেকশন</td><td>${esc(b.collectionAgent ?? "—")}</td></tr>
          <tr><td>মেয়াদ</td><td>${esc(b.expiry ?? "—")}</td></tr>
          <tr><td>পরবর্তী বিলিং</td><td>${esc(b.nextBilling ?? "—")}</td></tr>
        </tbody></table>
      </div>`;
    }).join("");
    const html = `<!DOCTYPE html><html lang="bn"><head><meta charset="UTF-8">
<title>নির্বাচিত কাস্টমার বিল — ${esc(session?.name ?? "")}</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:"SolaimanLipi","Noto Sans Bengali",Arial,sans-serif;font-size:12px;color:#1a1a2e;padding:14mm}
  .top{display:flex;justify-content:space-between;border-bottom:2px solid #4f46e5;padding-bottom:8px;margin-bottom:14px}
  h1{font-size:18px;font-weight:800;color:#4f46e5}.co{font-weight:700;text-align:right;font-size:12px}.meta{font-size:10px;color:#64748b;text-align:right;margin-top:2px}
  .bill{border:1px solid #e2e8f0;border-radius:10px;padding:12px;margin-bottom:12px;page-break-inside:avoid}
  .hd{display:flex;align-items:center;gap:10px;margin-bottom:6px}
  .avatar{width:36px;height:36px;border-radius:8px;background:linear-gradient(135deg,#4f46e5,#7c3aed);color:#fff;display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:800;flex-shrink:0}
  .name{font-size:14px;font-weight:700}.sub{font-size:10px;color:#64748b;margin-top:1px}
  .status{margin-left:auto;white-space:nowrap;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:600}
  .status-active{background:#dcfce7;color:#059669}.status-suspended{background:#fef9c3;color:#d97706}.status-expired{background:#fee2e2;color:#dc2626}
  .zone{font-size:11px;color:#64748b;margin-bottom:8px}
  table{width:100%;border-collapse:collapse}
  td{border-bottom:1px dashed #eee;padding:5px 6px;font-size:12px}
  td:last-child{text-align:right;font-weight:600}
  .green{color:#059669}.red{color:#dc2626}
  .footer{margin-top:16px;border-top:1px solid #e2e8f0;padding-top:6px;display:flex;justify-content:space-between;font-size:10px;color:#94a3b8}
  @media print{body{padding:10mm}@page{margin:10mm}tr{page-break-inside:avoid}}
</style></head><body>
<div class="top">
  <div><h1>নির্বাচিত কাস্টমার বিল (${rows.length} জন)</h1><div style="font-size:10px;color:#64748b;margin-top:3px">রেসেলার: ${esc(session?.name ?? "")} &nbsp;|&nbsp; তারিখ: ${dateStr}</div></div>
  <div><div class="co">MYSOFTBD NET</div><div class="meta">হটলাইন: 01717-366366</div></div>
</div>
${cards}
<div class="footer"><span>MYsoftBD — Powered by MYSOFTBD NET</span><span>মুদ্রণ: ${dateStr}</span></div>
<script>window.addEventListener("load",()=>setTimeout(()=>window.print(),300));</script>
</body></html>`;
    const w = window.open("", "_blank", "width=800,height=1100");
    if (!w) { toast.error("পপ-আপ ব্লক করা আছে"); return; }
    w.document.write(html); w.document.close();
  };

  const handlePrintAll = () => {
    const dateStr = new Date().toLocaleDateString("bn-BD", { year: "numeric", month: "long", day: "numeric" });
    const rows = myBindings.map((b, i) => `
      <tr>
        <td>${i + 1}</td><td>${b.id}</td><td>${b.clientName}</td><td>${b.mobile ?? "—"}</td>
        <td>${b.zone}</td><td>${b.pkg}</td>
        <td style="text-align:right;color:#059669">৳ ${(b.paymentBill ?? 0).toLocaleString()}</td>
        <td style="text-align:right;color:${(b.overdueBill ?? 0) > 0 ? "#dc2626" : "#059669"}">৳ ${(b.overdueBill ?? 0).toLocaleString()}</td>
        <td>${b.paymentOption ?? "—"}</td><td>${b.collectionAgent ?? "—"}</td>
        <td>${b.expiry ?? "—"}</td><td>${b.nextBilling ?? "—"}</td>
        <td class="s-${b.status}">${STATUS_LABELS[b.status] ?? b.status}</td>
      </tr>`).join("");
    const html = `<!DOCTYPE html><html lang="bn"><head><meta charset="UTF-8">
<title>কাস্টমার লিস্ট — ${session?.name}</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:"SolaimanLipi","Noto Sans Bengali",Arial,sans-serif;font-size:11px;color:#1a1a2e;padding:12mm}
  .header{display:flex;justify-content:space-between;border-bottom:2px solid #4f46e5;padding-bottom:8px;margin-bottom:12px}
  h1{font-size:18px;font-weight:800;color:#4f46e5}.sub{font-size:10px;color:#64748b;margin-top:2px}.co{text-align:right;font-size:12px;font-weight:700}
  .summary{display:grid;grid-template-columns:repeat(8,1fr);gap:6px;margin-bottom:12px}
  .pill{border:1px solid #e2e8f0;border-radius:6px;padding:6px 8px;background:#f8fafc}
  .pill .l{font-size:9px;color:#64748b}.pill .v{font-size:14px;font-weight:800}
  .indigo .v{color:#4f46e5}.emerald .v{color:#059669}.amber .v{color:#d97706}
  .red .v{color:#dc2626}.teal .v{color:#0d9488}.rose .v{color:#e11d48}.violet .v{color:#7c3aed}
  table{width:100%;border-collapse:collapse}
  th{background:#4f46e5;color:#fff;padding:5px 7px;font-size:10px;text-align:left;white-space:nowrap}
  td{padding:4px 7px;border-bottom:1px solid #e2e8f0;font-size:10px;white-space:nowrap}
  tr:nth-child(even) td{background:#f8fafc}
  .s-active{color:#059669;font-weight:700}.s-suspended{color:#d97706;font-weight:700}.s-expired{color:#dc2626;font-weight:700}
  .footer{margin-top:14px;border-top:1px solid #e2e8f0;padding-top:6px;display:flex;justify-content:space-between;font-size:9px;color:#94a3b8}
  @media print{body{padding:8mm}@page{margin:8mm;size:A4 landscape}tr{page-break-inside:avoid}}
</style></head><body>
<div class="header">
  <div><h1>কাস্টমার লিস্ট</h1>
    <div class="sub">রেসেলার: <b>${session?.name}</b> &nbsp;|&nbsp; ${session?.email} &nbsp;|&nbsp; ${session?.phone}</div>
    <div class="sub">তারিখ: ${dateStr}</div>
  </div>
  <div class="co">MYSOFTBD NET<br><span style="font-size:10px;color:#64748b;font-weight:400">হটলাইন: 01717-366366</span></div>
</div>
<div class="summary">
  <div class="pill indigo"><div class="l">মোট</div><div class="v">${myBindings.length}</div></div>
  <div class="pill emerald"><div class="l">সক্রিয়</div><div class="v">${activeCount}</div></div>
  <div class="pill amber"><div class="l">স্থগিত</div><div class="v">${suspendedCount}</div></div>
  <div class="pill red"><div class="l">মেয়াদোত্তীর্ণ</div><div class="v">${expiredCount}</div></div>
  <div class="pill teal"><div class="l">মোট রিচার্জ</div><div class="v">${totalRecharge.toLocaleString()}৳</div></div>
  <div class="pill emerald"><div class="l">পরিশোধিত</div><div class="v">${paidRecharge.toLocaleString()}৳</div></div>
  <div class="pill rose"><div class="l">বকেয়া</div><div class="v">${dueRecharge.toLocaleString()}৳</div></div>
  <div class="pill violet"><div class="l">কমিশন ${commRate}%</div><div class="v">${totalCommission.toLocaleString()}৳</div></div>
</div>
<table><thead><tr>
  <th>#</th><th>আইডি</th><th>ক্লায়েন্ট</th><th>মোবাইল</th><th>জোন</th><th>প্যাকেজ</th>
  <th>পেমেন্ট বিল</th><th>বকেয়া বিল</th><th>পেমেন্ট অপশন</th><th>কালেকশন</th>
  <th>মেয়াদ</th><th>পরবর্তী বিলিং</th><th>স্ট্যাটাস</th>
</tr></thead><tbody>${rows}</tbody></table>
<div class="footer"><span>MYsoftBD — MYSOFTBD NET</span><span>মুদ্রণ: ${dateStr}</span></div>
<script>window.addEventListener("load",()=>setTimeout(()=>window.print(),300));</script>
</body></html>`;
    const w = window.open("", "_blank", "width=1200,height=800");
    if (!w) { toast.error("পপ-আপ ব্লক করা আছে"); return; }
    w.document.write(html); w.document.close();
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">কাস্টমার ম্যানেজমেন্ট</h1>
          <p className="text-sm text-muted-foreground">আপনার অধীনে সকল MAC ক্লায়েন্ট</p>
        </div>
        <Button onClick={handlePrintAll} variant="outline" className="gap-2 border-indigo-300 text-indigo-700 hover:bg-indigo-50 shrink-0">
          <Printer className="h-4 w-4" /> প্রিন্ট লিস্ট
        </Button>
      </div>

      {/* Summary bar */}
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
        <SummaryPill label="মোট"              value={toBn(myBindings.length)}   color="indigo"  />
        <SummaryPill label="সক্রিয়"            value={toBn(activeCount)}         color="emerald" />
        <SummaryPill label="স্থগিত"            value={toBn(suspendedCount)}      color="amber"   />
        <SummaryPill label="মেয়াদোত্তীর্ণ"     value={toBn(expiredCount)}        color="red"     />
        <SummaryPill label="মোট রিচার্জ"       value={bdt(totalRecharge)}        color="teal"    />
        <SummaryPill label="পরিশোধিত"         value={bdt(paidRecharge)}         color="emerald" />
        <SummaryPill label="বকেয়া"            value={bdt(dueRecharge)}          color="rose"    />
        <SummaryPill label={`কমিশন ${commRate}%`} value={bdt(totalCommission)}  color="violet"  />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="খুঁজুন: নাম / আইডি / মোবাইল..." className="pl-8" value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <FilterSelect value={filterZone}   onChange={(v) => { setFilterZone(v);   setPage(1); }} placeholder="সব জোন"       options={zones} />
        <FilterSelect value={filterPkg}    onChange={(v) => { setFilterPkg(v);    setPage(1); }} placeholder="সব প্যাকেজ"   options={pkgs} />
        <FilterSelect value={filterStatus} onChange={(v) => { setFilterStatus(v); setPage(1); }} placeholder="সব স্ট্যাটাস" options={["active", "suspended", "expired"]} labels={STATUS_LABELS} />
        <FilterSelect value={filterAgent}  onChange={(v) => { setFilterAgent(v);  setPage(1); }} placeholder="সব কালেকশন"  options={agents} />
        <p className="text-sm text-muted-foreground ml-auto whitespace-nowrap">{toBn(filtered.length)} রেকর্ড</p>
      </div>

      {/* ── Bulk action toolbar ── appears when rows are selected */}
      {selected.size > 0 && (
        <div className="flex items-center gap-3 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 shadow-sm">
          <span className="text-sm font-semibold text-indigo-700">
            {toBn(selected.size)} জন নির্বাচিত
          </span>
          <div className="flex gap-2 ml-auto flex-wrap">
            <Button size="sm" variant="outline"
              className="gap-1.5 border-indigo-200 text-indigo-700 hover:bg-indigo-100 h-8"
              onClick={() => printMultiple(selectedList)}>
              <Printer className="h-3.5 w-3.5" />
              বিল প্রিন্ট ({toBn(selected.size)})
            </Button>
            <Button size="sm" variant="outline"
              className="gap-1.5 border-emerald-200 text-emerald-700 hover:bg-emerald-100 h-8"
              onClick={() => setDialog({ type: "bulkPay", macs: selectedList })}>
              <CalendarClock className="h-3.5 w-3.5" />
              পেমেন্ট নিন ({toBn(selected.size)})
            </Button>
            <Button size="sm" variant="ghost"
              className="gap-1.5 text-muted-foreground h-8"
              onClick={clearSelection}>
              <X className="h-3.5 w-3.5" />
              বাতিল
            </Button>
          </div>
        </div>
      )}

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table className="min-w-[1150px]">
              <TableHeader>
                <TableRow className="bg-muted/30">
                  {/* Select-all checkbox */}
                  <TableHead className="w-10 pl-4">
                    <button
                      onClick={toggleAll}
                      className="text-muted-foreground hover:text-foreground transition"
                      title={allSelected ? "সব বাতিল করুন" : "সব নির্বাচন করুন"}
                    >
                      {someSelected
                        ? <MinusSquare  className="h-4 w-4 text-indigo-500" />
                        : allSelected
                          ? <CheckSquare2 className="h-4 w-4 text-indigo-600" />
                          : <div className="h-4 w-4 rounded border-2 border-muted-foreground/40" />}
                    </button>
                  </TableHead>
                  <TableHead>গ্রাহক</TableHead>
                  <TableHead>মোবাইল</TableHead>
                  <TableHead>জোন</TableHead>
                  <TableHead>প্যাকেজ</TableHead>
                  <TableHead className="text-right">পেমেন্ট বিল</TableHead>
                  <TableHead className="text-right">বকেয়া বিল</TableHead>
                  <TableHead>পেমেন্ট অপশন</TableHead>
                  <TableHead>কালেকশন</TableHead>
                  <TableHead>মেয়াদ</TableHead>
                  <TableHead>পরবর্তী বিলিং</TableHead>
                  <TableHead>স্ট্যাটাস</TableHead>
                  <TableHead className="text-right">অ্যাকশন</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {slice.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={13} className="text-center py-12 text-muted-foreground">
                      <Wifi className="mx-auto mb-2 h-8 w-8 opacity-30" />
                      কোনো রেকর্ড পাওয়া যায়নি
                    </TableCell>
                  </TableRow>
                )}
                {slice.map((b) => {
                  const isToggling = togglingId === b.id;
                  const isActive   = b.status === "active";
                  const overdue    = b.overdueBill ?? 0;
                  const isChecked  = selected.has(b.id);
                  return (
                    <TableRow
                      key={b.id}
                      className={`hover:bg-muted/20 transition-colors ${isChecked ? "bg-indigo-50/60" : ""}`}
                    >
                      {/* Checkbox */}
                      <TableCell className="pl-4 w-10">
                        <button
                          onClick={() => toggleOne(b.id)}
                          className="text-muted-foreground hover:text-indigo-600 transition"
                          title="নির্বাচন করুন"
                        >
                          {isChecked
                            ? <CheckSquare2 className="h-4 w-4 text-indigo-600" />
                            : <div className="h-4 w-4 rounded border-2 border-muted-foreground/40" />}
                        </button>
                      </TableCell>

                      {/* Customer */}
                      <TableCell>
                        <div className="flex items-center gap-2.5 min-w-[160px]">
                          <div className="grid h-9 w-9 flex-shrink-0 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-sm font-bold text-white">
                            {b.clientName.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-sm leading-tight truncate">{b.clientName}</p>
                            <p className="text-[10px] text-muted-foreground">{b.id}</p>
                            <p className="font-mono text-[10px] text-muted-foreground/70">{b.mac}</p>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell className="text-sm tabular-nums">{b.mobile ?? "—"}</TableCell>
                      <TableCell className="text-sm">{b.zone}</TableCell>
                      <TableCell className="text-sm">{b.pkg}</TableCell>

                      <TableCell className="text-right font-semibold text-sm text-emerald-600">
                        {bdt(b.paymentBill ?? 0)}
                      </TableCell>
                      <TableCell className={`text-right font-semibold text-sm ${overdue > 0 ? "text-rose-600" : "text-emerald-600"}`}>
                        {bdt(overdue)}
                      </TableCell>

                      <TableCell>
                        {b.paymentOption ? (
                          <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-medium ${PAY_OPT_COLORS[b.paymentOption] ?? "bg-slate-100 text-slate-600"}`}>
                            {b.paymentOption}
                          </span>
                        ) : "—"}
                      </TableCell>

                      <TableCell className="text-sm text-muted-foreground">{b.collectionAgent ?? "—"}</TableCell>
                      <TableCell className="text-sm tabular-nums text-muted-foreground">{b.expiry ?? "—"}</TableCell>
                      <TableCell className="text-sm tabular-nums text-muted-foreground">{b.nextBilling ?? "—"}</TableCell>

                      <TableCell>
                        <Badge className={`${STATUS_COLORS[b.status]} border text-xs`}>
                          {STATUS_LABELS[b.status]}
                        </Badge>
                      </TableCell>

                      {/* Actions */}
                      <TableCell className="text-right pr-3">
                        <div className="inline-flex items-center gap-1">
                          <ActionBtn icon={<CalendarClock className="h-3.5 w-3.5" />} title="পেমেন্ট যোগ করুন" color="indigo" onClick={() => setDialog({ type: "pay", mac: b })} />
                          <ActionBtn
                            icon={isToggling
                              ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent inline-block" />
                              : isActive ? <PowerOff className="h-3.5 w-3.5" /> : <Power className="h-3.5 w-3.5" />}
                            title={isActive ? "স্থগিত করুন" : "সক্রিয় করুন"}
                            color={isActive ? "amber" : "emerald"}
                            onClick={() => !isToggling && handleToggle(b)}
                          />
                          <ActionBtn icon={<Printer className="h-3.5 w-3.5" />}  title="ইনভয়েস প্রিন্ট"  color="slate"  onClick={() => printCustomer(b)} />
                          <ActionBtn icon={<Eye    className="h-3.5 w-3.5" />}   title="বিস্তারিত দেখুন" color="blue"   onClick={() => setDialog({ type: "view", mac: b })} />
                          <ActionBtn icon={<Pencil className="h-3.5 w-3.5" />}   title="সম্পাদনা"        color="violet" onClick={() => setDialog({ type: "edit", mac: b })} />
                          <ActionBtn icon={<Trash2 className="h-3.5 w-3.5" />}   title="মুছে ফেলুন"      color="red"    onClick={() => setDialog({ type: "delete", mac: b })} />
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">পৃষ্ঠা {toBn(page)}/{toBn(totalPages)}</p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>
              <ChevronLeft className="h-4 w-4" />আগে
            </Button>
            <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>
              পরে<ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Dialogs */}
      {dialog?.type === "pay"     && <PaymentDialog  resellerId={myId} mac={dialog.mac}   onClose={() => setDialog(null)} />}
      {dialog?.type === "view"    && <ViewDialog      mac={dialog.mac}                      onClose={() => setDialog(null)} />}
      {dialog?.type === "edit"    && <EditDialog      mac={dialog.mac}                      onClose={() => setDialog(null)} />}
      {dialog?.type === "delete"  && <DeleteConfirm   mac={dialog.mac} onConfirm={() => handleDelete(dialog.mac)} onClose={() => setDialog(null)} />}
      {dialog?.type === "bulkPay" && (
        <BulkPayDialog
          resellerId={myId}
          macs={dialog.macs}
          onClose={() => { setDialog(null); clearSelection(); }}
        />
      )}
    </div>
  );
}

// ─── Action button ────────────────────────────────────────────────────────────

const ACTION_COLORS: Record<string, string> = {
  indigo:  "border-indigo-200 bg-indigo-50 text-indigo-600 hover:bg-indigo-100",
  amber:   "border-amber-200 bg-amber-50 text-amber-600 hover:bg-amber-100",
  emerald: "border-emerald-200 bg-emerald-50 text-emerald-600 hover:bg-emerald-100",
  slate:   "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100",
  blue:    "border-blue-200 bg-blue-50 text-blue-600 hover:bg-blue-100",
  violet:  "border-violet-200 bg-violet-50 text-violet-600 hover:bg-violet-100",
  red:     "border-red-200 bg-red-50 text-red-500 hover:bg-red-100",
};
function ActionBtn({ icon, title, color, onClick }: { icon: React.ReactNode; title: string; color: string; onClick: () => void }) {
  return (
    <button onClick={onClick} title={title}
      className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border transition ${ACTION_COLORS[color] ?? ACTION_COLORS.slate}`}>
      {icon}
    </button>
  );
}

// ─── Filter Select ────────────────────────────────────────────────────────────

function FilterSelect({ value, onChange, placeholder, options, labels }: {
  value: string; onChange: (v: string) => void; placeholder: string; options: string[]; labels?: Record<string, string>;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-36"><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent>
        <SelectItem value="all">{placeholder}</SelectItem>
        {options.map((o) => <SelectItem key={o} value={o}>{labels?.[o] ?? o}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

// ─── Payment Dialog (single) ──────────────────────────────────────────────────

function PaymentDialog({ resellerId, mac, onClose }: { resellerId: number; mac: MacBinding; onClose: () => void }) {
  const today = new Date();
  const currentMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  const [amount, setAmount] = useState(String(mac.overdueBill && mac.overdueBill > 0 ? mac.overdueBill : ""));
  const [month,  setMonth]  = useState(currentMonth);
  const [note,   setNote]   = useState("");
  const [status, setStatus] = useState<"paid" | "due" | "partial">("paid");
  const [saving, setSaving] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!amt || amt <= 0) { toast.error("সঠিক পরিমাণ দিন"); return; }
    setSaving(true);
    setTimeout(() => {
      addRecharge({ resellerId, amount: amt, month, paidAt: status === "paid" ? today.toISOString().slice(0, 10) : "", note: note || `${mac.clientName} — রিচার্জ`, status });
      if (status === "paid") updateMacBinding(mac.id, { overdueBill: Math.max(0, (mac.overdueBill ?? 0) - amt), paymentBill: amt });
      toast.success(`${mac.clientName}-এর জন্য ${bdt(amt)} রিচার্জ যোগ হয়েছে`);
      setSaving(false); onClose();
    }, 500);
  };

  return (
    <Modal title="পেমেন্ট যোগ করুন" subtitle={mac.clientName} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="মাস"><Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} required /></Field>
        <Field label="পরিমাণ (টাকা)">
          <Input type="number" min="1" placeholder="যেমন: ৫০০" value={amount} onChange={(e) => setAmount(e.target.value)} required />
          {(mac.overdueBill ?? 0) > 0 && <p className="text-xs text-rose-500 mt-1">বকেয়া: {bdt(mac.overdueBill!)}</p>}
        </Field>
        <Field label="স্ট্যাটাস">
          <Select value={status} onValueChange={(v) => setStatus(v as "paid" | "due" | "partial")}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="paid">পরিশোধিত</SelectItem>
              <SelectItem value="due">বকেয়া</SelectItem>
              <SelectItem value="partial">আংশিক</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field label="নোট (ঐচ্ছিক)"><Input placeholder="বিস্তারিত..." value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <ModalFooter onClose={onClose} saving={saving} label="সংরক্ষণ" />
      </form>
    </Modal>
  );
}

// ─── Bulk Pay Dialog ──────────────────────────────────────────────────────────

function BulkPayDialog({ resellerId, macs, onClose }: { resellerId: number; macs: MacBinding[]; onClose: () => void }) {
  const today = new Date();
  const currentMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  const [month,  setMonth]  = useState(currentMonth);
  const [status, setStatus] = useState<"paid" | "due" | "partial">("paid");
  const [note,   setNote]   = useState("বাল্ক পেমেন্ট");
  const [saving, setSaving] = useState(false);

  const totalDue = macs.reduce((s, b) => s + (b.overdueBill ?? 0), 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setTimeout(() => {
      macs.forEach((b) => {
        const amt = b.overdueBill ?? 0;
        if (amt <= 0 && status === "paid") return;
        const billAmt = amt > 0 ? amt : (b.paymentBill ?? 0);
        if (billAmt <= 0) return;
        addRecharge({
          resellerId, amount: billAmt, month,
          paidAt: status === "paid" ? today.toISOString().slice(0, 10) : "",
          note: `${note} — ${b.clientName}`, status,
        });
        if (status === "paid" && (b.overdueBill ?? 0) > 0) {
          updateMacBinding(b.id, { overdueBill: 0, paymentBill: billAmt });
        }
      });
      toast.success(`${toBn(macs.length)} জনের পেমেন্ট রেকর্ড যোগ হয়েছে`);
      setSaving(false); onClose();
    }, 600);
  };

  return (
    <Modal title={`বাল্ক পেমেন্ট (${toBn(macs.length)} জন)`} onClose={onClose}>
      <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 space-y-1 max-h-40 overflow-y-auto">
        {macs.map((b) => (
          <div key={b.id} className="flex items-center justify-between text-sm">
            <span className="font-medium truncate">{b.clientName}</span>
            <span className={`font-semibold text-xs ${(b.overdueBill ?? 0) > 0 ? "text-rose-600" : "text-muted-foreground"}`}>
              বকেয়া: {bdt(b.overdueBill ?? 0)}
            </span>
          </div>
        ))}
      </div>
      {totalDue > 0 && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700">
          মোট বকেয়া: {bdt(totalDue)}
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-3 pt-1">
        <Field label="মাস"><Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} required /></Field>
        <Field label="স্ট্যাটাস">
          <Select value={status} onValueChange={(v) => setStatus(v as "paid" | "due" | "partial")}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="paid">পরিশোধিত</SelectItem>
              <SelectItem value="due">বকেয়া</SelectItem>
              <SelectItem value="partial">আংশিক</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field label="নোট"><Input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <p className="text-xs text-muted-foreground">প্রতিটি কাস্টমারের বকেয়া বিল পরিমাণ অনুযায়ী আলাদা রেকর্ড যোগ হবে।</p>
        <ModalFooter onClose={onClose} saving={saving} label={`${toBn(macs.length)} জনের পেমেন্ট নিন`} />
      </form>
    </Modal>
  );
}

// ─── View Dialog ──────────────────────────────────────────────────────────────

function ViewDialog({ mac: b, onClose }: { mac: MacBinding; onClose: () => void }) {
  const overdue = b.overdueBill ?? 0;
  return (
    <Modal title="কাস্টমার বিস্তারিত" subtitle={b.clientName} onClose={onClose}>
      <div className="grid grid-cols-2 gap-3">
        <InfoRow label="আইডি"          value={b.id} />
        <InfoRow label="MAC ঠিকানা"    value={b.mac} mono />
        <InfoRow label="মোবাইল"        value={b.mobile ?? "—"} />
        <InfoRow label="জোন"           value={b.zone} />
        <InfoRow label="প্যাকেজ"       value={b.pkg} />
        <InfoRow label="ব্যান্ডউইথ"   value={`${b.bandwidthDown}↓/${b.bandwidthUp}↑ Mbps`} />
        <InfoRow label="পেমেন্ট বিল"   value={bdt(b.paymentBill ?? 0)} green />
        <InfoRow label="বকেয়া বিল"    value={bdt(overdue)} red={overdue > 0} />
        <InfoRow label="পেমেন্ট অপশন" value={b.paymentOption ?? "—"} />
        <InfoRow label="কালেকশন"      value={b.collectionAgent ?? "—"} />
        <InfoRow label="মেয়াদ"        value={b.expiry ?? "—"} />
        <InfoRow label="পরবর্তী বিলিং" value={b.nextBilling ?? "—"} />
        <InfoRow label="যোগ তারিখ"    value={b.createdAt} />
        <div className="col-span-2 flex items-center gap-2 rounded-xl border border-border bg-muted/30 px-3 py-2">
          <span className="text-xs text-muted-foreground">স্ট্যাটাস:</span>
          <Badge className={`${STATUS_COLORS[b.status]} border text-xs`}>{STATUS_LABELS[b.status]}</Badge>
        </div>
      </div>
      <div className="pt-2">
        <Button onClick={onClose} variant="outline" className="w-full">বন্ধ করুন</Button>
      </div>
    </Modal>
  );
}

// ─── Edit Dialog ──────────────────────────────────────────────────────────────

function EditDialog({ mac, onClose }: { mac: MacBinding; onClose: () => void }) {
  const [mobile,          setMobile]          = useState(mac.mobile ?? "");
  const [paymentOption,   setPaymentOption]   = useState(mac.paymentOption ?? "নগদ");
  const [collectionAgent, setCollectionAgent] = useState(mac.collectionAgent ?? "");
  const [expiry,          setExpiry]          = useState(mac.expiry ?? "");
  const [nextBilling,     setNextBilling]     = useState(mac.nextBilling ?? "");
  const [paymentBill,     setPaymentBill]     = useState(String(mac.paymentBill ?? ""));
  const [overdueBill,     setOverdueBill]     = useState(String(mac.overdueBill ?? ""));
  const [saving,          setSaving]          = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setTimeout(() => {
      updateMacBinding(mac.id, {
        mobile, paymentOption, collectionAgent, expiry, nextBilling,
        paymentBill: Number(paymentBill) || 0,
        overdueBill: Number(overdueBill) || 0,
      });
      toast.success(`${mac.clientName} — আপডেট হয়েছে`);
      setSaving(false); onClose();
    }, 400);
  };

  return (
    <Modal title="তথ্য সম্পাদনা" subtitle={mac.clientName} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        <Field label="মোবাইল"><Input value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="01xxxxxxxxx" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="পেমেন্ট বিল (৳)"><Input type="number" min="0" value={paymentBill} onChange={(e) => setPaymentBill(e.target.value)} /></Field>
          <Field label="বকেয়া বিল (৳)"><Input type="number" min="0" value={overdueBill} onChange={(e) => setOverdueBill(e.target.value)} /></Field>
        </div>
        <Field label="পেমেন্ট অপশন">
          <Select value={paymentOption} onValueChange={setPaymentOption}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{PAY_OPTIONS.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
        <Field label="কালেকশন এজেন্ট"><Input value={collectionAgent} onChange={(e) => setCollectionAgent(e.target.value)} placeholder="এজেন্টের নাম" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="মেয়াদ"><Input type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} /></Field>
          <Field label="পরবর্তী বিলিং"><Input type="date" value={nextBilling} onChange={(e) => setNextBilling(e.target.value)} /></Field>
        </div>
        <ModalFooter onClose={onClose} saving={saving} label="আপডেট করুন" />
      </form>
    </Modal>
  );
}

// ─── Delete Confirm ───────────────────────────────────────────────────────────

function DeleteConfirm({ mac, onConfirm, onClose }: { mac: MacBinding; onConfirm: () => void; onClose: () => void }) {
  return (
    <Modal title="মুছে ফেলার নিশ্চিতকরণ" onClose={onClose}>
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
        <strong>{mac.clientName}</strong> ({mac.id}) — এই রেকর্ডটি স্থায়ীভাবে মুছে ফেলা হবে।
      </div>
      <div className="flex gap-2 pt-2">
        <Button variant="outline" className="flex-1" onClick={onClose}>বাতিল</Button>
        <Button className="flex-1 bg-rose-600 hover:bg-rose-700 text-white" onClick={onConfirm}>
          <Trash2 className="h-4 w-4 mr-1.5" /> মুছে ফেলুন
        </Button>
      </div>
    </Modal>
  );
}

// ─── Shared primitives ────────────────────────────────────────────────────────

function Modal({ title, subtitle, onClose, children }: { title: string; subtitle?: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card shadow-xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between border-b border-border px-5 py-4 shrink-0">
          <div>
            <h2 className="font-semibold">{title}</h2>
            {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-accent"><X className="h-4 w-4" /></button>
        </div>
        <div className="overflow-y-auto p-5 space-y-3">{children}</div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      {children}
    </div>
  );
}

function ModalFooter({ onClose, saving, label }: { onClose: () => void; saving: boolean; label: string }) {
  return (
    <div className="flex gap-2 pt-1">
      <Button type="button" variant="outline" className="flex-1" onClick={onClose}>বাতিল</Button>
      <Button type="submit" disabled={saving} className="flex-1 gap-1.5">
        {saving ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <Check className="h-4 w-4" />}
        {label}
      </Button>
    </div>
  );
}

function InfoRow({ label, value, mono, green, red }: { label: string; value: string; mono?: boolean; green?: boolean; red?: boolean }) {
  return (
    <div className="rounded-xl border border-border bg-muted/30 px-3 py-2">
      <p className="text-[10px] text-muted-foreground uppercase tracking-wide">{label}</p>
      <p className={`text-sm font-semibold mt-0.5 ${mono ? "font-mono text-xs" : ""} ${green ? "text-emerald-600" : ""} ${red ? "text-rose-600" : ""}`}>{value}</p>
    </div>
  );
}

function SummaryPill({ label, value, color }: { label: string; value: string; color: string }) {
  const cls: Record<string, string> = {
    indigo:  "border-indigo-200 bg-indigo-50 text-indigo-700",
    emerald: "border-emerald-200 bg-emerald-50 text-emerald-700",
    amber:   "border-amber-200 bg-amber-50 text-amber-700",
    red:     "border-red-200 bg-red-50 text-red-700",
    teal:    "border-teal-200 bg-teal-50 text-teal-700",
    rose:    "border-rose-200 bg-rose-50 text-rose-700",
    violet:  "border-violet-200 bg-violet-50 text-violet-700",
  };
  return (
    <div className={`rounded-xl border p-3 ${cls[color] ?? cls.indigo}`}>
      <p className="text-[10px] font-medium opacity-75 leading-tight truncate">{label}</p>
      <p className="text-base font-bold mt-0.5 leading-none">{value}</p>
    </div>
  );
}
