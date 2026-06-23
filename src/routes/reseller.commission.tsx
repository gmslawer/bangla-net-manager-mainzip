import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { TrendingUp, DollarSign, Calendar } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useRecharges, useCommissionConfigs } from "@/lib/use-mac-reseller";
import { useResellerSession } from "@/lib/use-reseller-auth";
import { bdt, toBn } from "@/lib/isp-data";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";

export const Route = createFileRoute("/reseller/commission")({
  component: ResellerCommissionPage,
});

const COLORS = ["#6366f1", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4"];

function ResellerCommissionPage() {
  const session = useResellerSession();
  const allRecharges = useRecharges();
  const commissions = useCommissionConfigs();
  const myId = session?.id ?? -1;
  const myRecharges = useMemo(() => allRecharges.filter((r) => r.resellerId === myId), [allRecharges, myId]);
  const commRate = commissions.find((c) => c.resellerId === myId)?.rate ?? 0;

  const monthlyData = useMemo(() => {
    const map: Record<string, { month: string; রিচার্জ: number; কমিশন: number; paid: boolean }> = {};
    myRecharges.forEach((r) => {
      if (!map[r.month]) map[r.month] = { month: r.month, রিচার্জ: 0, কমিশন: 0, paid: r.status === "paid" };
      map[r.month].রিচার্জ += r.amount;
      map[r.month].কমিশন += Math.round(r.amount * commRate / 100);
    });
    return Object.values(map).sort((a, b) => a.month.localeCompare(b.month));
  }, [myRecharges, commRate]);

  const totalRecharge = myRecharges.reduce((s, r) => s + r.amount, 0);
  const totalCommission = Math.round(totalRecharge * commRate / 100);
  const earnedCommission = Math.round(myRecharges.filter((r) => r.status === "paid").reduce((s, r) => s + r.amount, 0) * commRate / 100);
  const pendingCommission = totalCommission - earnedCommission;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">কমিশন বিবরণী</h1>
        <p className="text-sm text-muted-foreground">আপনার মাসিক কমিশন ও আয়ের হিসাব</p>
      </div>

      {/* Commission rate card */}
      <div className="rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 p-6 text-white shadow-lg">
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
          <div>
            <p className="text-xs opacity-80">কমিশন হার</p>
            <p className="text-4xl font-extrabold">{commRate}%</p>
          </div>
          <div>
            <p className="text-xs opacity-80">মোট রিচার্জ</p>
            <p className="text-2xl font-bold">{bdt(totalRecharge)}</p>
          </div>
          <div>
            <p className="text-xs opacity-80">মোট কমিশন</p>
            <p className="text-2xl font-bold">{bdt(totalCommission)}</p>
          </div>
          <div>
            <p className="text-xs opacity-80">অর্জিত কমিশন</p>
            <p className="text-2xl font-bold">{bdt(earnedCommission)}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card><CardContent className="p-4 flex gap-3 items-center">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-100"><DollarSign className="h-5 w-5 text-emerald-600" /></div>
          <div><p className="text-xs text-muted-foreground">অর্জিত (পরিশোধিত থেকে)</p><p className="text-lg font-bold text-emerald-600">{bdt(earnedCommission)}</p></div>
        </CardContent></Card>
        <Card><CardContent className="p-4 flex gap-3 items-center">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-amber-100"><Calendar className="h-5 w-5 text-amber-600" /></div>
          <div><p className="text-xs text-muted-foreground">প্রত্যাশিত (বকেয়া থেকে)</p><p className="text-lg font-bold text-amber-600">{bdt(pendingCommission)}</p></div>
        </CardContent></Card>
        <Card><CardContent className="p-4 flex gap-3 items-center">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-100"><TrendingUp className="h-5 w-5 text-indigo-600" /></div>
          <div><p className="text-xs text-muted-foreground">মোট মাস</p><p className="text-lg font-bold text-indigo-600">{toBn(monthlyData.length)}</p></div>
        </CardContent></Card>
      </div>

      {/* Bar chart */}
      {monthlyData.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-sm">মাস অনুযায়ী কমিশন</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={monthlyData} barCategoryGap="40%">
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `৳${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: number) => bdt(v)} />
                <Bar dataKey="কমিশন" name="কমিশন" radius={[6, 6, 0, 0]}>
                  {monthlyData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Monthly breakdown table */}
      <Card>
        <CardHeader><CardTitle className="text-sm">মাসিক কমিশন বিবরণ</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>মাস</TableHead>
                <TableHead>মোট রিচার্জ</TableHead>
                <TableHead>কমিশন হার</TableHead>
                <TableHead>কমিশন পরিমাণ</TableHead>
                <TableHead>ক্রমযুক্ত মোট</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[...monthlyData].reverse().map((row, i, arr) => {
                const cumulative = arr.slice(i).reduce((s, r) => s + r.কমিশন, 0);
                return (
                  <TableRow key={row.month}>
                    <TableCell className="font-semibold">{row.month}</TableCell>
                    <TableCell>{bdt(row.রিচার্জ)}</TableCell>
                    <TableCell className="text-indigo-600 font-medium">{commRate}%</TableCell>
                    <TableCell className="font-bold text-indigo-700">{bdt(row.কমিশন)}</TableCell>
                    <TableCell className="text-muted-foreground">{bdt(cumulative)}</TableCell>
                  </TableRow>
                );
              })}
              <TableRow className="bg-muted/40 font-semibold">
                <TableCell>মোট</TableCell>
                <TableCell>{bdt(totalRecharge)}</TableCell>
                <TableCell>{commRate}%</TableCell>
                <TableCell className="text-indigo-700">{bdt(totalCommission)}</TableCell>
                <TableCell>—</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
