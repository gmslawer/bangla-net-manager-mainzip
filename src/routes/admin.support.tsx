import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/module-shell";
import { tickets } from "@/lib/isp-data";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, MessageCircle } from "lucide-react";

export const Route = createFileRoute("/admin/support")({ component: Page });

function Page() {
  const buckets = [
    { key: "pending", t: "অপেক্ষমাণ", c: "from-amber-500 to-orange-600" },
    { key: "in-progress", t: "চলমান", c: "from-sky-500 to-indigo-600" },
    { key: "solved", t: "সমাধান", c: "from-emerald-500 to-teal-600" },
  ] as const;
  return (
    <div className="space-y-6">
      <PageHeader title="সাপোর্ট ও টিকেট" subtitle="গ্রাহকদের সমস্যা ট্র্যাক ও সমাধান করুন।"
        actions={<Button className="gradient-brand text-white"><Plus className="mr-1 h-4 w-4" /> নতুন টিকেট</Button>} />
      <div className="grid gap-4 lg:grid-cols-3">
        {buckets.map((b) => (
          <div key={b.key} className="rounded-2xl border border-border bg-card p-4">
            <div className={`-m-4 mb-4 rounded-t-2xl bg-gradient-to-r ${b.c} p-4 text-white`}>
              <div className="text-xs opacity-90">টিকেট ক্যাটাগরি</div>
              <div className="text-lg font-bold">{b.t}</div>
            </div>
            <ul className="space-y-3">
              {tickets.filter((t) => t.status === b.key || (b.key === "pending" && t.status === "pending")).map((t) => (
                <li key={t.id + b.key} className="rounded-xl border border-border bg-accent/30 p-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-sm font-semibold">{t.name}</div>
                      <div className="text-xs text-muted-foreground">{t.id} · {t.cat}</div>
                    </div>
                    <Badge variant="outline">{t.time}</Badge>
                  </div>
                  <Button size="sm" variant="outline" className="mt-3 w-full"><MessageCircle className="mr-1 h-3 w-3" /> উত্তর দিন</Button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
