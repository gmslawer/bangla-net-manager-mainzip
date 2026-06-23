import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/module-shell";
import { bills as seedBills, bdt, stats, type Bill } from "@/lib/isp-data";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Plus, Download, Printer, FileText, Receipt, Search, Filter, CalendarClock,
  TrendingUp, Wallet, AlertCircle, CheckCircle2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  CollectionExpenseAreaChart, StatusDonutChart,
  type MonthlyPoint, type PieSlice,
} from "@/components/charts";
import { Checkbox } from "@/components/ui/checkbox";
import { useDropdownLists } from "@/lib/use-dropdown-lists";

export const Route = createFileRoute("/admin/billing")({ component: Page });

// Bengali digit → English to parse "১/১২/২০২৬"
const bnToEnDigits = (s: string) => s.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)));
const parseBnDate = (s: string) => {
  const [d, m, y] = bnToEnDigits(s).split("/").map(Number);
  return new Date(y || 0, (m || 1) - 1, d || 1);
};

function Page() {
  const { employees } = useDropdownLists();
  const FALLBACK_COLLECTORS = ["রফিক মিয়া", "সাজ্জাদ হোসেন", "জামাল উদ্দিন", "করিম শেখ", "সোহেল রানা"];
  const COLLECTORS = employees && employees.length > 0 ? employees : FALLBACK_COLLECTORS;

  // Bills enriched with deterministic collector name
  const bills: (Bill & { collector: string })[] = useMemo(
    () => seedBills.map((b, i) => ({ ...b, collector: COLLECTORS[i % COLLECTORS.length] })),
    [seedBills, COLLECTORS.join("|")]
  );

  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [collectorFilter, setCollectorFilter] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [pageSize, setPageSize] = useState(100);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const filtered = useMemo(() => bills.filter((b) => {
    if (statusFilter !== "all" && b.status !== statusFilter) return false;
    if (collectorFilter !== "all" && b.collector !== collectorFilter) return false;
    if (q && !(b.name.includes(q) || b.id.toLowerCase().includes(q.toLowerCase()) || b.cid.toLowerCase().includes(q.toLowerCase()) || b.collector.includes(q))) return false;
    if (dateFrom || dateTo) {
      const d = parseBnDate(b.date);
      if (dateFrom && d < new Date(dateFrom)) return false;
      if (dateTo && d > new Date(dateTo)) return false;
    }
    return true;
  }), [bills, q, statusFilter, collectorFilter, dateFrom, dateTo]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = useMemo(() => filtered.slice((safePage - 1) * pageSize, safePage * pageSize), [filtered, safePage, pageSize]);

  useEffect(() => { setPage(1); }, [q, statusFilter, collectorFilter, dateFrom, dateTo, pageSize]);

  const allPagedSelected = paged.length > 0 && paged.every((b) => selected.has(b.id));
  const toggleAllPaged = () => {
    const next = new Set(selected);
    if (allPagedSelected) paged.forEach((b) => next.delete(b.id));
    else paged.forEach((b) => next.add(b.id));
    setSelected(next);
  };
  const toggleOne = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSelected(next);
  };
  const clearSelection = () => setSelected(new Set());
  const selectedBills = useMemo(() => filtered.filter((b) => selected.has(b.id)), [filtered, selected]);


  // ===== Summary numbers =====
  const summary = useMemo(() => {
    let billed = 0, paid = 0, due = 0, partial = 0, paidCount = 0, dueCount = 0, partialCount = 0;
    for (const b of filtered) {
      billed += b.amount;
      if (b.status === "paid") { paid += b.amount; paidCount++; }
      else if (b.status === "due") { due += b.amount; dueCount++; }
      else { partial += b.amount * 0.5; paid += b.amount * 0.5; partialCount++; }
    }
    const collectionRate = billed > 0 ? Math.round((paid / billed) * 100) : 0;
    return { billed, paid, due, partial, paidCount, dueCount, partialCount, collectionRate };
  }, [filtered]);

  // ===== Status pie =====
  const statusPie: PieSlice[] = useMemo(() => [
    { name: "পরিশোধিত", value: summary.paidCount },
    { name: "আংশিক", value: summary.partialCount },
    { name: "বকেয়া", value: summary.dueCount },
  ].filter((x) => x.value > 0), [summary]);

  // ===== Monthly trend (synthesize last 6 months from current month based on stats) =====
  const monthlyTrend: MonthlyPoint[] = useMemo(() => {
    const months = ["জুলাই", "আগস্ট", "সেপ্ট", "অক্টো", "নভে", "ডিসে"];
    const base = stats.monthCollection;
    return months.map((m, i) => {
      const c = Math.round(base * (0.7 + i * 0.06));
      const e = Math.round(c * (0.45 + (i % 3) * 0.05));
      return { m, c, e };
    });
  }, []);

  const statusLabel = (s: Bill["status"]) => s === "paid" ? "পরিশোধিত" : s === "due" ? "বকেয়া" : "আংশিক";
  const statusClass = (s: Bill["status"]) => s === "paid" ? "bg-emerald-500/15 text-emerald-600" : s === "due" ? "bg-rose-500/15 text-rose-600" : "bg-amber-500/15 text-amber-600";

  // ===== Actions =====
  const exportCsv = (rows = filtered, fname = `invoices-${new Date().toISOString().slice(0, 10)}.csv`) => {
    const header = ["ইনভয়েস", "আইডি", "গ্রাহক", "তারিখ", "পরিমাণ", "স্ট্যাটাস", "কালেকশন কর্মী"];
    const data = rows.map((b) => [b.id, b.cid, b.name, b.date, String(b.amount), statusLabel(b.status), (b as any).collector ?? ""]);
    const csv = [header, ...data].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = fname; a.click();
    URL.revokeObjectURL(url);
    toast.success("CSV ডাউনলোড হয়েছে", { description: `${rows.length} টি ইনভয়েস`, duration: 3000 });
  };

  const buildInvoiceHtml = (rows: (Bill & { collector?: string })[], title: string) => {
    const esc = (s: string) => String(s).replace(/[&<>]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[m]!));
    const tot = rows.reduce((s, b) => s + b.amount, 0);
    const trs = rows.map((b, i) => `<tr><td>${i + 1}</td><td>${esc(b.id)}</td><td>${esc(b.cid)}</td><td>${esc(b.name)}</td><td>${esc(b.date)}</td><td class="r">${b.amount.toLocaleString("bn-BD")}</td><td>${esc(statusLabel(b.status))}</td><td>${esc(b.collector ?? "")}</td></tr>`).join("");
    return `<!doctype html><html lang="bn"><head><meta charset="utf-8"><title>${esc(title)}</title>
      <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;500;600;700&family=Hind+Siliguri:wght@400;600;700&display=swap" rel="stylesheet">
      <style>@page{size:A4;margin:12mm 10mm 16mm 10mm}
      *,*::before,*::after{box-sizing:border-box}
      body{font-family:'Noto Sans Bengali','Hind Siliguri',system-ui,sans-serif;color:#0f172a;margin:0;font-size:11px}
      h2{margin:0 0 2px;font-size:16px}.sub{color:#475569;font-size:10.5px;margin-bottom:8px}
      .hdr{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #0f172a;padding-bottom:6px;margin-bottom:8px}
      table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:10.5px}
      th,td{border:1px solid #cbd5e1;padding:4px 6px;text-align:left;vertical-align:middle;word-wrap:break-word}
      th{background:#e2e8f0;font-weight:700}
      td.r,th.r{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
      tr{page-break-inside:avoid}
      tfoot td{background:#f1f5f9;font-weight:700}
      .pg-foot{position:fixed;left:10mm;right:10mm;bottom:6mm;display:flex;justify-content:space-between;font-size:9.5px;color:#64748b;border-top:1px solid #cbd5e1;padding-top:4px}
      .pg-foot .pn::after{content:"পৃষ্ঠা " counter(page) " / " counter(pages)}
      </style></head><body>
      <div class="hdr"><div><h2>${esc(title)}</h2><div class="sub">মোট ইনভয়েস: ${rows.length.toLocaleString("bn-BD")} | প্রিন্ট: ${new Date().toLocaleString("bn-BD")}</div></div><div style="text-align:right;font-size:10px;color:#475569">সাইজ: A4</div></div>
      <table><colgroup><col style="width:5%"/><col style="width:12%"/><col style="width:11%"/><col style="width:20%"/><col style="width:12%"/><col style="width:12%"/><col style="width:12%"/><col style="width:16%"/></colgroup>
      <thead><tr><th>#</th><th>ইনভয়েস</th><th>আইডি</th><th>গ্রাহক</th><th>তারিখ</th><th class="r">পরিমাণ</th><th>স্ট্যাটাস</th><th>কালেকশন কর্মী</th></tr></thead>
      <tbody>${trs}</tbody>
      <tfoot><tr><td colspan="5">সর্বমোট</td><td class="r">${tot.toLocaleString("bn-BD")}</td><td colspan="2"></td></tr></tfoot>
      </table>
      <div class="pg-foot"><div>${esc(title)}</div><div class="pn"></div></div>
      <script>window.addEventListener("load",()=>{if(document.fonts&&document.fonts.ready){document.fonts.ready.then(()=>setTimeout(()=>window.print(),200));}else{setTimeout(()=>window.print(),500);}});</script>
      </body></html>`;
  };

  const openPrint = (rows: (Bill & { collector?: string })[], title: string) => {
    if (rows.length === 0) return toast.error("কোনো ইনভয়েস নেই");
    const w = window.open("", "_blank", "width=1000,height=1300");
    if (!w) return toast.error("পপ-আপ ব্লক করা আছে");
    w.document.open(); w.document.write(buildInvoiceHtml(rows, title)); w.document.close();
  };

  const printList = () => openPrint(filtered, "বিলিং ও কালেকশন — ইনভয়েস লিস্ট");
  const printSelected = () => openPrint(selectedBills, `নির্বাচিত ইনভয়েস (${selectedBills.length})`);
  const printOne = (b: Bill & { collector?: string }) => openPrint([b], `ইনভয়েস ${b.id}`);

  const downloadOne = (b: Bill & { collector?: string }) => {
    exportCsv([b as any], `${b.id}.csv`);
  };


  const autoBill = () => toast.success("অটো বিল জেনারেশন শুরু", { description: `${stats.active} জন সক্রিয় গ্রাহকের জন্য বিল তৈরি করা হচ্ছে`, duration: 3000 });
  const manualBill = () => toast.message("ম্যানুয়াল বিল তৈরি", { description: "গ্রাহক পেজে গিয়ে পেমেন্ট আইকনে ক্লিক করুন", duration: 3000 });

  return (
    <div className="space-y-6">
      <PageHeader title="বিলিং ও কালেকশন" subtitle="মাসিক অটো বিল, কালেকশন ও ইনভয়েস ব্যবস্থাপনা।"
        actions={<>
          <Button type="button" variant="outline" onClick={autoBill}><FileText className="mr-1 h-4 w-4" /> অটো বিল জেনারেট</Button>
          <Button type="button" className="gradient-brand text-white" onClick={manualBill}><Plus className="mr-1 h-4 w-4" /> ম্যানুয়াল বিল</Button>
        </>}
      />

      {/* ===== Top stat boxes (mirror clients page) ===== */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <BillStat c="from-emerald-500 to-teal-600" l="মাসিক কালেকশন" v={bdt(stats.monthCollection)} />
        <BillStat c="from-fuchsia-500 to-purple-600" l="আজকের কালেকশন" v={bdt(stats.todayCollection)} />
        <BillStat c="from-rose-500 to-orange-600" l="বকেয়া" v={bdt(stats.due)} />
        <BillStat c="from-sky-500 to-indigo-600" l="লাভ (এই মাস)" v={bdt(stats.profit)} />
      </div>

      {/* ===== Collection summary + monthly trend graph ===== */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm lg:col-span-1">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <div className="text-sm font-bold">কালেকশন সামারি</div>
              <div className="text-[11px] text-muted-foreground">ফিল্টার অনুযায়ী হিসাব</div>
            </div>
            <div className="rounded-lg bg-emerald-500/15 px-2 py-1 text-xs font-bold text-emerald-600">{summary.collectionRate.toLocaleString("bn-BD")}%</div>
          </div>
          <div className="space-y-2">
            <SumRow icon={<Wallet className="h-3.5 w-3.5" />} label="মোট বিল" value={bdt(summary.billed)} tone="violet" />
            <SumRow icon={<CheckCircle2 className="h-3.5 w-3.5" />} label="আদায়কৃত" value={bdt(Math.round(summary.paid))} sub={`${summary.paidCount.toLocaleString("bn-BD")} জন পরিশোধিত`} tone="emerald" />
            <SumRow icon={<TrendingUp className="h-3.5 w-3.5" />} label="আংশিক" value={`${summary.partialCount.toLocaleString("bn-BD")} জন`} sub={bdt(Math.round(summary.partial))} tone="amber" />
            <SumRow icon={<AlertCircle className="h-3.5 w-3.5" />} label="বকেয়া" value={bdt(summary.due)} sub={`${summary.dueCount.toLocaleString("bn-BD")} জন বাকি`} tone="rose" />
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-accent">
            <div className="h-full bg-gradient-to-r from-emerald-500 to-teal-500" style={{ width: `${summary.collectionRate}%` }} />
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm lg:col-span-2">
          <div className="mb-2 flex items-center justify-between">
            <div>
              <div className="text-sm font-bold">মাসিক কালেকশন বনাম খরচ</div>
              <div className="text-[11px] text-muted-foreground">শেষ ৬ মাসের ট্রেন্ড</div>
            </div>
            <div className="flex gap-3 text-[11px]">
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" /> কালেকশন</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-500" /> খরচ</span>
            </div>
          </div>
          <CollectionExpenseAreaChart data={monthlyTrend} height={220} />
        </div>
      </div>

      {/* ===== Status pie + quick counts ===== */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm lg:col-span-2">
          <div className="mb-2 flex items-center justify-between">
            <div className="text-sm font-bold">পেমেন্ট স্ট্যাটাস বিশ্লেষণ</div>
            <div className="text-[11px] text-muted-foreground">মোট {filtered.length} টি ইনভয়েস</div>
          </div>
          {statusPie.length > 0 ? (
            <StatusDonutChart data={statusPie} colors={["oklch(0.70 0.20 150)", "oklch(0.78 0.18 80)", "oklch(0.66 0.22 20)"]} height={220} />
          ) : (
            <div className="flex h-[220px] items-center justify-center text-sm text-muted-foreground">কোনো ডেটা নেই</div>
          )}
        </div>
        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
          <div className="mb-3 text-sm font-bold">দ্রুত পরিসংখ্যান</div>
          <div className="space-y-3">
            <QuickStat label="পরিশোধিত ইনভয়েস" value={summary.paidCount} tone="emerald" />
            <QuickStat label="আংশিক ইনভয়েস" value={summary.partialCount} tone="amber" />
            <QuickStat label="বকেয়া ইনভয়েস" value={summary.dueCount} tone="rose" />
            <QuickStat label="মোট ইনভয়েস" value={filtered.length} tone="violet" />
          </div>
        </div>
      </div>

      {/* ===== Invoices table ===== */}
      <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold">সাম্প্রতিক ইনভয়েস</h3>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="সার্চ: নাম/আইডি/ইনভয়েস/কর্মী" className="h-8 w-52 pl-7 text-xs" />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-8 w-32 text-xs"><Filter className="mr-1 h-3 w-3" /><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">সব স্ট্যাটাস</SelectItem>
                <SelectItem value="paid">পরিশোধিত</SelectItem>
                <SelectItem value="partial">আংশিক</SelectItem>
                <SelectItem value="due">বকেয়া</SelectItem>
              </SelectContent>
            </Select>
            <Select value={collectorFilter} onValueChange={setCollectorFilter}>
              <SelectTrigger className="h-8 w-40 text-xs"><SelectValue placeholder="কর্মী" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">সব কর্মী</SelectItem>
                {COLLECTORS.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
            <div className="flex items-center gap-1 rounded-lg border border-border bg-background px-2 py-1">
              <CalendarClock className="h-3.5 w-3.5 text-muted-foreground" />
              <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="bg-transparent text-xs outline-none" />
              <span className="text-xs text-muted-foreground">→</span>
              <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="bg-transparent text-xs outline-none" />
              {(dateFrom || dateTo) && <button type="button" onClick={() => { setDateFrom(""); setDateTo(""); }} className="text-xs text-rose-600">×</button>}
            </div>
            <Button type="button" size="sm" variant="outline" onClick={() => exportCsv()}><Download className="mr-1 h-4 w-4" /> CSV</Button>
            <Button type="button" size="sm" className="gradient-brand text-white" onClick={printList}><Printer className="mr-1 h-4 w-4" /> প্রিন্ট</Button>
          </div>
        </div>

        {selected.size > 0 && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs">
            <div className="font-semibold">
              নির্বাচিত: {selected.size.toLocaleString("bn-BD")} টি ইনভয়েস | মোট: {bdt(selectedBills.reduce((s, b) => s + b.amount, 0))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => exportCsv(selectedBills, `selected-${selectedBills.length}.csv`)}><Download className="mr-1 h-4 w-4" /> নির্বাচিত CSV</Button>
              <Button type="button" size="sm" className="gradient-brand text-white" onClick={printSelected}><Printer className="mr-1 h-4 w-4" /> নির্বাচিত প্রিন্ট</Button>
              <Button type="button" size="sm" variant="ghost" onClick={clearSelection}>সিলেকশন বাতিল</Button>
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr className="border-b border-border">
                <th className="py-3 pl-2 w-8"><Checkbox checked={allPagedSelected} onCheckedChange={toggleAllPaged} aria-label="সব নির্বাচন" /></th>
                <th>ইনভয়েস</th><th>গ্রাহক</th><th>আইডি</th><th>তারিখ</th>
                <th className="text-right">পরিমাণ</th><th>স্ট্যাটাস</th><th>কালেকশন কর্মী</th><th className="text-right pr-2">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody>
              {paged.length === 0 ? (
                <tr><td colSpan={9} className="py-10 text-center text-muted-foreground">কোনো ইনভয়েস পাওয়া যায়নি</td></tr>
              ) : paged.map((b) => (
                <tr key={b.id} className={`border-b border-border hover:bg-accent/30 ${selected.has(b.id) ? "bg-primary/5" : ""}`}>
                  <td className="pl-2"><Checkbox checked={selected.has(b.id)} onCheckedChange={() => toggleOne(b.id)} aria-label={`Select ${b.id}`} /></td>
                  <td className="py-3 font-semibold"><Receipt className="mr-1 inline h-4 w-4 text-primary" />{b.id}</td>
                  <td>{b.name}</td>
                  <td className="text-muted-foreground">{b.cid}</td>
                  <td>{b.date}</td>
                  <td className="text-right font-bold">{bdt(b.amount)}</td>
                  <td>
                    <Badge className={`border-0 ${statusClass(b.status)}`}>{statusLabel(b.status)}</Badge>
                  </td>
                  <td className="text-xs">{b.collector}</td>
                  <td className="pr-2 text-right">
                    <Button type="button" size="sm" variant="ghost" onClick={() => downloadOne(b)} title="ডাউনলোড"><Download className="pointer-events-none h-4 w-4" /></Button>
                    <Button type="button" size="sm" variant="ghost" onClick={() => printOne(b)} title="প্রিন্ট"><Printer className="pointer-events-none h-4 w-4" /></Button>
                  </td>
                </tr>
              ))}
            </tbody>
            {filtered.length > 0 && (
              <tfoot className="text-sm font-semibold">
                <tr className="border-t-2 border-border">
                  <td colSpan={5} className="py-2 pl-2">সর্বমোট ({filtered.length})</td>
                  <td className="text-right">{bdt(filtered.reduce((s, b) => s + b.amount, 0))}</td>
                  <td colSpan={3}></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>


        {/* Pagination */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="text-muted-foreground">
            পৃষ্ঠা {safePage.toLocaleString("bn-BD")} / {totalPages.toLocaleString("bn-BD")} — মোট {filtered.length.toLocaleString("bn-BD")} টি
          </div>
          <div className="flex items-center gap-2">
            <Select value={String(pageSize)} onValueChange={(v) => { setPageSize(Number(v)); setPage(1); }}>
              <SelectTrigger className="h-8 w-28 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {[25, 50, 100, 200].map((n) => <SelectItem key={n} value={String(n)}>{n} / পেজ</SelectItem>)}
              </SelectContent>
            </Select>
            <Button type="button" size="sm" variant="outline" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}>পূর্ববর্তী</Button>
            <Button type="button" size="sm" variant="outline" disabled={safePage >= totalPages} onClick={() => setPage(safePage + 1)}>পরবর্তী</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function BillStat({ c, l, v }: { c: string; l: string; v: string }) {
  return (
    <div className={`rounded-2xl bg-gradient-to-br ${c} p-5 text-white shadow`}>
      <div className="text-xs opacity-90">{l}</div>
      <div className="mt-1 text-2xl font-extrabold">{v}</div>
    </div>
  );
}

function SumRow({ icon, label, value, sub, tone }: { icon?: React.ReactNode; label: string; value: string; sub?: string; tone: "violet" | "emerald" | "rose" | "amber" }) {
  const toneMap = {
    violet: "bg-violet-500/10 text-violet-600",
    emerald: "bg-emerald-500/10 text-emerald-600",
    rose: "bg-rose-500/10 text-rose-600",
    amber: "bg-amber-500/10 text-amber-600",
  } as const;
  return (
    <div className="flex items-center justify-between gap-2 rounded-lg border border-border p-2.5">
      <div className="flex items-center gap-2">
        <span className={`flex h-7 w-7 items-center justify-center rounded-md ${toneMap[tone]}`}>{icon}</span>
        <div>
          <div className="text-xs font-semibold">{label}</div>
          {sub && <div className="text-[10px] text-muted-foreground">{sub}</div>}
        </div>
      </div>
      <div className="text-sm font-bold">{value}</div>
    </div>
  );
}

function QuickStat({ label, value, tone }: { label: string; value: number; tone: "violet" | "emerald" | "rose" | "amber" }) {
  const toneMap = {
    violet: "from-violet-500/15 to-fuchsia-500/10 text-violet-600",
    emerald: "from-emerald-500/15 to-teal-500/10 text-emerald-600",
    rose: "from-rose-500/15 to-pink-500/10 text-rose-600",
    amber: "from-amber-500/15 to-orange-500/10 text-amber-600",
  } as const;
  return (
    <div className={`flex items-center justify-between rounded-xl bg-gradient-to-br ${toneMap[tone]} p-3`}>
      <div className="text-xs font-semibold text-foreground">{label}</div>
      <div className="text-xl font-extrabold">{value.toLocaleString("bn-BD")}</div>
    </div>
  );
}
