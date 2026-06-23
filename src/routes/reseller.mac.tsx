import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { Search, Wifi, ChevronLeft, ChevronRight, Power, PowerOff, DollarSign, X, Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { useMacBindings, addRecharge, updateMacBinding } from "@/lib/use-mac-reseller";
import { useResellerSession } from "@/lib/use-reseller-auth";
import { toBn, bdt } from "@/lib/isp-data";
import { toast } from "sonner";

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

type PayDialog = { macId: string; clientName: string } | null;

function ResellerMacPage() {
  const session = useResellerSession();
  const allBindings = useMacBindings();
  const myId = session?.id ?? -1;
  const myBindings = useMemo(() => allBindings.filter((b) => b.resellerId === myId), [allBindings, myId]);

  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [payDialog, setPayDialog] = useState<PayDialog>(null);

  const filtered = useMemo(() => myBindings.filter((b) =>
    (filterStatus === "all" || b.status === filterStatus) &&
    (b.clientName.toLowerCase().includes(search.toLowerCase()) || b.mac.toLowerCase().includes(search.toLowerCase()) || b.zone.includes(search))
  ), [myBindings, search, filterStatus]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE) || 1;
  const slice = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const activeCount = myBindings.filter((b) => b.status === "active").length;
  const suspendedCount = myBindings.filter((b) => b.status === "suspended").length;
  const expiredCount = myBindings.filter((b) => b.status === "expired").length;

  const handleToggle = (id: string, current: string, name: string) => {
    const next = current === "active" ? "suspended" : "active";
    setTogglingId(id);
    setTimeout(() => {
      updateMacBinding(id, { status: next });
      setTogglingId(null);
      toast.success(`${name} — ${next === "active" ? "সক্রিয়" : "স্থগিত"} করা হয়েছে`);
    }, 500);
  };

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
                <TableHead className="text-right">অ্যাকশন</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {slice.length === 0 && (
                <TableRow><TableCell colSpan={9} className="text-center py-12 text-muted-foreground">
                  <Wifi className="mx-auto mb-2 h-8 w-8 opacity-30" />
                  কোনো MAC বাইন্ডিং নেই
                </TableCell></TableRow>
              )}
              {slice.map((b) => {
                const isToggling = togglingId === b.id;
                const isActive = b.status === "active";
                return (
                  <TableRow key={b.id}>
                    <TableCell className="font-mono text-xs text-muted-foreground">{b.id}</TableCell>
                    <TableCell className="font-mono text-sm font-semibold">{b.mac}</TableCell>
                    <TableCell className="font-medium">{b.clientName}</TableCell>
                    <TableCell>{b.zone}</TableCell>
                    <TableCell>{b.pkg}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{toBn(b.bandwidthDown)}↓/{toBn(b.bandwidthUp)}↑ M</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{b.createdAt}</TableCell>
                    <TableCell><Badge className={STATUS_COLORS[b.status]}>{STATUS_LABELS[b.status]}</Badge></TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          disabled={isToggling}
                          onClick={() => handleToggle(b.id, b.status, b.clientName)}
                          title={isActive ? "স্থগিত করুন" : "সক্রিয় করুন"}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition disabled:opacity-50 ${
                            isActive
                              ? "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                              : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          }`}
                        >
                          {isToggling
                            ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
                            : isActive
                              ? <PowerOff className="h-3 w-3" />
                              : <Power className="h-3 w-3" />
                          }
                          {isActive ? "স্থগিত" : "সক্রিয়"}
                        </button>
                        <button
                          onClick={() => setPayDialog({ macId: b.id, clientName: b.clientName })}
                          title="রিচার্জ/পেমেন্ট যোগ করুন"
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100"
                        >
                          <DollarSign className="h-3 w-3" />
                          পেমেন্ট
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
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

      {payDialog && (
        <PaymentDialog
          resellerId={myId}
          clientName={payDialog.clientName}
          onClose={() => setPayDialog(null)}
        />
      )}
    </div>
  );
}

function PaymentDialog({ resellerId, clientName, onClose }: { resellerId: number; clientName: string; onClose: () => void }) {
  const today = new Date();
  const currentMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  const [amount, setAmount] = useState("");
  const [month, setMonth] = useState(currentMonth);
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<"paid" | "due" | "partial">("paid");
  const [saving, setSaving] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!amt || amt <= 0) { toast.error("সঠিক পরিমাণ দিন"); return; }
    setSaving(true);
    setTimeout(() => {
      addRecharge({
        resellerId,
        amount: amt,
        month,
        paidAt: status === "paid" ? today.toISOString().slice(0, 10) : "",
        note: note || `${clientName} — রিচার্জ`,
        status,
      });
      toast.success(`${clientName}-এর জন্য ${bdt(amt)} রিচার্জ যোগ হয়েছে`);
      setSaving(false);
      onClose();
    }, 500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <h2 className="font-semibold">পেমেন্ট যোগ করুন</h2>
            <p className="text-xs text-muted-foreground mt-0.5">{clientName}</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-accent"><X className="h-4 w-4" /></button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">মাস</label>
            <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} required />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">পরিমাণ (টাকা)</label>
            <Input type="number" min="1" placeholder="যেমন: ৫০০" value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">স্ট্যাটাস</label>
            <Select value={status} onValueChange={(v) => setStatus(v as "paid" | "due" | "partial")}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="paid">পরিশোধিত</SelectItem>
                <SelectItem value="due">বকেয়া</SelectItem>
                <SelectItem value="partial">আংশিক</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">নোট (ঐচ্ছিক)</label>
            <Input placeholder="বিস্তারিত..." value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div className="flex gap-2 pt-1">
            <Button type="button" variant="outline" className="flex-1" onClick={onClose}>বাতিল</Button>
            <Button type="submit" disabled={saving} className="flex-1 gap-1.5">
              {saving ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <Check className="h-4 w-4" />}
              সংরক্ষণ
            </Button>
          </div>
        </form>
      </div>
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
