import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState, useEffect } from "react";
import { Wifi, DollarSign, TrendingUp, Clock, CheckCircle2, AlertTriangle, ChevronRight, X, AlertCircle, Check, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useMacBindings, useRecharges, useCommissionConfigs, updateRecharge, updateMacBinding } from "@/lib/use-mac-reseller";
import { useResellerSession } from "@/lib/use-reseller-auth";
import { bdt, toBn } from "@/lib/isp-data";
import { toast } from "sonner";

export const Route = createFileRoute("/reseller/")({
  component: ResellerDashboard,
});

const STATUS_COLORS: Record<string, string> = {
  active: "bg-emerald-500/15 text-emerald-700",
  suspended: "bg-amber-100 text-amber-700",
  expired: "bg-red-100 text-red-700",
  paid: "bg-emerald-500/15 text-emerald-700",
  due: "bg-amber-100 text-amber-700",
  partial: "bg-blue-100 text-blue-700",
};
const STATUS_LABELS: Record<string, string> = {
  active: "সক্রিয়", suspended: "স্থগিত", expired: "মেয়াদোত্তীর্ণ",
  paid: "পরিশোধিত", due: "বকেয়া", partial: "আংশিক",
};

function ResellerDashboard() {
  const nav = useNavigate();
  const session = useResellerSession();
  const allBindings = useMacBindings();
  const allRecharges = useRecharges();
  const commissions = useCommissionConfigs();
  const [showChart, setShowChart] = useState(false);
  const [alertDismissed, setAlertDismissed] = useState(false);
  const [markingPaid, setMarkingPaid] = useState<Set<string>>(new Set());
  const [activatingMac, setActivatingMac] = useState<Set<string>>(new Set());

  useEffect(() => { setShowChart(true); }, []);

  const handleReactivateMac = (id: string, clientName: string) => {
    setActivatingMac((prev) => new Set(prev).add(id));
    setTimeout(() => {
      updateMacBinding(id, { status: "active" });
      setActivatingMac((prev) => { const s = new Set(prev); s.delete(id); return s; });
      toast.success(`${clientName} — সক্রিয় করা হয়েছে`);
    }, 600);
  };

  const handleMarkPaid = (id: string, month: string) => {
    setMarkingPaid((prev) => new Set(prev).add(id));
    setTimeout(() => {
      updateRecharge(id, { status: "paid", paidAt: new Date().toISOString().slice(0, 10) });
      setMarkingPaid((prev) => { const s = new Set(prev); s.delete(id); return s; });
      toast.success(`${month} রিচার্জ পরিশোধিত হিসেবে চিহ্নিত হয়েছে`);
    }, 600);
  };

  const myId = session?.id ?? -1;
  const myBindings = useMemo(() => allBindings.filter((b) => b.resellerId === myId), [allBindings, myId]);
  const myRecharges = useMemo(() => allRecharges.filter((r) => r.resellerId === myId), [allRecharges, myId]);
  const commRate = commissions.find((c) => c.resellerId === myId)?.rate ?? 0;

  const totalRecharge = myRecharges.reduce((s, r) => s + r.amount, 0);
  const totalCommission = Math.round(totalRecharge * commRate / 100);
  const dueAmount = myRecharges.filter((r) => r.status === "due").reduce((s, r) => s + r.amount, 0);
  const activeMACs = myBindings.filter((b) => b.status === "active").length;

  const urgentMACs = useMemo(() => myBindings.filter((b) => b.status === "expired" || b.status === "suspended"), [myBindings]);
  const urgentRecharges = useMemo(() => myRecharges.filter((r) => r.status === "due" || r.status === "partial"), [myRecharges]);
  const hasAlerts = urgentMACs.length > 0 || urgentRecharges.length > 0;

  const monthlyChart = useMemo(() => {
    const map: Record<string, { month: string; recharge: number; commission: number }> = {};
    myRecharges.forEach((r) => {
      if (!map[r.month]) map[r.month] = { month: r.month, recharge: 0, commission: 0 };
      map[r.month].recharge += r.amount;
      map[r.month].commission += Math.round(r.amount * commRate / 100);
    });
    return Object.values(map).sort((a, b) => a.month.localeCompare(b.month));
  }, [myRecharges, commRate]);

  const recentRecharges = [...myRecharges].reverse().slice(0, 5);
  const recentMACs = [...myBindings].reverse().slice(0, 5);
  const maxRecharge = Math.max(...monthlyChart.map((d) => d.recharge), 1);

  return (
    <div className="space-y-6">
      {/* Welcome banner */}
      <div className="rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 p-6 text-white shadow-lg">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm opacity-80">স্বাগতম</p>
            <h1 className="text-2xl font-extrabold">{session?.name}</h1>
            <p className="text-sm opacity-80 mt-0.5">{session?.email} · {session?.phone}</p>
          </div>
          <div className="rounded-xl bg-white/10 px-4 py-3 text-sm backdrop-blur">
            <p className="opacity-80">কমিশন হার</p>
            <p className="text-3xl font-extrabold">{commRate}%</p>
          </div>
        </div>
      </div>

      {/* Urgent alert banner */}
      {hasAlerts && !alertDismissed && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-800/60 dark:bg-rose-950/30">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-rose-600 dark:text-rose-400" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-rose-800 dark:text-rose-300">
                জরুরি মনোযোগ প্রয়োজন — {urgentMACs.length + urgentRecharges.length}টি আইটেম
              </p>
              <div className="mt-3 space-y-3">
                {urgentMACs.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-rose-700/70 dark:text-rose-400/70 mb-1.5">
                      মেয়াদোত্তীর্ণ / স্থগিত MAC ({urgentMACs.length}টি)
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {urgentMACs.map((m) => {
                        const loading = activatingMac.has(m.id);
                        return (
                          <div
                            key={m.id}
                            className="inline-flex items-stretch rounded-lg border border-rose-200 bg-white shadow-sm overflow-hidden dark:border-rose-700 dark:bg-rose-900/40"
                          >
                            <button
                              onClick={() => nav({ to: "/reseller/mac" })}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-rose-700 transition hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-900/60"
                            >
                              <span className={`inline-block h-2 w-2 rounded-full flex-shrink-0 ${m.status === "expired" ? "bg-rose-500" : "bg-amber-500"}`} />
                              {m.clientName}
                              <span className="opacity-50">·</span>
                              <span className="opacity-70">{m.status === "expired" ? "মেয়াদোত্তীর্ণ" : "স্থগিত"}</span>
                            </button>
                            <div className="w-px bg-rose-200 dark:bg-rose-700" />
                            <button
                              disabled={loading}
                              onClick={() => handleReactivateMac(m.id, m.clientName)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:opacity-60 dark:text-emerald-400 dark:hover:bg-emerald-950/30"
                              title="সক্রিয় করুন"
                            >
                              {loading
                                ? <Loader2 className="h-3 w-3 animate-spin" />
                                : <Check className="h-3 w-3" />
                              }
                              সক্রিয়
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                {urgentRecharges.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-rose-700/70 dark:text-rose-400/70 mb-1.5">
                      বকেয়া / আংশিক রিচার্জ ({urgentRecharges.length}টি)
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {urgentRecharges.map((r) => {
                        const loading = markingPaid.has(r.id);
                        return (
                          <div
                            key={r.id}
                            className="inline-flex items-stretch rounded-lg border border-rose-200 bg-white shadow-sm overflow-hidden dark:border-rose-700 dark:bg-rose-900/40"
                          >
                            <button
                              onClick={() => nav({ to: "/reseller/recharge" })}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-rose-700 transition hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-900/60"
                            >
                              <span className={`inline-block h-2 w-2 rounded-full flex-shrink-0 ${r.status === "due" ? "bg-rose-500" : "bg-blue-500"}`} />
                              {r.month}
                              <span className="opacity-50">·</span>
                              {bdt(r.amount)}
                              <span className="opacity-50">·</span>
                              <span className="opacity-70">{r.status === "due" ? "বকেয়া" : "আংশিক"}</span>
                            </button>
                            <div className="w-px bg-rose-200 dark:bg-rose-700" />
                            <button
                              disabled={loading}
                              onClick={() => handleMarkPaid(r.id, r.month)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:opacity-60 dark:text-emerald-400 dark:hover:bg-emerald-950/30"
                              title="পরিশোধিত হিসেবে চিহ্নিত করুন"
                            >
                              {loading
                                ? <Loader2 className="h-3 w-3 animate-spin" />
                                : <Check className="h-3 w-3" />
                              }
                              পরিশোধ
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
            <button
              onClick={() => setAlertDismissed(true)}
              className="flex-shrink-0 rounded-lg p-1 text-rose-500 transition hover:bg-rose-100 hover:text-rose-700 dark:hover:bg-rose-900/50"
              aria-label="বন্ধ করুন"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={<Wifi />} label="মোট MAC" value={toBn(myBindings.length)} sub={`সক্রিয়: ${toBn(activeMACs)}`} color="indigo" />
        <StatCard icon={<DollarSign />} label="মোট রিচার্জ" value={bdt(totalRecharge)} sub={`${toBn(myRecharges.length)} রেকর্ড`} color="emerald" />
        <StatCard icon={<TrendingUp />} label="মোট কমিশন" value={bdt(totalCommission)} sub={`${commRate}% হারে`} color="violet" />
        <StatCard icon={<AlertTriangle />} label="বকেয়া" value={bdt(dueAmount)} sub={`${toBn(myRecharges.filter((r) => r.status === "due").length)} টি বকেয়া`} color={dueAmount > 0 ? "red" : "slate"} />
      </div>

      {/* Monthly chart — CSS bars, no external chart library */}
      {showChart && monthlyChart.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-sm font-semibold">মাসিক রিচার্জ ও কমিশন</CardTitle></CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-4">
              {monthlyChart.map((d) => (
                <div key={d.month}>
                  <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
                    <span className="font-medium">{d.month}</span>
                    <span>{bdt(d.recharge)}</span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <div className="h-5 rounded-sm bg-indigo-500 transition-all" style={{ width: `${Math.max((d.recharge / maxRecharge) * 100, 3)}%`, minWidth: "8px" }} />
                      <span className="text-xs text-muted-foreground shrink-0">{bdt(d.recharge)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="h-5 rounded-sm bg-emerald-500 transition-all" style={{ width: `${Math.max((d.commission / maxRecharge) * 100, 3)}%`, minWidth: "8px" }} />
                      <span className="text-xs text-muted-foreground shrink-0">{bdt(d.commission)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center gap-5 text-xs text-muted-foreground border-t border-border pt-3">
              <span className="flex items-center gap-1.5"><span className="inline-block h-3 w-3 rounded-sm bg-indigo-500" /> রিচার্জ</span>
              <span className="flex items-center gap-1.5"><span className="inline-block h-3 w-3 rounded-sm bg-emerald-500" /> কমিশন</span>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Recent MACs */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-sm">সাম্প্রতিক MAC বাইন্ডিং</CardTitle>
            <button onClick={() => nav({ to: "/reseller/mac" })} className="flex items-center gap-1 text-xs text-primary hover:underline">
              সব দেখুন <ChevronRight className="h-3 w-3" />
            </button>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ক্লায়েন্ট</TableHead>
                  <TableHead>MAC</TableHead>
                  <TableHead>জোন</TableHead>
                  <TableHead>স্ট্যাটাস</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentMACs.length === 0 && (
                  <TableRow><TableCell colSpan={4} className="text-center py-6 text-muted-foreground text-sm">কোনো MAC নেই</TableCell></TableRow>
                )}
                {recentMACs.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell className="font-medium text-sm">{b.clientName}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{b.mac}</TableCell>
                    <TableCell className="text-sm">{b.zone}</TableCell>
                    <TableCell><Badge className={STATUS_COLORS[b.status]}>{STATUS_LABELS[b.status]}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Recent Recharges */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-sm">সাম্প্রতিক রিচার্জ</CardTitle>
            <button onClick={() => nav({ to: "/reseller/recharge" })} className="flex items-center gap-1 text-xs text-primary hover:underline">
              সব দেখুন <ChevronRight className="h-3 w-3" />
            </button>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>মাস</TableHead>
                  <TableHead>পরিমাণ</TableHead>
                  <TableHead>কমিশন</TableHead>
                  <TableHead>স্ট্যাটাস</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentRecharges.length === 0 && (
                  <TableRow><TableCell colSpan={4} className="text-center py-6 text-muted-foreground text-sm">কোনো রিচার্জ নেই</TableCell></TableRow>
                )}
                {recentRecharges.map((r) => (
                  <TableRow key={r.id} className={r.status === "due" ? "bg-amber-50/50" : ""}>
                    <TableCell className="font-semibold text-sm">{r.month}</TableCell>
                    <TableCell>{bdt(r.amount)}</TableCell>
                    <TableCell className="text-indigo-600 font-medium">{bdt(Math.round(r.amount * commRate / 100))}</TableCell>
                    <TableCell>
                      <Badge className={STATUS_COLORS[r.status]}>
                        {r.status === "paid" ? <CheckCircle2 className="mr-1 h-3 w-3 inline" /> : <Clock className="mr-1 h-3 w-3 inline" />}
                        {STATUS_LABELS[r.status]}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Quick links */}
      <div className="grid gap-3 sm:grid-cols-3">
        <QuickLinkBtn onClick={() => nav({ to: "/reseller/mac" })} icon="📡" title="MAC ম্যানেজ" desc="আপনার সব MAC বাইন্ডিং দেখুন" />
        <QuickLinkBtn onClick={() => nav({ to: "/reseller/recharge" })} icon="💰" title="রিচার্জ ইতিহাস" desc="মাসিক রিচার্জ ও পেমেন্ট" />
        <QuickLinkBtn onClick={() => nav({ to: "/reseller/settings" })} icon="⚙️" title="পাসওয়ার্ড পরিবর্তন" desc="অ্যাকাউন্ট সেটিংস" />
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, sub, color }: { icon: React.ReactNode; label: string; value: string; sub: string; color: string }) {
  const colorMap: Record<string, string> = {
    indigo: "from-indigo-500 to-indigo-600",
    emerald: "from-emerald-500 to-teal-600",
    violet: "from-violet-500 to-purple-600",
    red: "from-rose-500 to-red-600",
    slate: "from-slate-400 to-slate-500",
  };
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-3">
          <div className={`grid h-10 w-10 flex-shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white ${colorMap[color] ?? colorMap.indigo}`}>
            {icon}
          </div>
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="text-lg font-bold leading-tight truncate">{value}</p>
            <p className="text-xs text-muted-foreground">{sub}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function QuickLinkBtn({ onClick, icon, title, desc }: { onClick: () => void; icon: string; title: string; desc: string }) {
  return (
    <button
      onClick={onClick}
      className="group flex w-full items-center gap-3 rounded-2xl border border-border bg-card p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-xl bg-indigo-50 text-xl group-hover:bg-indigo-100">{icon}</div>
      <div>
        <p className="font-semibold text-sm">{title}</p>
        <p className="text-xs text-muted-foreground">{desc}</p>
      </div>
      <ChevronRight className="ml-auto h-4 w-4 text-muted-foreground group-hover:text-foreground" />
    </button>
  );
}
