import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useMacBindings, useRecharges, useCommissionConfigs } from "@/lib/use-mac-reseller";
import { useResellerSession } from "@/lib/use-reseller-auth";
import { bdt, toBn } from "@/lib/isp-data";
import { toast } from "sonner";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend,
  PieChart, Pie, Cell, LineChart, Line, CartesianGrid,
} from "recharts";

export const Route = createFileRoute("/reseller/report")({
  component: ResellerReportPage,
});

const PIE_COLORS = ["#6366f1", "#10b981", "#f59e0b", "#ef4444"];

function ResellerReportPage() {
  const session = useResellerSession();
  const allBindings = useMacBindings();
  const allRecharges = useRecharges();
  const commissions = useCommissionConfigs();
  const myId = session?.id ?? -1;
  const myBindings = useMemo(() => allBindings.filter((b) => b.resellerId === myId), [allBindings, myId]);
  const myRecharges = useMemo(() => allRecharges.filter((r) => r.resellerId === myId), [allRecharges, myId]);
  const commRate = commissions.find((c) => c.resellerId === myId)?.rate ?? 0;
  const reportRef = useRef<HTMLDivElement>(null);
  const [pdfLoading, setPdfLoading] = useState(false);

  const monthlyChart = useMemo(() => {
    const map: Record<string, { month: string; রিচার্জ: number; কমিশন: number }> = {};
    myRecharges.forEach((r) => {
      if (!map[r.month]) map[r.month] = { month: r.month, রিচার্জ: 0, কমিশন: 0 };
      map[r.month].রিচার্জ += r.amount;
      map[r.month].কমিশন += Math.round(r.amount * commRate / 100);
    });
    return Object.values(map).sort((a, b) => a.month.localeCompare(b.month));
  }, [myRecharges, commRate]);

  const macStatusData = [
    { name: "সক্রিয়", value: myBindings.filter((b) => b.status === "active").length },
    { name: "স্থগিত", value: myBindings.filter((b) => b.status === "suspended").length },
    { name: "মেয়াদোত্তীর্ণ", value: myBindings.filter((b) => b.status === "expired").length },
  ].filter((d) => d.value > 0);

  const zoneData = useMemo(() => {
    const z: Record<string, number> = {};
    myBindings.forEach((b) => { z[b.zone] = (z[b.zone] ?? 0) + 1; });
    return Object.entries(z).map(([zone, count]) => ({ zone, count }));
  }, [myBindings]);

  const totalRecharge = myRecharges.reduce((s, r) => s + r.amount, 0);
  const totalCommission = Math.round(totalRecharge * commRate / 100);

  const exportExcel = async () => {
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.utils.book_new();
      const summary = [
        [`${session?.name} — রিপোর্ট`],
        ["তারিখ:", new Date().toLocaleDateString("bn-BD")],
        [],
        ["মোট MAC", "সক্রিয় MAC", "মোট রিচার্জ (৳)", "কমিশন হার (%)", "মোট কমিশন (৳)"],
        [myBindings.length, myBindings.filter((b) => b.status === "active").length, totalRecharge, commRate, totalCommission],
      ];
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summary), "সারসংক্ষেপ");
      const macSheet = [
        ["MAC আইডি", "MAC ঠিকানা", "ক্লায়েন্ট", "জোন", "প্যাকেজ", "স্ট্যাটাস"],
        ...myBindings.map((b) => [b.id, b.mac, b.clientName, b.zone, b.pkg, b.status]),
      ];
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(macSheet), "MAC বাইন্ডিং");
      const rcSheet = [
        ["আইডি", "মাস", "পরিমাণ (৳)", "কমিশন (৳)", "স্ট্যাটাস"],
        ...myRecharges.map((r) => [r.id, r.month, r.amount, Math.round(r.amount * commRate / 100), r.status]),
      ];
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rcSheet), "রিচার্জ");
      XLSX.writeFile(wb, `Reseller-Report-${session?.username}-${new Date().toISOString().slice(0, 10)}.xlsx`);
      toast.success("Excel ডাউনলোড হয়েছে");
    } catch { toast.error("Export ব্যর্থ হয়েছে"); }
  };

  const exportPdf = async () => {
    if (!reportRef.current) return;
    setPdfLoading(true);
    try {
      const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([import("jspdf"), import("html2canvas")]);
      const canvas = await html2canvas(reportRef.current, { scale: 1.5, useCORS: true, logging: false });
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      const pdfW = pdf.internal.pageSize.getWidth();
      const pdfH = (canvas.height * pdfW) / canvas.width;
      let y = 0;
      const pageH = pdf.internal.pageSize.getHeight();
      while (y < pdfH) { if (y > 0) pdf.addPage(); pdf.addImage(imgData, "PNG", 0, -y, pdfW, pdfH); y += pageH; }
      pdf.save(`Reseller-Report-${session?.username}-${new Date().toISOString().slice(0, 10)}.pdf`);
      toast.success("PDF ডাউনলোড হয়েছে");
    } catch { toast.error("PDF ব্যর্থ হয়েছে"); }
    finally { setPdfLoading(false); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">রিপোর্ট</h1>
          <p className="text-sm text-muted-foreground">আপনার কার্যক্রমের সম্পূর্ণ বিশ্লেষণ</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={exportExcel} className="gap-2 border-emerald-300 text-emerald-700 hover:bg-emerald-50">
            <FileSpreadsheet className="h-4 w-4" />Excel
          </Button>
          <Button variant="outline" size="sm" onClick={exportPdf} disabled={pdfLoading} className="gap-2 border-red-300 text-red-700 hover:bg-red-50">
            {pdfLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}PDF
          </Button>
        </div>
      </div>

      <div ref={reportRef} className="space-y-4">
        {/* Summary stats */}
        <div className="grid gap-3 sm:grid-cols-4">
          <SumCard label="মোট MAC" value={toBn(myBindings.length)} />
          <SumCard label="সক্রিয় MAC" value={toBn(myBindings.filter((b) => b.status === "active").length)} />
          <SumCard label="মোট রিচার্জ" value={bdt(totalRecharge)} />
          <SumCard label="মোট কমিশন" value={bdt(totalCommission)} />
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {/* Monthly bar */}
          <Card>
            <CardHeader><CardTitle className="text-sm">মাসিক রিচার্জ ও কমিশন</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={monthlyChart} barCategoryGap="30%">
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `৳${(v / 1000).toFixed(0)}k`} />
                  <Tooltip formatter={(v: number) => bdt(v)} />
                  <Legend />
                  <Bar dataKey="রিচার্জ" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="কমিশন" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* MAC status pie */}
          <Card>
            <CardHeader><CardTitle className="text-sm">MAC স্ট্যাটাস</CardTitle></CardHeader>
            <CardContent className="flex justify-center">
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={macStatusData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70}
                    label={({ name, value }) => `${name}: ${value}`}>
                    {macStatusData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Commission trend */}
          <Card>
            <CardHeader><CardTitle className="text-sm">কমিশন ট্রেন্ড</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={monthlyChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `৳${(v / 1000).toFixed(0)}k`} />
                  <Tooltip formatter={(v: number) => bdt(v)} />
                  <Line type="monotone" dataKey="কমিশন" stroke="#6366f1" strokeWidth={2.5} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Zone distribution */}
          <Card>
            <CardHeader><CardTitle className="text-sm">জোন ভিত্তিক MAC</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={zoneData} layout="vertical" barCategoryGap="25%">
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis dataKey="zone" type="category" tick={{ fontSize: 12 }} width={90} />
                  <Tooltip />
                  <Bar dataKey="count" name="MAC সংখ্যা" fill="#6366f1" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function SumCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-lg font-bold">{value}</p>
    </div>
  );
}
