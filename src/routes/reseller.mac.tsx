import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { Search, Wifi, ChevronLeft, ChevronRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { useMacBindings } from "@/lib/use-mac-reseller";
import { useResellerSession } from "@/lib/use-reseller-auth";
import { toBn } from "@/lib/isp-data";

export const Route = createFileRoute("/reseller/mac")({
  component: ResellerMacPage,
});

const PAGE_SIZE = 15;
const STATUS_COLORS: Record<string, string> = {
  active: "bg-emerald-500/15 text-emerald-700",
  suspended: "bg-amber-100 text-amber-700",
  expired: "bg-red-100 text-red-700",
};
const STATUS_LABELS: Record<string, string> = { active: "সক্রিয়", suspended: "স্থগিত", expired: "মেয়াদোত্তীর্ণ" };

function ResellerMacPage() {
  const session = useResellerSession();
  const allBindings = useMacBindings();
  const myId = session?.id ?? -1;
  const myBindings = useMemo(() => allBindings.filter((b) => b.resellerId === myId), [allBindings, myId]);

  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => myBindings.filter((b) =>
    (filterStatus === "all" || b.status === filterStatus) &&
    (b.clientName.toLowerCase().includes(search.toLowerCase()) || b.mac.toLowerCase().includes(search.toLowerCase()) || b.zone.includes(search))
  ), [myBindings, search, filterStatus]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE) || 1;
  const slice = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const activeCount = myBindings.filter((b) => b.status === "active").length;
  const suspendedCount = myBindings.filter((b) => b.status === "suspended").length;
  const expiredCount = myBindings.filter((b) => b.status === "expired").length;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">MAC বাইন্ডিং</h1>
        <p className="text-sm text-muted-foreground">আপনার অধীনে সকল MAC ঠিকানা</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <StatPill label="মোট MAC" value={toBn(myBindings.length)} color="indigo" />
        <StatPill label="সক্রিয়" value={toBn(activeCount)} color="emerald" />
        <StatPill label="স্থগিত/মেয়াদোত্তীর্ণ" value={toBn(suspendedCount + expiredCount)} color="amber" />
      </div>

      <div className="flex flex-wrap gap-2 items-center justify-between">
        <div className="flex gap-2 flex-wrap">
          <div className="relative w-56">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input placeholder="ক্লায়েন্ট, MAC, জোন..." className="pl-8" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>
          <Select value={filterStatus} onValueChange={(v) => { setFilterStatus(v); setPage(1); }}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">সব স্ট্যাটাস</SelectItem>
              <SelectItem value="active">সক্রিয়</SelectItem>
              <SelectItem value="suspended">স্থগিত</SelectItem>
              <SelectItem value="expired">মেয়াদোত্তীর্ণ</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <p className="text-sm text-muted-foreground">{toBn(filtered.length)} রেকর্ড</p>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>আইডি</TableHead>
                <TableHead>MAC ঠিকানা</TableHead>
                <TableHead>ক্লায়েন্ট নাম</TableHead>
                <TableHead>জোন</TableHead>
                <TableHead>প্যাকেজ</TableHead>
                <TableHead>ব্যান্ডউইথ</TableHead>
                <TableHead>যোগ তারিখ</TableHead>
                <TableHead>স্ট্যাটাস</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {slice.length === 0 && (
                <TableRow><TableCell colSpan={8} className="text-center py-12 text-muted-foreground">
                  <Wifi className="mx-auto mb-2 h-8 w-8 opacity-30" />
                  কোনো MAC বাইন্ডিং নেই
                </TableCell></TableRow>
              )}
              {slice.map((b) => (
                <TableRow key={b.id}>
                  <TableCell className="font-mono text-xs text-muted-foreground">{b.id}</TableCell>
                  <TableCell className="font-mono text-sm font-semibold">{b.mac}</TableCell>
                  <TableCell className="font-medium">{b.clientName}</TableCell>
                  <TableCell>{b.zone}</TableCell>
                  <TableCell>{b.pkg}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{toBn(b.bandwidthDown)}↓/{toBn(b.bandwidthUp)}↑ M</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{b.createdAt}</TableCell>
                  <TableCell><Badge className={STATUS_COLORS[b.status]}>{STATUS_LABELS[b.status]}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">পৃষ্ঠা {toBn(page)}/{toBn(totalPages)}</p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}><ChevronLeft className="h-4 w-4" />আগে</Button>
            <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>পরে<ChevronRight className="h-4 w-4" /></Button>
          </div>
        </div>
      )}
    </div>
  );
}

function StatPill({ label, value, color }: { label: string; value: string; color: string }) {
  const cls: Record<string, string> = {
    indigo: "border-indigo-200 bg-indigo-50 text-indigo-700",
    emerald: "border-emerald-200 bg-emerald-50 text-emerald-700",
    amber: "border-amber-200 bg-amber-50 text-amber-700",
  };
  return (
    <div className={`rounded-xl border p-4 ${cls[color]}`}>
      <p className="text-xs opacity-80">{label}</p>
      <p className="text-2xl font-bold">{value}</p>
    </div>
  );
}
