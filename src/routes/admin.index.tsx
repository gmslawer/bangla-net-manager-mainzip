import { createFileRoute, Link } from "@tanstack/react-router";
import {
  stats, bdt, toBn, collectionsChart, bandwidthChart, zoneChart,
  tickets, bills, packages, routers, olts, customers,
} from "@/lib/isp-data";
import {
  Users, UserCheck, UserMinus, UserX, Activity, WifiOff, DollarSign,
  AlertTriangle, TrendingUp, RadioTower, Server, Wifi,
  ArrowUpRight, ArrowDownRight, Plus, Receipt, MessageSquare, Send,
  ShieldCheck, Cpu, HardDrive, CircleDot, MoreHorizontal,
} from "lucide-react";
import {
  CollectionExpenseAreaChart, StatusDonutChart, BandwidthLineChart,
  ZoneCountBarChart, IncomeExpenseProfitChart,
} from "@/components/charts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

export const Route = createFileRoute("/admin/")({
  component: Dashboard,
});

const PIE_COLORS = [
  "oklch(0.62 0.24 285)",
  "oklch(0.70 0.20 200)",
  "oklch(0.72 0.20 40)",
  "oklch(0.70 0.20 150)",
];

function Dashboard() {
  const collectionRate = Math.round((stats.monthCollection / (stats.monthCollection + stats.due)) * 100);
  const onlineRate = Math.round((stats.online / stats.totalCustomers) * 100);

  const statusPie = [
    { name: "সক্রিয়", value: stats.active },
    { name: "পেন্ডিং", value: stats.pending },
    { name: "সাসপেন্ড", value: stats.suspended },
    { name: "মেয়াদ শেষ", value: stats.expired },
  ];

  const topPkgs = packages
    .map((p) => ({
      ...p,
      sold: customers.filter((c) => c.pkg === p.name).length || Math.ceil(Math.random() * 60) + 30,
    }))
    .sort((a, b) => b.sold - a.sold);
  const maxSold = Math.max(...topPkgs.map((p) => p.sold));

  return (
    <div className="space-y-6">
      {/* HERO HEADER */}
      <div className="relative overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-indigo-600 via-fuchsia-600 to-purple-700 p-6 text-white shadow-xl sm:p-8">
        <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-20 -left-10 h-56 w-56 rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
              <CircleDot className="h-3 w-3 animate-pulse" /> লাইভ সিস্টেম স্ট্যাটাস — সব সার্ভার সক্রিয়
            </div>
            <h1 className="mt-3 text-2xl font-extrabold sm:text-3xl">আসসালামু আলাইকুম, অ্যাডমিন 👋</h1>
            <p className="mt-1 text-sm text-white/85">
              আজকের কালেকশন <span className="font-bold">{bdt(stats.todayCollection)}</span> ·
              অনলাইন গ্রাহক <span className="font-bold">{toBn(stats.online)}</span> ·
              নেটওয়ার্ক স্বাস্থ্য <span className="font-bold">৯৮%</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <QuickBtn icon={<Plus className="h-4 w-4" />} to="/admin/clients">নতুন গ্রাহক</QuickBtn>
            <QuickBtn icon={<Receipt className="h-4 w-4" />} to="/admin/billing">বিল তৈরি</QuickBtn>
            <QuickBtn icon={<Send className="h-4 w-4" />} to="/admin/sms">SMS পাঠান</QuickBtn>
            <QuickBtn icon={<MessageSquare className="h-4 w-4" />} to="/admin/support">টিকেট</QuickBtn>
          </div>
        </div>
      </div>

      {/* TOP KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          icon={<Users className="h-5 w-5" />}
          label="মোট গ্রাহক"
          value={toBn(stats.totalCustomers)}
          delta="+৪.২%"
          deltaUp
          sub={`সক্রিয়: ${toBn(stats.active)} · পেন্ডিং: ${toBn(stats.pending)}`}
          tint="from-indigo-500/15 to-indigo-500/5"
          iconBg="bg-indigo-500/15 text-indigo-600 dark:text-indigo-300"
        />
        <Kpi
          icon={<DollarSign className="h-5 w-5" />}
          label="মাসিক কালেকশন"
          value={bdt(stats.monthCollection)}
          delta="+১২.৮%"
          deltaUp
          sub={`আজকে: ${bdt(stats.todayCollection)}`}
          tint="from-emerald-500/15 to-emerald-500/5"
          iconBg="bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
        />
        <Kpi
          icon={<AlertTriangle className="h-5 w-5" />}
          label="বকেয়া বিল"
          value={bdt(stats.due)}
          delta="-৩.১%"
          deltaUp={false}
          sub={`আদায়ের হার: ${toBn(collectionRate)}%`}
          tint="from-rose-500/15 to-rose-500/5"
          iconBg="bg-rose-500/15 text-rose-600 dark:text-rose-300"
        />
        <Kpi
          icon={<TrendingUp className="h-5 w-5" />}
          label="মাসিক লাভ"
          value={bdt(stats.profit)}
          delta="+৯.৪%"
          deltaUp
          sub="খরচ বাদে নিট লাভ"
          tint="from-fuchsia-500/15 to-fuchsia-500/5"
          iconBg="bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-300"
        />
      </div>

      {/* MINI STAT STRIP */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Mini icon={<UserCheck className="text-emerald-500" />} label="অনলাইন" v={toBn(stats.online)} foot={`${toBn(onlineRate)}% সক্রিয়`} />
        <Mini icon={<WifiOff className="text-zinc-400" />} label="অফলাইন" v={toBn(stats.offline)} foot="বর্তমান" />
        <Mini icon={<UserMinus className="text-amber-500" />} label="পেন্ডিং" v={toBn(stats.pending)} foot="অপেক্ষমান" />
        <Mini icon={<UserX className="text-rose-500" />} label="সাসপেন্ড" v={toBn(stats.suspended)} foot="বিল বকেয়া" />
        <Mini icon={<Activity className="text-sky-500" />} label="মেয়াদ শেষ" v={toBn(stats.expired)} foot="রিনিউ প্রয়োজন" />
      </div>

      {/* ACCOUNT SUMMARY */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="অ্যাকাউন্ট সামারি" subtitle="চলতি মাসের আর্থিক চিত্র">
          <div className="space-y-3">
            <AcctRow label="মোট আয়" value={bdt(stats.monthCollection)} tone="emerald" icon={<ArrowUpRight className="h-4 w-4" />} />
            <AcctRow label="মোট খরচ" value={bdt(stats.monthCollection - stats.profit)} tone="rose" icon={<ArrowDownRight className="h-4 w-4" />} />
            <AcctRow label="বকেয়া বিল" value={bdt(stats.due)} tone="amber" icon={<AlertTriangle className="h-4 w-4" />} />
            <div className="my-2 border-t border-dashed border-border" />
            <AcctRow label="নিট লাভ" value={bdt(stats.profit)} tone="violet" icon={<TrendingUp className="h-4 w-4" />} bold />
            <AcctRow label="আজকের কালেকশন" value={bdt(stats.todayCollection)} tone="sky" icon={<DollarSign className="h-4 w-4" />} />
            <div className="mt-3 rounded-xl bg-gradient-to-r from-emerald-500/10 to-violet-500/10 p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">কালেকশন রেট</span>
                <span className="font-bold text-emerald-600">{toBn(collectionRate)}%</span>
              </div>
              <Progress value={collectionRate} className="mt-2 h-1.5" />
            </div>
          </div>
        </Card>

        <Card title="আয়-ব্যয় ও লাভ গ্রাফ" subtitle="মাসিক ব্রেকডাউন" className="lg:col-span-2">
          <div className="mb-3 flex flex-wrap items-center gap-4 text-xs">
            <Stat2 label="আয়" v={bdt(collectionsChart.reduce((s,m)=>s+m.c,0))} dot="bg-emerald-500" />
            <Stat2 label="খরচ" v={bdt(collectionsChart.reduce((s,m)=>s+m.e,0))} dot="bg-rose-500" />
            <Stat2 label="লাভ" v={bdt(collectionsChart.reduce((s,m)=>s+(m.c-m.e),0))} dot="bg-violet-500" />
          </div>
          <IncomeExpenseProfitChart data={collectionsChart} />

        </Card>
      </div>

      {/* CHARTS ROW 1 */}
      <div className="grid gap-6 lg:grid-cols-3">

        <Card title="কালেকশন বনাম খরচ" subtitle="গত ৮ মাসের তুলনা" className="lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center gap-4 text-xs">
            <Stat2 label="মোট কালেকশন" v={bdt(1265000)} dot="bg-violet-500" />
            <Stat2 label="মোট খরচ" v={bdt(619000)} dot="bg-cyan-500" />
            <Stat2 label="নিট লাভ" v={bdt(646000)} dot="bg-emerald-500" />
          </div>
          <CollectionExpenseAreaChart data={collectionsChart} />

        </Card>

        <Card title="গ্রাহক স্ট্যাটাস" subtitle="বর্তমান বিতরণ">
          <StatusDonutChart data={statusPie} colors={PIE_COLORS} />

          <ul className="mt-2 space-y-2 text-sm">
            {statusPie.map((s, i) => (
              <li key={s.name} className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: PIE_COLORS[i] }} />
                  <span className="text-muted-foreground">{s.name}</span>
                </span>
                <span className="font-semibold">{toBn(s.value)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* CHARTS ROW 2 */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="ব্যান্ডউইথ ব্যবহার" subtitle="গত ২৪ ঘণ্টা · Mbps" className="lg:col-span-2">
          <div className="mb-3 flex items-center gap-6 text-xs">
            <Stat2 label="পিক ডাউনলোড" v={`${toBn(312)} Mbps`} dot="bg-violet-500" />
            <Stat2 label="পিক আপলোড" v={`${toBn(118)} Mbps`} dot="bg-orange-500" />
          </div>
          <BandwidthLineChart data={bandwidthChart} />
        </Card>

        <Card title="জোন-ভিত্তিক গ্রাহক" subtitle="এলাকা অনুযায়ী">
          <ZoneCountBarChart data={zoneChart} />

        </Card>
      </div>

      {/* DEVICE & NETWORK HEALTH */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="মাইক্রোটিক রাউটার" subtitle={`${toBn(stats.mikrotikOnline)} অনলাইন / ${toBn(stats.mikrotikTotal)} মোট`}>
          <ul className="space-y-3">
            {routers.map((r) => (
              <li key={r.id} className="rounded-xl border border-border bg-accent/30 p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`grid h-8 w-8 place-items-center rounded-lg ${r.status === "online" ? "bg-emerald-500/15 text-emerald-600" : "bg-rose-500/15 text-rose-600"}`}>
                      <Server className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">{r.name}</div>
                      <div className="text-xs text-muted-foreground">{r.model} · {toBn(r.users)} ইউজার</div>
                    </div>
                  </div>
                  <Badge className={`border-0 ${r.status === "online" ? "bg-emerald-500/15 text-emerald-600" : "bg-rose-500/15 text-rose-600"}`}>
                    {r.status === "online" ? "অনলাইন" : "অফলাইন"}
                  </Badge>
                </div>
                {r.status === "online" && (
                  <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
                    <UsageBar icon={<Cpu className="h-3 w-3" />} label="CPU" v={r.cpu} />
                    <UsageBar icon={<HardDrive className="h-3 w-3" />} label="RAM" v={r.ram} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Card>

        <Card title="OLT ডিভাইস" subtitle="ONU সহ অবস্থা">
          <ul className="space-y-3">
            {olts.map((o) => {
              const pct = o.onu ? Math.round((o.online / o.onu) * 100) : 0;
              return (
                <li key={o.id} className="rounded-xl border border-border bg-accent/30 p-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`grid h-8 w-8 place-items-center rounded-lg ${o.status === "online" ? "bg-fuchsia-500/15 text-fuchsia-600" : "bg-rose-500/15 text-rose-600"}`}>
                        <RadioTower className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold">{o.name}</div>
                        <div className="text-xs text-muted-foreground">{o.brand} · {toBn(o.ports)} পোর্ট</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold">{toBn(o.online)}<span className="text-muted-foreground">/{toBn(o.onu)}</span></div>
                      <div className="text-[10px] text-muted-foreground">ONU অনলাইন</div>
                    </div>
                  </div>
                  <Progress value={pct} className="mt-2.5 h-1.5" />
                </li>
              );
            })}
          </ul>
        </Card>

        <Card title="সিস্টেম স্বাস্থ্য" subtitle="রিয়েল-টাইম মনিটরিং">
          <div className="space-y-4">
            <Health icon={<ShieldCheck className="text-emerald-500" />} label="API সার্ভার" v="৯৯.৯%" status="ভালো" tone="emerald" />
            <Health icon={<Wifi className="text-sky-500" />} label="নেটওয়ার্ক লেটেন্সি" v={`${toBn(12)} ms`} status="স্বাভাবিক" tone="sky" />
            <Health icon={<Server className="text-violet-500" />} label="ডাটাবেস" v="৩২%" status="সক্রিয়" tone="violet" />
            <Health icon={<AlertTriangle className="text-amber-500" />} label="পেন্ডিং অ্যালার্ট" v={toBn(7)} status="পর্যবেক্ষণ" tone="amber" />
            <div className="mt-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs">
              <div className="font-semibold text-emerald-700 dark:text-emerald-400">✓ সব সিস্টেম স্বাভাবিকভাবে চলছে</div>
              <div className="mt-0.5 text-emerald-600/80 dark:text-emerald-400/70">সর্বশেষ চেক: ২ মিনিট আগে</div>
            </div>
          </div>
        </Card>
      </div>

      {/* TOP PACKAGES + RECENT PAYMENTS + TICKETS */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="জনপ্রিয় প্যাকেজ" subtitle="বিক্রির র‍্যাংকিং">
          <ul className="space-y-3">
            {topPkgs.map((p, i) => (
              <li key={p.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="grid h-6 w-6 place-items-center rounded-md bg-accent text-xs font-bold">{toBn(i + 1)}</span>
                    <span className="truncate font-semibold">{p.name}</span>
                    {p.popular && <Badge className="border-0 bg-fuchsia-500/15 text-fuchsia-600">হট</Badge>}
                  </div>
                  <span className="text-xs text-muted-foreground">{toBn(p.sold)} গ্রাহক</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-accent">
                  <div className={`h-full rounded-full bg-gradient-to-r ${p.color}`} style={{ width: `${(p.sold / maxSold) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="সাম্প্রতিক পেমেন্ট" subtitle="শেষ ৬টি লেনদেন" action={<Link to="/admin/billing" className="text-xs font-semibold text-primary hover:underline">সব দেখুন →</Link>}>
          <div className="-mx-1 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="px-1 py-2 font-medium">ইনভয়েস</th>
                  <th className="px-1 py-2 font-medium">গ্রাহক</th>
                  <th className="px-1 py-2 text-right font-medium">পরিমাণ</th>
                  <th className="px-1 py-2 text-right font-medium">স্ট্যাটাস</th>
                </tr>
              </thead>
              <tbody>
                {bills.slice(0, 6).map((b) => (
                  <tr key={b.id} className="border-b border-border/60 last:border-0">
                    <td className="px-1 py-2.5 font-medium">{b.id}</td>
                    <td className="px-1 py-2.5 truncate max-w-[120px]">{b.name}</td>
                    <td className="px-1 py-2.5 text-right font-semibold">{bdt(b.amount)}</td>
                    <td className="px-1 py-2.5 text-right">
                      <Badge className={`border-0 ${b.status === "paid" ? "bg-emerald-500/15 text-emerald-600" : b.status === "due" ? "bg-rose-500/15 text-rose-600" : "bg-amber-500/15 text-amber-600"}`}>
                        {b.status === "paid" ? "পরিশোধিত" : b.status === "due" ? "বকেয়া" : "আংশিক"}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card title="সাপোর্ট টিকেট" subtitle="চলমান অভিযোগ" action={<Link to="/admin/support" className="text-xs font-semibold text-primary hover:underline">সব দেখুন →</Link>}>
          <ul className="space-y-2.5">
            {tickets.map((t) => (
              <li key={t.id} className="rounded-xl border border-border bg-accent/30 p-3 transition hover:bg-accent/60">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{t.name}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      <span className="font-medium text-foreground/80">{t.id}</span> · {t.cat}
                    </div>
                    <div className="mt-0.5 text-[10px] text-muted-foreground">{t.time} আগে</div>
                  </div>
                  <Badge className={`shrink-0 border-0 ${t.status === "solved" ? "bg-emerald-500/15 text-emerald-600" : t.status === "in-progress" ? "bg-sky-500/15 text-sky-600" : "bg-amber-500/15 text-amber-600"}`}>
                    {t.status === "solved" ? "সমাধান" : t.status === "in-progress" ? "চলমান" : "অপেক্ষমাণ"}
                  </Badge>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

/* ---------- helpers ---------- */

function QuickBtn({ icon, children, to }: { icon: React.ReactNode; children: React.ReactNode; to: string }) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-sm font-semibold backdrop-blur transition hover:bg-white/25"
    >
      {icon}
      {children}
    </Link>
  );
}

function Kpi({
  icon, label, value, delta, deltaUp, sub, tint, iconBg,
}: {
  icon: React.ReactNode; label: string; value: string; delta: string; deltaUp: boolean;
  sub: string; tint: string; iconBg: string;
}) {
  return (
    <div className={`relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br ${tint} bg-card p-5 shadow-sm transition hover:shadow-md`}>
      <div className="flex items-start justify-between">
        <div className="min-w-0">
          <div className="text-xs font-medium text-muted-foreground">{label}</div>
          <div className="mt-1.5 truncate text-2xl font-extrabold tracking-tight">{value}</div>
        </div>
        <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${iconBg}`}>{icon}</div>
      </div>
      <div className="mt-3 flex items-center justify-between">
        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${deltaUp ? "bg-emerald-500/15 text-emerald-600" : "bg-rose-500/15 text-rose-600"}`}>
          {deltaUp ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
          {delta}
        </span>
        <span className="truncate text-xs text-muted-foreground">{sub}</span>
      </div>
    </div>
  );
}

function Mini({ icon, label, v, foot }: { icon: React.ReactNode; label: string; v: string; foot: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3.5 shadow-sm">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent/60">{icon}</div>
      <div className="min-w-0">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="text-lg font-bold leading-tight">{v}</div>
        <div className="text-[10px] text-muted-foreground">{foot}</div>
      </div>
    </div>
  );
}

function Card({
  title, subtitle, children, className = "", action,
}: {
  title: string; subtitle?: string; children: React.ReactNode; className?: string; action?: React.ReactNode;
}) {
  return (
    <div className={`rounded-2xl border border-border bg-card p-5 shadow-sm ${className}`}>
      <div className="mb-4 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate font-bold">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        {action ?? <MoreHorizontal className="h-4 w-4 text-muted-foreground" />}
      </div>
      {children}
    </div>
  );
}

function Stat2({ label, v, dot }: { label: string; v: string; dot: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className={`h-2.5 w-2.5 rounded-full ${dot}`} />
      <div>
        <div className="text-[10px] text-muted-foreground">{label}</div>
        <div className="text-xs font-bold">{v}</div>
      </div>
    </div>
  );
}

function AcctRow({ label, value, tone, icon, bold }: { label: string; value: string; tone: "emerald" | "rose" | "amber" | "violet" | "sky"; icon: React.ReactNode; bold?: boolean }) {
  const toneMap: Record<string, string> = {
    emerald: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    rose: "bg-rose-500/15 text-rose-600 dark:text-rose-400",
    amber: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
    violet: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
    sky: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
  };
  return (
    <div className="flex items-center justify-between rounded-xl border border-border bg-accent/20 px-3 py-2.5">
      <div className="flex items-center gap-2.5">
        <span className={`grid h-8 w-8 place-items-center rounded-lg ${toneMap[tone]}`}>{icon}</span>
        <span className="text-sm text-muted-foreground">{label}</span>
      </div>
      <span className={`${bold ? "text-base font-extrabold" : "text-sm font-bold"}`}>{value}</span>
    </div>
  );
}

function UsageBar({ icon, label, v }: { icon: React.ReactNode; label: string; v: number }) {
  const tone = v > 70 ? "bg-rose-500" : v > 50 ? "bg-amber-500" : "bg-emerald-500";
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1">{icon}{label}</span>
        <span className="font-semibold text-foreground">{toBn(v)}%</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-accent">
        <div className={`h-full ${tone}`} style={{ width: `${v}%` }} />
      </div>
    </div>
  );
}

function Health({
  icon, label, v, status, tone,
}: { icon: React.ReactNode; label: string; v: string; status: string; tone: "emerald" | "sky" | "violet" | "amber" }) {
  const map: Record<string, string> = {
    emerald: "bg-emerald-500/15 text-emerald-600",
    sky: "bg-sky-500/15 text-sky-600",
    violet: "bg-violet-500/15 text-violet-600",
    amber: "bg-amber-500/15 text-amber-600",
  };
  return (
    <div className="flex items-center justify-between rounded-xl border border-border bg-accent/30 p-3">
      <div className="flex items-center gap-2.5">
        <div className="grid h-9 w-9 place-items-center rounded-lg bg-card">{icon}</div>
        <div>
          <div className="text-sm font-semibold">{label}</div>
          <Badge className={`mt-0.5 border-0 ${map[tone]}`}>{status}</Badge>
        </div>
      </div>
      <div className="text-lg font-bold">{v}</div>
    </div>
  );
}
