import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/module-shell";
import { customers, toBn } from "@/lib/isp-data";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RefreshCw, Power, Signal } from "lucide-react";

export const Route = createFileRoute("/admin/onu")({ component: Page });

function Page() {
  return (
    <div className="space-y-6">
      <PageHeader title="ONU ম্যানেজার" subtitle="রিয়েল-টাইম ONU স্ট্যাটাস, সিগন্যাল ও রিবুট কন্ট্রোল।" />
      <div className="grid gap-4 sm:grid-cols-4">
        {[
          { l: "মোট ONU", v: "১,১৪৮", c: "from-fuchsia-500 to-purple-600" },
          { l: "অনলাইন", v: "১,০০৬", c: "from-emerald-500 to-teal-600" },
          { l: "অফলাইন", v: "১৪২", c: "from-rose-500 to-orange-600" },
          { l: "দুর্বল সিগন্যাল", v: "৩৮", c: "from-amber-500 to-orange-500" },
        ].map((s) => (
          <div key={s.l} className={`rounded-2xl bg-gradient-to-br ${s.c} p-5 text-white shadow`}>
            <div className="text-xs opacity-90">{s.l}</div>
            <div className="text-2xl font-extrabold">{s.v}</div>
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr className="border-b border-border">
                <th className="py-3 pl-2">গ্রাহক</th><th>ONU সিরিয়াল</th><th>IP</th><th>সিগন্যাল</th><th>স্ট্যাটাস</th><th className="text-right pr-2">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody>
              {customers.slice(0, 12).map((c, i) => {
                const dbm = -(18 + (i % 10));
                const ok = dbm > -26;
                return (
                  <tr key={c.id} className="border-b border-border hover:bg-accent/30">
                    <td className="py-3 pl-2">
                      <div className="font-semibold">{c.name}</div>
                      <div className="text-xs text-muted-foreground">{c.id}</div>
                    </td>
                    <td className="font-mono text-xs">{c.onuSerial}</td>
                    <td className="font-mono text-xs">{c.ip}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <Signal className={`h-4 w-4 ${ok ? "text-emerald-500" : "text-amber-500"}`} />
                        <span className="font-semibold">{toBn(dbm)} dBm</span>
                      </div>
                    </td>
                    <td>
                      <Badge className={`border-0 ${i % 7 === 0 ? "bg-rose-500/15 text-rose-600" : "bg-emerald-500/15 text-emerald-600"}`}>
                        {i % 7 === 0 ? "অফলাইন" : "অনলাইন"}
                      </Badge>
                    </td>
                    <td className="pr-2 text-right">
                      <Button variant="ghost" size="sm"><RefreshCw className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="sm"><Power className="h-4 w-4 text-rose-500" /></Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
