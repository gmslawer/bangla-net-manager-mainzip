import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { bdt, toBn, bills, packages } from "@/lib/isp-data";
import { Download, MessageSquarePlus, CreditCard, LogOut, Wifi, Calendar, AlertCircle } from "lucide-react";

export const Route = createFileRoute("/portal")({
  head: () => ({ meta: [{ title: "গ্রাহক পোর্টাল — MYSOFTBD NET" }] }),
  component: Portal,
});

function Portal() {
  const me = { id: "MS-1002", name: "সাব্বির আহমেদ", mobile: "০১৭১১২২৩৩৪৪", pkg: packages[1], expiry: "১৫/১২/২০২৬", due: 600 };
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/70 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2">
            <div className="grid h-9 w-9 place-items-center rounded-xl gradient-brand text-white font-extrabold">M</div>
            <div className="font-bold">MYSOFTBD NET</div>
          </Link>
          <Button asChild variant="outline" size="sm"><Link to="/login"><LogOut className="mr-1 h-4 w-4" /> লগআউট</Link></Button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        <div className="rounded-3xl gradient-brand p-6 text-white shadow-xl sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-xs opacity-80">স্বাগতম</div>
              <h1 className="text-2xl font-extrabold sm:text-3xl">{me.name}</h1>
              <div className="mt-1 text-sm opacity-90">কাস্টমার আইডি: {me.id} · মোবাইল: {me.mobile}</div>
            </div>
            <div className="flex gap-2">
              <Button className="bg-white text-foreground hover:bg-white/90"><CreditCard className="mr-2 h-4 w-4" /> এখনই পরিশোধ</Button>
              <Button variant="outline" className="border-white/30 bg-white/10 text-white hover:bg-white/20"><MessageSquarePlus className="mr-2 h-4 w-4" /> সাপোর্ট</Button>
            </div>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <StatCard icon={<Wifi />} label="বর্তমান প্যাকেজ" value={me.pkg.name} sub={`${toBn(me.pkg.down)} / ${toBn(me.pkg.up)} Mbps`} c="from-fuchsia-500 to-purple-600" />
          <StatCard icon={<AlertCircle />} label="বকেয়া" value={bdt(me.due)} sub="পরিশোধের শেষ তারিখ ২০/১২/২০২৬" c="from-orange-500 to-rose-600" />
          <StatCard icon={<Calendar />} label="মেয়াদ শেষ" value={me.expiry} sub="অটো নবায়ন: চালু" c="from-emerald-500 to-teal-600" />
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="rounded-2xl border border-border bg-card p-5 lg:col-span-2">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-bold">পেমেন্ট ইতিহাস</h3>
              <Button variant="ghost" size="sm">সব দেখুন</Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr><th className="py-2">ইনভয়েস</th><th>তারিখ</th><th>পরিমাণ</th><th>স্ট্যাটাস</th><th></th></tr>
                </thead>
                <tbody>
                  {bills.slice(0, 6).map((b) => (
                    <tr key={b.id} className="border-t border-border">
                      <td className="py-3 font-medium">{b.id}</td>
                      <td>{b.date}</td>
                      <td className="font-semibold">{bdt(b.amount)}</td>
                      <td><StatusPill s={b.status} /></td>
                      <td><Button variant="ghost" size="sm"><Download className="mr-1 h-3 w-3" /> PDF</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="space-y-4">
            <div className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-bold">নোটিশ</h3>
              <ul className="mt-3 space-y-3 text-sm">
                <li className="rounded-lg bg-accent/40 p-3">২০ ডিসেম্বর রাত ২টা থেকে ৩টা পর্যন্ত মেইনটেন্যান্স।</li>
                <li className="rounded-lg bg-accent/40 p-3">নতুন প্যাকেজ "প্রো ৫০" এখন উপলব্ধ। অফার চলাকালীন ফ্রি আপগ্রেড।</li>
              </ul>
            </div>
            <div className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-bold">প্রোফাইল</h3>
              <div className="mt-3 space-y-2 text-sm text-muted-foreground">
                <Row k="ঠিকানা" v="মিরপুর-১০, ঢাকা" />
                <Row k="PPPoE ইউজার" v="user1002" />
                <Row k="রাউটার IP" v="১৯২.১৬৮.১.১" />
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between"><span>{k}</span><span className="font-medium text-foreground">{v}</span></div>;
}

function StatCard({ icon, label, value, sub, c }: { icon: React.ReactNode; label: string; value: string; sub: string; c: string }) {
  return (
    <div className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${c} p-5 text-white shadow-lg`}>
      <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/20 blur-2xl" />
      <div className="grid h-10 w-10 place-items-center rounded-xl bg-white/20">{icon}</div>
      <div className="mt-3 text-xs opacity-90">{label}</div>
      <div className="text-2xl font-extrabold">{value}</div>
      <div className="mt-1 text-xs opacity-80">{sub}</div>
    </div>
  );
}

function StatusPill({ s }: { s: "paid" | "due" | "partial" }) {
  const map = {
    paid: { t: "পরিশোধিত", c: "bg-emerald-500/15 text-emerald-600" },
    due: { t: "বকেয়া", c: "bg-rose-500/15 text-rose-600" },
    partial: { t: "আংশিক", c: "bg-amber-500/15 text-amber-600" },
  } as const;
  return <Badge className={`${map[s].c} border-0`}>{map[s].t}</Badge>;
}
