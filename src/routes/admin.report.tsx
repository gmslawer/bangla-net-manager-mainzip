import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/module-shell";
import { Button } from "@/components/ui/button";
import { collectionsChart, zoneChart, bdt } from "@/lib/isp-data";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download, FileText } from "lucide-react";

export const Route = createFileRoute("/admin/report")({ component: Page });

function Page() {
  return (
    <div className="space-y-6">
      <PageHeader title="রিপোর্ট" subtitle="বিস্তারিত রিপোর্ট ও বিশ্লেষণ — PDF/CSV এক্সপোর্ট সাপোর্টেড।"
        actions={<>
          <Button variant="outline"><FileText className="mr-1 h-4 w-4" /> PDF</Button>
          <Button className="gradient-brand text-white"><Download className="mr-1 h-4 w-4" /> CSV</Button>
        </>}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { l: "মাসিক আয়", v: bdt(1965000), c: "from-emerald-500 to-teal-600" },
          { l: "মাসিক ব্যয়", v: bdt(880000), c: "from-rose-500 to-pink-600" },
          { l: "নেট প্রফিট", v: bdt(642000), c: "from-fuchsia-500 to-purple-600" },
          { l: "বকেয়া", v: bdt(312000), c: "from-amber-500 to-orange-600" },
        ].map((s) => (
          <div key={s.l} className={`rounded-2xl bg-gradient-to-br ${s.c} p-5 text-white shadow`}>
            <div className="text-xs opacity-90">{s.l}</div>
            <div className="text-2xl font-extrabold">{s.v}</div>
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-5">
          <h3 className="mb-3 font-bold">মাসিক কালেকশন</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={collectionsChart}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="m" stroke="var(--muted-foreground)" fontSize={12} />
              <YAxis stroke="var(--muted-foreground)" fontSize={12} />
              <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12 }} />
              <Legend />
              <Bar name="কালেকশন" dataKey="c" radius={[8, 8, 0, 0]} fill="oklch(0.62 0.22 280)" />
              <Bar name="খরচ" dataKey="e" radius={[8, 8, 0, 0]} fill="oklch(0.72 0.2 40)" />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5">
          <h3 className="mb-3 font-bold">জোন-ভিত্তিক রিপোর্ট</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={zoneChart} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis type="number" stroke="var(--muted-foreground)" fontSize={12} />
              <YAxis dataKey="zone" type="category" stroke="var(--muted-foreground)" fontSize={12} width={80} />
              <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12 }} />
              <Bar dataKey="count" radius={[0, 8, 8, 0]} fill="oklch(0.7 0.2 200)" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
