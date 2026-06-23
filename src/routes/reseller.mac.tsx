import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import {
  Search, Wifi, ChevronLeft, ChevronRight,
  Power, PowerOff, DollarSign, X, Check, Printer,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { useMacBindings, useRecharges, useCommissionConfigs, addRecharge, updateMacBinding } from "@/lib/use-mac-reseller";
import { useResellerSession } from "@/lib/use-reseller-auth";
import { toBn, bdt } from "@/lib/isp-data";
import { toast } from "sonner";

export const Route = createFileRoute("/reseller/mac")({
  component: ResellerMacPage,
});

const PAGE_SIZE = 15;
const STATUS_COLORS: Record<string, string> = {
  active: "bg-emerald-500/15 text-emerald-700",
  suspended: "bg-amber-100 text-amber-700",
  expired: "bg-red-100 text-red-700",
};
const STATUS_LABELS: Record<string, string> = {
  active: "সক্রিয়", suspended: "স্থগিত", expired: "মেয়াদোত্তীর্ণ",
};
const RECHARGE_STATUS_LABELS: Record<string, string> = {
  paid: "পরিশোধিত", due: "বকেয়া", partial: "আংশিক",
};

type PayDialog = { macId: string; clientName: string } | null;

function ResellerMacPage() {
  const session = useResellerSession();
  const allBindings = useMacBindings();
  const allRecharges = useRecharges();
  const commissions = useCommissionConfigs();
  const myId = session?.id ?? -1;

  const myBindings = useMemo(() => allBindings.filter((b) => b.resellerId === myId), [allBindings, myId]);
  const myRecharges = useMemo(() => allRecharges.filter((r) => r.resellerId === myId), [allRecharges, myId]);
  const commRate = commissions.find((c) => c.resellerId === myId)?.rate ?? 0;

  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [payDialog, setPayDialog] = useState<PayDialog>(null);

  const filtered = useMemo(() => myBindings.filter((b) =>
    (filterStatus === "all" || b.status === filterStatus) &&
    (b.clientName.toLowerCase().includes(search.toLowerCase()) ||
      b.mac.toLowerCase().includes(search.toLowerCase()) ||
      b.zone.includes(search))
  ), [myBindings, search, filterStatus]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE) || 1;
  const slice = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const activeCount   = myBindings.filter((b) => b.status === "active").length;
  const suspendedCount = myBindings.filter((b) => b.status === "suspended").length;
  const expiredCount  = myBindings.filter((b) => b.status === "expired").length;

  const totalRecharge  = myRecharges.reduce((s, r) => s + r.amount, 0);
  const paidRecharge   = myRecharges.filter((r) => r.status === "paid").reduce((s, r) => s + r.amount, 0);
  const dueRecharge    = myRecharges.filter((r) => r.status !== "paid").reduce((s, r) => s + r.amount, 0);
  const totalCommission = Math.round(totalRecharge * commRate / 100);

  const handleToggle = (id: string, current: string, name: string) => {
    const next = current === "active" ? "suspended" : "active";
    setTogglingId(id);
    setTimeout(() => {
      updateMacBinding(id, { status: next });
      setTogglingId(null);
      toast.success(`${name} — ${next === "active" ? "সক্রিয়" : "স্থগিত"} করা হয়েছে`);
    }, 500);
  };

  // ── Print ─────────────────────────────────────────────────────────────────
  const handlePrint = () => {
    const dateStr = new Date().toLocaleDateString("bn-BD", { year: "numeric", month: "long", day: "numeric" });
    const timeStr = new Date().toLocaleTimeString("bn-BD");

    const macRows = myBindings.map((b, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>${b.id}</td>
        <td>${b.clientName}</td>
        <td style="font-family:monospace;font-size:11px">${b.mac}</td>
        <td>${b.zone}</td>
        <td>${b.pkg}</td>
        <td>${b.bandwidthDown}↓/${b.bandwidthUp}↑ M</td>
        <td>${b.createdAt}</td>
        <td class="status-${b.status}">${STATUS_LABELS[b.status] ?? b.status}</td>
      </tr>`).join("");

    const rechargeRows = myRecharges.map((r, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>${r.id}</td>
        <td>${r.month}</td>
        <td style="text-align:right">${r.amount.toLocaleString("en-US")} ৳</td>
        <td style="text-align:right">${Math.round(r.amount * commRate / 100).toLocaleString("en-US")} ৳</td>
        <td>${r.paidAt || "—"}</td>
        <td>${r.note || "—"}</td>
        <td class="status-${r.status}">${RECHARGE_STATUS_LABELS[r.status] ?? r.status}</td>
      </tr>`).join("");

    const html = `<!DOCTYPE html>
<html lang="bn">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>রেসেলার কাস্টমার রিপোর্ট — ${session?.name}</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:"SolaimanLipi","Noto Sans Bengali",Arial,sans-serif;font-size:12px;color:#1a1a2e;background:#fff;padding:14mm}
  h1{font-size:22px;font-weight:800;color:#4f46e5}
  .sub{font-size:11px;color:#64748b;margin-top:2px}
  .header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #4f46e5;padding-bottom:10px;margin-bottom:14px}
  .company{font-size:13px;font-weight:700;color:#1e293b}
  .meta{font-size:10px;color:#64748b;text-align:right}

  /* Summary grid */
  .summary{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:16px}
  .card{border:1px solid #e2e8f0;border-radius:8px;padding:10px 12px;background:#f8fafc}
  .card .lbl{font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:.5px}
  .card .val{font-size:18px;font-weight:800;margin-top:2px}
  .card.indigo .val{color:#4f46e5}
  .card.emerald .val{color:#059669}
  .card.amber .val{color:#d97706}
  .card.red .val{color:#dc2626}
  .card.violet .val{color:#7c3aed}
  .card.teal .val{color:#0d9488}
  .card.rose .val{color:#e11d48}
  .card.slate .val{color:#475569}

  /* Section heading */
  h2{font-size:13px;font-weight:700;color:#4f46e5;border-bottom:1px solid #e2e8f0;padding-bottom:4px;margin:16px 0 8px}

  /* Tables */
  table{width:100%;border-collapse:collapse;font-size:11px}
  th{background:#4f46e5;color:#fff;padding:6px 8px;text-align:left;font-weight:600}
  td{padding:5px 8px;border-bottom:1px solid #e2e8f0}
  tr:nth-child(even) td{background:#f8fafc}
  tr:last-child td{border-bottom:none}
  td:first-child,th:first-child{width:30px;text-align:center}

  /* Status colours */
  .status-active{color:#059669;font-weight:600}
  .status-suspended{color:#d97706;font-weight:600}
  .status-expired{color:#dc2626;font-weight:600}
  .status-paid{color:#059669;font-weight:600}
  .status-due{color:#dc2626;font-weight:600}
  .status-partial{color:#2563eb;font-weight:600}

  .totals-row td{font-weight:700;background:#ede9fe;border-top:2px solid #4f46e5}

  .footer{margin-top:20px;border-top:1px solid #e2e8f0;padding-top:8px;display:flex;justify-content:space-between;font-size:10px;color:#94a3b8}
  @media print{
    body{padding:10mm}
    @page{margin:10mm;size:A4 landscape}
    h2{page-break-before:auto}
    table{page-break-inside:auto}
    tr{page-break-inside:avoid}
  }
</style>
</head>
<body>

<div class="header">
  <div>
    <h1>রেসেলার কাস্টমার রিপোর্ট</h1>
    <div class="sub">রেসেলার: <strong>${session?.name}</strong> &nbsp;|&nbsp; ${session?.email} &nbsp;|&nbsp; ${session?.phone}</div>
    <div class="sub">তারিখ: ${dateStr} &nbsp;|&nbsp; সময়: ${timeStr}</div>
  </div>
  <div style="text-align:right">
    <div class="company">MYSOFTBD NET</div>
    <div class="meta">হটলাইন: 01717-366366</div>
    <div class="meta">www.mysoftbd.com</div>
  </div>
</div>

<!-- Summary -->
<div class="summary">
  <div class="card indigo"><div class="lbl">মোট MAC</div><div class="val">${myBindings.length}</div></div>
  <div class="card emerald"><div class="lbl">সক্রিয়</div><div class="val">${activeCount}</div></div>
  <div class="card amber"><div class="lbl">স্থগিত</div><div class="val">${suspendedCount}</div></div>
  <div class="card red"><div class="lbl">মেয়াদোত্তীর্ণ</div><div class="val">${expiredCount}</div></div>
  <div class="card teal"><div class="lbl">মোট রিচার্জ</div><div class="val">${totalRecharge.toLocaleString("en-US")} ৳</div></div>
  <div class="card emerald"><div class="lbl">পরিশোধিত</div><div class="val">${paidRecharge.toLocaleString("en-US")} ৳</div></div>
  <div class="card rose"><div class="lbl">বকেয়া</div><div class="val">${dueRecharge.toLocaleString("en-US")} ৳</div></div>
  <div class="card violet"><div class="lbl">কমিশন (${commRate}%)</div><div class="val">${totalCommission.toLocaleString("en-US")} ৳</div></div>
</div>

<!-- MAC Binding Table -->
<h2>কাস্টমার MAC বাইন্ডিং তালিকা (মোট: ${myBindings.length} জন)</h2>
<table>
  <thead>
    <tr>
      <th>#</th>
      <th>আইডি</th>
      <th>ক্লায়েন্ট নাম</th>
      <th>MAC ঠিকানা</th>
      <th>জোন</th>
      <th>প্যাকেজ</th>
      <th>ব্যান্ডউইথ</th>
      <th>যোগ তারিখ</th>
      <th>স্ট্যাটাস</th>
    </tr>
  </thead>
  <tbody>
    ${macRows || '<tr><td colspan="9" style="text-align:center;padding:16px;color:#94a3b8">কোনো রেকর্ড নেই</td></tr>'}
  </tbody>
</table>

<!-- Recharge Table -->
<h2>রিচার্জ ইতিহাস (মোট: ${myRecharges.length} টি)</h2>
<table>
  <thead>
    <tr>
      <th>#</th>
      <th>আইডি</th>
      <th>মাস</th>
      <th style="text-align:right">পরিমাণ</th>
      <th style="text-align:right">কমিশন</th>
      <th>পেমেন্ট তারিখ</th>
      <th>নোট</th>
      <th>স্ট্যাটাস</th>
    </tr>
  </thead>
  <tbody>
    ${rechargeRows || '<tr><td colspan="8" style="text-align:center;padding:16px;color:#94a3b8">কোনো রেকর্ড নেই</td></tr>'}
    <tr class="totals-row">
      <td colspan="3" style="text-align:right">সর্বমোট:</td>
      <td style="text-align:right">${totalRecharge.toLocaleString("en-US")} ৳</td>
      <td style="text-align:right">${totalCommission.toLocaleString("en-US")} ৳</td>
      <td colspan="3"></td>
    </tr>
  </tbody>
</table>

<div class="footer">
  <span>MYsoftBD — Powered by MYSOFTBD NET</span>
  <span>মুদ্রণ তারিখ: ${dateStr}, ${timeStr}</span>
</div>

<script>window.addEventListener("load", () => setTimeout(() => window.print(), 300));</script>
</body>
</html>`;

    const win = window.open("", "_blank", "width=1100,height=800");
    if (!win) { toast.error("পপ-আপ ব্লক করা হয়েছে। ব্রাউজারে পপ-আপ অনুমতি দিন।"); return; }
    win.document.write(html);
    win.document.close();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">MAC বাইন্ডিং</h1>
          <p className="text-sm text-muted-foreground">আপনার অধীনে সকল MAC ঠিকানা</p>
        </div>
        <Button onClick={handlePrint} variant="outline" className="gap-2 border-indigo-300 text-indigo-700 hover:bg-indigo-50 shrink-0">
          <Printer className="h-4 w-4" />
          প্রিন্ট রিপোর্ট
        </Button>
      </div>

      {/* Summary pills */}
      <div className="grid gap-3 sm:grid-cols-4 lg:grid-cols-8">
        <SummaryPill label="মোট MAC"       value={toBn(myBindings.length)}   color="indigo" />
        <SummaryPill label="সক্রিয়"         value={toBn(activeCount)}         color="emerald" />
        <SummaryPill label="স্থগিত"         value={toBn(suspendedCount)}      color="amber" />
        <SummaryPill label="মেয়াদোত্তীর্ণ"   value={toBn(expiredCount)}        color="red" />
        <SummaryPill label="মোট রিচার্জ"    value={bdt(totalRecharge)}        color="teal" />
        <SummaryPill label="পরিশোধিত"      value={bdt(paidRecharge)}         color="emerald" />
        <SummaryPill label="বকেয়া"         value={bdt(dueRecharge)}          color="rose" />
        <SummaryPill label={`কমিশন (${commRate}%)`} value={bdt(totalCommission)} color="violet" />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-center justify-between">
        <div className="flex gap-2 flex-wrap">
          <div className="relative w-56">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="ক্লায়েন্ট, MAC, জোন..."
              className="pl-8"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </div>
          <Select value={filterStatus} onValueChange={(v) => { setFilterStatus(v); setPage(1); }}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">সব স্ট্যাটাস</SelectItem>
              <SelectItem value="active">সক্রিয়</SelectItem>
              <SelectItem value="suspended">স্থগিত</SelectItem>
              <SelectItem value="expired">মেয়াদোত্তীর্ণ</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <p className="text-sm text-muted-foreground">{toBn(filtered.length)} রেকর্ড</p>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>আইডি</TableHead>
                <TableHead>MAC ঠিকানা</TableHead>
                <TableHead>ক্লায়েন্ট নাম</TableHead>
                <TableHead>জোন</TableHead>
                <TableHead>প্যাকেজ</TableHead>
                <TableHead>ব্যান্ডউইথ</TableHead>
                <TableHead>যোগ তারিখ</TableHead>
                <TableHead>স্ট্যাটাস</TableHead>
                <TableHead className="text-right">অ্যাকশন</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {slice.length === 0 && (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-12 text-muted-foreground">
                    <Wifi className="mx-auto mb-2 h-8 w-8 opacity-30" />
                    কোনো MAC বাইন্ডিং নেই
                  </TableCell>
                </TableRow>
              )}
              {slice.map((b) => {
                const isToggling = togglingId === b.id;
                const isActive = b.status === "active";
                return (
                  <TableRow key={b.id}>
                    <TableCell className="font-mono text-xs text-muted-foreground">{b.id}</TableCell>
                    <TableCell className="font-mono text-sm font-semibold">{b.mac}</TableCell>
                    <TableCell className="font-medium">{b.clientName}</TableCell>
                    <TableCell>{b.zone}</TableCell>
                    <TableCell>{b.pkg}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{toBn(b.bandwidthDown)}↓/{toBn(b.bandwidthUp)}↑ M</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{b.createdAt}</TableCell>
                    <TableCell>
                      <Badge className={STATUS_COLORS[b.status]}>{STATUS_LABELS[b.status]}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          disabled={isToggling}
                          onClick={() => handleToggle(b.id, b.status, b.clientName)}
                          title={isActive ? "স্থগিত করুন" : "সক্রিয় করুন"}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition disabled:opacity-50 ${
                            isActive
                              ? "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                              : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          }`}
                        >
                          {isToggling
                            ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
                            : isActive
                              ? <PowerOff className="h-3 w-3" />
                              : <Power className="h-3 w-3" />
                          }
                          {isActive ? "স্থগিত" : "সক্রিয়"}
                        </button>
                        <button
                          onClick={() => setPayDialog({ macId: b.id, clientName: b.clientName })}
                          title="রিচার্জ/পেমেন্ট যোগ করুন"
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100"
                        >
                          <DollarSign className="h-3 w-3" />
                          পেমেন্ট
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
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

      {/* Payment dialog */}
      {payDialog && (
        <PaymentDialog
          resellerId={myId}
          clientName={payDialog.clientName}
          onClose={() => setPayDialog(null)}
        />
      )}
    </div>
  );
}

// ─── Payment Dialog ──────────────────────────────────────────────────────────

function PaymentDialog({ resellerId, clientName, onClose }: {
  resellerId: number; clientName: string; onClose: () => void;
}) {
  const today = new Date();
  const currentMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  const [amount, setAmount]   = useState("");
  const [month, setMonth]     = useState(currentMonth);
  const [note, setNote]       = useState("");
  const [status, setStatus]   = useState<"paid" | "due" | "partial">("paid");
  const [saving, setSaving]   = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!amt || amt <= 0) { toast.error("সঠিক পরিমাণ দিন"); return; }
    setSaving(true);
    setTimeout(() => {
      addRecharge({
        resellerId,
        amount: amt,
        month,
        paidAt: status === "paid" ? today.toISOString().slice(0, 10) : "",
        note: note || `${clientName} — রিচার্জ`,
        status,
      });
      toast.success(`${clientName}-এর জন্য ${bdt(amt)} রিচার্জ যোগ হয়েছে`);
      setSaving(false);
      onClose();
    }, 500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <h2 className="font-semibold">পেমেন্ট যোগ করুন</h2>
            <p className="text-xs text-muted-foreground mt-0.5">{clientName}</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-accent">
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">মাস</label>
            <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} required />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">পরিমাণ (টাকা)</label>
            <Input type="number" min="1" placeholder="যেমন: ৫০০" value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">স্ট্যাটাস</label>
            <Select value={status} onValueChange={(v) => setStatus(v as "paid" | "due" | "partial")}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="paid">পরিশোধিত</SelectItem>
                <SelectItem value="due">বকেয়া</SelectItem>
                <SelectItem value="partial">আংশিক</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">নোট (ঐচ্ছিক)</label>
            <Input placeholder="বিস্তারিত..." value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div className="flex gap-2 pt-1">
            <Button type="button" variant="outline" className="flex-1" onClick={onClose}>বাতিল</Button>
            <Button type="submit" disabled={saving} className="flex-1 gap-1.5">
              {saving
                ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                : <Check className="h-4 w-4" />}
              সংরক্ষণ
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Summary Pill ─────────────────────────────────────────────────────────────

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
      <p className="text-[10px] font-medium opacity-75 leading-tight">{label}</p>
      <p className="text-lg font-bold mt-0.5 leading-none">{value}</p>
    </div>
  );
}
