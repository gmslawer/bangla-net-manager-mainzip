import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { Search, CheckCircle2, Clock, AlertTriangle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useRecharges, useCommissionConfigs } from "@/lib/use-mac-reseller";
import { useResellerSession } from "@/lib/use-reseller-auth";
import { bdt, toBn } from "@/lib/isp-data";

export const Route = createFileRoute("/reseller/recharge")({
  component: ResellerRechargePage,
});

const STATUS_COLORS: Record<string, string> = {
  paid: "bg-emerald-500/15 text-emerald-700",
  due: "bg-amber-100 text-amber-700",
  partial: "bg-blue-100 text-blue-700",
};
const STATUS_LABELS: Record<string, string> = { paid: "পরিশোধিত", due: "বকেয়া", partial: "আংশিক" };

function ResellerRechargePage() {
  const session = useResellerSession();
  const allRecharges = useRecharges();
  const commissions = useCommissionConfigs();
  const myId = session?.id ?? -1;
  const myRecharges = useMemo(() => allRecharges.filter((r) => r.resellerId === myId), [allRecharges, myId]);
  const commRate = commissions.find((c) => c.resellerId === myId)?.rate ?? 0;

  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");

  const filtered = useMemo(() => myRecharges.filter((r) =>
    (filterStatus === "all" || r.status === filterStatus) &&
    (r.month.includes(search) || r.note.toLowerCase().includes(search.toLowerCase()))
  ), [myRecharges, search, filterStatus]);

  const totalPaid = myRecharges.filter((r) => r.status === "paid").reduce((s, r) => s + r.amount, 0);
  const totalDue = myRecharges.filter((r) => r.status === "due").reduce((s, r) => s + r.amount, 0);
  const totalCommission = Math.round(myRecharges.reduce((s, r) => s + r.amount, 0) * commRate / 100);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">রিচার্জ ইতিহাস</h1>
        <p className="text-sm text-muted-foreground">আপনার মাসিক রিচার্জ ও পেমেন্ট তথ্য</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <div className="flex items-center gap-2 text-emerald-600"><CheckCircle2 className="h-5 w-5" /><span className="text-xs font-medium">মোট পরিশোধিত</span></div>
          <p className="text-2xl font-bold text-emerald-700 mt-1">{bdt(totalPaid)}</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-center gap-2 text-amber-600"><AlertTriangle className="h-5 w-5" /><span className="text-xs font-medium">বকেয়া</span></div>
          <p className="text-2xl font-bold text-amber-700 mt-1">{bdt(totalDue)}</p>
        </div>
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-4">
          <div className="flex items-center gap-2 text-indigo-600"><Clock className="h-5 w-5" /><span className="text-xs font-medium">মোট কমিশন ({commRate}%)</span></div>
          <p className="text-2xl font-bold text-indigo-700 mt-1">{bdt(totalCommission)}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative w-56">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="মাস বা নোট খুঁজুন..." className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">সব স্ট্যাটাস</SelectItem>
            <SelectItem value="paid">পরিশোধিত</SelectItem>
            <SelectItem value="due">বকেয়া</SelectItem>
            <SelectItem value="partial">আংশিক</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>আইডি</TableHead>
                <TableHead>মাস</TableHead>
                <TableHead>পরিমাণ</TableHead>
                <TableHead>কমিশন ({commRate}%)</TableHead>
                <TableHead>পেমেন্ট তারিখ</TableHead>
                <TableHead>নোট</TableHead>
                <TableHead>স্ট্যাটাস</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 && (
                <TableRow><TableCell colSpan={7} className="text-center py-10 text-muted-foreground">কোনো রিচার্জ নেই</TableCell></TableRow>
              )}
              {[...filtered].reverse().map((r) => (
                <TableRow key={r.id} className={r.status === "due" ? "bg-amber-50/40" : ""}>
                  <TableCell className="font-mono text-xs text-muted-foreground">{r.id}</TableCell>
                  <TableCell className="font-semibold">{r.month}</TableCell>
                  <TableCell className="font-bold">{bdt(r.amount)}</TableCell>
                  <TableCell className="text-indigo-600 font-semibold">{bdt(Math.round(r.amount * commRate / 100))}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{r.paidAt || "—"}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{r.note || "—"}</TableCell>
                  <TableCell>
                    <Badge className={STATUS_COLORS[r.status]}>{STATUS_LABELS[r.status]}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
