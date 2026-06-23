import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo, useRef } from "react";
import {
  Plus, Pencil, Trash2, Search, Wifi, Users, DollarSign, BarChart3,
  ChevronLeft, ChevronRight, Activity, TrendingUp, Package, Star,
  Download, CheckCircle2, XCircle, Clock, Wallet, Network, FileSpreadsheet, FileText, Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { useLang } from "@/lib/i18n";
import { useUsers } from "@/lib/use-users";
import { zones, packages as STATIC_PKGS, bdt, toBn } from "@/lib/isp-data";
import {
  usePackages, useResellerPkgConfigs, useCommissionPayments,
  addPkg, updatePkg, deletePkg,
  upsertResellerPkgConfig, getResellerPkgConfig,
  addCommissionPayment, updateCommissionPayment, deleteCommissionPayment,
  type Pkg,
} from "@/lib/use-packages";
import {
  useMacBindings, useRecharges, useCommissionConfigs,
  addMacBinding, updateMacBinding, deleteMacBinding,
  addRecharge, updateRecharge, deleteRecharge,
  upsertCommissionConfig,
  RESELLER_NAMES,
  type MacBinding, type Recharge,
} from "@/lib/use-mac-reseller";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";

export const Route = createFileRoute("/admin/mac-reseller")({
  component: MacResellerPage,
  head: () => ({ meta: [{ title: "MAC রেসেলার — MYSOFTBD NET" }] }),
});

const PAGE_SIZE = 10;
const PIE_COLORS = ["#6366f1", "#10b981", "#f59e0b", "#ef4444"];
const STATUS_COLORS: Record<string, string> = {
  active: "bg-emerald-500/15 text-emerald-700",
  suspended: "bg-amber-500/15 text-amber-700",
  expired: "bg-red-500/15 text-red-700",
  paid: "bg-emerald-500/15 text-emerald-700",
  due: "bg-red-500/15 text-red-700",
  partial: "bg-amber-500/15 text-amber-700",
};
const STATUS_BN: Record<string, string> = {
  active: "সক্রিয়", suspended: "স্থগিত", expired: "মেয়াদোত্তীর্ণ",
  paid: "পরিশোধিত", due: "বকেয়া", partial: "আংশিক",
};

// ─── helpers ──────────────────────────────────────────────────────────────────

function Stat({ label, value, icon, sub }: { label: string; value: string | number; icon: React.ReactNode; sub?: string }) {
  return (
    <Card>
      <CardContent className="flex items-center justify-between p-4">
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="text-2xl font-bold">{value}</p>
          {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
        </div>
        <div className="h-10 w-10 rounded-xl bg-muted grid place-items-center text-primary">{icon}</div>
      </CardContent>
    </Card>
  );
}

function StatusBadge({ status }: { status: string }) {
  return <Badge className={`${STATUS_COLORS[status] ?? ""} border-0 font-medium`}>{STATUS_BN[status] ?? status}</Badge>;
}

// ─── Main page ────────────────────────────────────────────────────────────────

function MacResellerPage() {
  const { t } = useLang();
  const [tab, setTab] = useState("mac");

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <Network className="h-6 w-6 text-primary" />
          {t("MAC রেসেলার", "MAC Reseller")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("MAC বাইন্ডিং ভিত্তিক রেসেলার ব্যবস্থাপনা", "MAC binding based reseller management")}</p>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex-wrap h-auto gap-1">
          <TabsTrigger value="mac">{t("MAC বাইন্ডিং", "MAC Binding")}</TabsTrigger>
          <TabsTrigger value="panel">{t("রেসেলার প্যানেল", "Reseller Panel")}</TabsTrigger>
          <TabsTrigger value="packages">{t("প্যাকেজ", "Packages")}</TabsTrigger>
          <TabsTrigger value="commission">{t("কমিশন", "Commission")}</TabsTrigger>
          <TabsTrigger value="recharge">{t("রিচার্জ", "Recharge")}</TabsTrigger>
          <TabsTrigger value="bandwidth">{t("ব্যান্ডউইথ", "Bandwidth")}</TabsTrigger>
          <TabsTrigger value="report">{t("রিপোর্ট", "Report")}</TabsTrigger>
        </TabsList>

        <TabsContent value="mac" className="mt-4"><MacBindingTab /></TabsContent>
        <TabsContent value="panel" className="mt-4"><ResellerPanelTab /></TabsContent>
        <TabsContent value="packages" className="mt-4"><PackagesTab /></TabsContent>
        <TabsContent value="commission" className="mt-4"><CommissionTab /></TabsContent>
        <TabsContent value="recharge" className="mt-4"><RechargeTab /></TabsContent>
        <TabsContent value="bandwidth" className="mt-4"><BandwidthTab /></TabsContent>
        <TabsContent value="report" className="mt-4"><ReportTab /></TabsContent>
      </Tabs>
    </div>
  );
}

// ─── Tab 1: MAC Binding ───────────────────────────────────────────────────────

const emptyBinding: Omit<MacBinding, "id" | "createdAt"> = {
  mac: "", clientName: "", resellerId: 5, zone: zones[0], pkg: STATIC_PKGS[0].name,
  bandwidthDown: 10, bandwidthUp: 10, status: "active",
};

function MacBindingTab() {
  const { t } = useLang();
  const bindings = useMacBindings();
  const users = useUsers();
  const resellers = useMemo(() => users.filter((u) => u.isReseller), [users]);
  const allPkgs = usePackages();
  const rpcConfigs = useResellerPkgConfigs();

  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [resellerFilter, setResellerFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<MacBinding | null>(null);
  const [draft, setDraft] = useState<Omit<MacBinding, "id" | "createdAt">>(emptyBinding);

  const filtered = useMemo(() => {
    const q2 = q.trim().toLowerCase();
    return bindings.filter((b) => {
      if (statusFilter !== "all" && b.status !== statusFilter) return false;
      if (resellerFilter !== "all" && String(b.resellerId) !== resellerFilter) return false;
      return !q2 || b.mac.toLowerCase().includes(q2) || b.clientName.toLowerCase().includes(q2);
    });
  }, [bindings, q, statusFilter, resellerFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const list = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const openNew = () => { setEditing(null); setDraft(emptyBinding); setOpen(true); };
  const openEdit = (b: MacBinding) => { setEditing(b); setDraft({ mac: b.mac, clientName: b.clientName, resellerId: b.resellerId, zone: b.zone, pkg: b.pkg, bandwidthDown: b.bandwidthDown, bandwidthUp: b.bandwidthUp, status: b.status }); setOpen(true); };

  const save = () => {
    if (!draft.mac.trim() || !draft.clientName.trim()) { toast.error(t("MAC ও ক্লায়েন্ট নাম দিন", "MAC and client name required")); return; }
    const macRegex = /^([0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}$/;
    if (!macRegex.test(draft.mac)) { toast.error(t("সঠিক MAC ফরম্যাট দিন (XX:XX:XX:XX:XX:XX)", "Invalid MAC format")); return; }
    if (editing) { updateMacBinding(editing.id, draft); toast.success(t("আপডেট হয়েছে", "Updated")); }
    else { addMacBinding(draft); toast.success(t("MAC বাইন্ডিং যোগ হয়েছে", "MAC binding added")); }
    setOpen(false);
  };

  const counts = useMemo(() => ({
    total: bindings.length,
    active: bindings.filter((b) => b.status === "active").length,
    suspended: bindings.filter((b) => b.status === "suspended").length,
  }), [bindings]);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label={t("মোট MAC", "Total MACs")} value={toBn(counts.total)} icon={<Wifi className="h-5 w-5" />} />
        <Stat label={t("সক্রিয়", "Active")} value={toBn(counts.active)} icon={<CheckCircle2 className="h-5 w-5 text-emerald-500" />} />
        <Stat label={t("স্থগিত", "Suspended")} value={toBn(counts.suspended)} icon={<XCircle className="h-5 w-5 text-amber-500" />} />
      </div>

      <Card>
        <CardHeader className="pb-2">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-base">{t("MAC বাইন্ডিং লিস্ট", "MAC Binding List")}</CardTitle>
            <div className="flex flex-wrap gap-2 items-center">
              <Select value={resellerFilter} onValueChange={(v) => { setResellerFilter(v); setPage(1); }}>
                <SelectTrigger className="h-9 w-[150px]"><SelectValue placeholder={t("সব রেসেলার", "All Resellers")} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("সব রেসেলার", "All Resellers")}</SelectItem>
                  {resellers.map((r) => <SelectItem key={r.id} value={String(r.id)}>{r.name}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
                <SelectTrigger className="h-9 w-[130px]"><SelectValue placeholder={t("স্ট্যাটাস", "Status")} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("সব", "All")}</SelectItem>
                  <SelectItem value="active">{t("সক্রিয়", "Active")}</SelectItem>
                  <SelectItem value="suspended">{t("স্থগিত", "Suspended")}</SelectItem>
                  <SelectItem value="expired">{t("মেয়াদোত্তীর্ণ", "Expired")}</SelectItem>
                </SelectContent>
              </Select>
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder={t("MAC / নাম খুঁজুন...", "Search MAC / name...")} className="pl-8 h-9 w-52" />
              </div>
              <Button onClick={openNew} className="gap-1 h-9"><Plus className="h-4 w-4" />{t("নতুন", "New")}</Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>{t("MAC ঠিকানা", "MAC Address")}</TableHead>
                  <TableHead>{t("ক্লায়েন্ট", "Client")}</TableHead>
                  <TableHead>{t("রেসেলার", "Reseller")}</TableHead>
                  <TableHead>{t("জোন", "Zone")}</TableHead>
                  <TableHead>{t("প্যাকেজ", "Package")}</TableHead>
                  <TableHead>{t("স্ট্যাটাস", "Status")}</TableHead>
                  <TableHead>{t("যোগ তারিখ", "Added")}</TableHead>
                  <TableHead className="text-right">{t("অ্যাকশন", "Actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((b, i) => (
                  <TableRow key={b.id}>
                    <TableCell className="text-muted-foreground text-xs">{b.id}</TableCell>
                    <TableCell className="font-mono text-xs font-semibold">{b.mac}</TableCell>
                    <TableCell className="font-medium">{b.clientName}</TableCell>
                    <TableCell className="text-sm">{resellers.find((r) => r.id === b.resellerId)?.name ?? RESELLER_NAMES[b.resellerId] ?? `#${b.resellerId}`}</TableCell>
                    <TableCell className="text-sm">{b.zone}</TableCell>
                    <TableCell className="text-sm">{b.pkg}</TableCell>
                    <TableCell><StatusBadge status={b.status} /></TableCell>
                    <TableCell className="text-xs text-muted-foreground">{b.createdAt}</TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex gap-1">
                        <Button size="icon" variant="ghost" onClick={() => openEdit(b)}><Pencil className="h-4 w-4" /></Button>
                        <Button size="icon" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => { if (confirm(t("এই MAC বাইন্ডিং মুছবেন?", "Delete this MAC binding?"))) { deleteMacBinding(b.id); toast.success(t("মুছে ফেলা হয়েছে", "Deleted")); } }}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {list.length === 0 && <TableRow><TableCell colSpan={9} className="text-center text-muted-foreground py-10">{t("কোনো MAC বাইন্ডিং পাওয়া যায়নি", "No MAC bindings found")}</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
          <Pagination page={safePage} totalPages={totalPages} total={filtered.length} onChange={setPage} />
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{editing ? t("MAC বাইন্ডিং এডিট", "Edit MAC Binding") : t("নতুন MAC বাইন্ডিং", "New MAC Binding")}</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-2">
            <Field label={t("MAC ঠিকানা", "MAC Address")}>
              <Input placeholder="AA:BB:CC:DD:EE:FF" value={draft.mac} onChange={(e) => setDraft({ ...draft, mac: e.target.value.toUpperCase() })} className="font-mono" />
            </Field>
            <Field label={t("ক্লায়েন্ট নাম", "Client Name")}>
              <Input placeholder={t("ক্লায়েন্টের নাম", "Client name")} value={draft.clientName} onChange={(e) => setDraft({ ...draft, clientName: e.target.value })} />
            </Field>
            <Field label={t("রেসেলার", "Reseller")}>
              <Select value={String(draft.resellerId)} onValueChange={(v) => setDraft({ ...draft, resellerId: Number(v) })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{resellers.map((r) => <SelectItem key={r.id} value={String(r.id)}>{r.name}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label={t("জোন", "Zone")}>
                <Select value={draft.zone} onValueChange={(v) => setDraft({ ...draft, zone: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{zones.map((z) => <SelectItem key={z} value={z}>{z}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
              <Field label={t("প্যাকেজ", "Package")}>
                <Select value={draft.pkg} onValueChange={(v) => setDraft({ ...draft, pkg: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(() => {
                      const cfg = rpcConfigs.find((c) => c.resellerId === draft.resellerId);
                      const visible = cfg && cfg.pkgIds.length > 0 ? allPkgs.filter((p) => cfg.pkgIds.includes(p.id)) : allPkgs;
                      return visible.map((p) => <SelectItem key={p.id} value={p.name}>{p.name}</SelectItem>);
                    })()}
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label={t("ডাউনলোড (Mbps)", "Download (Mbps)")}>
                <Input type="number" min={1} value={draft.bandwidthDown} onChange={(e) => setDraft({ ...draft, bandwidthDown: Number(e.target.value) })} />
              </Field>
              <Field label={t("আপলোড (Mbps)", "Upload (Mbps)")}>
                <Input type="number" min={1} value={draft.bandwidthUp} onChange={(e) => setDraft({ ...draft, bandwidthUp: Number(e.target.value) })} />
              </Field>
            </div>
            <Field label={t("স্ট্যাটাস", "Status")}>
              <Select value={draft.status} onValueChange={(v) => setDraft({ ...draft, status: v as MacBinding["status"] })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">{t("সক্রিয়", "Active")}</SelectItem>
                  <SelectItem value="suspended">{t("স্থগিত", "Suspended")}</SelectItem>
                  <SelectItem value="expired">{t("মেয়াদোত্তীর্ণ", "Expired")}</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>{t("বাতিল", "Cancel")}</Button>
            <Button onClick={save}>{editing ? t("আপডেট", "Update") : t("যোগ করুন", "Add")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Tab 2: Reseller Panel ────────────────────────────────────────────────────

function ResellerPanelTab() {
  const { t } = useLang();
  const users = useUsers();
  const bindings = useMacBindings();
  const recharges = useRecharges();
  const commissions = useCommissionConfigs();

  const resellers = useMemo(() => users.filter((u) => u.isReseller), [users]);

  const rows = useMemo(() => resellers.map((r) => {
    const macs = bindings.filter((b) => b.resellerId === r.id);
    const totalRecharge = recharges.filter((rc) => rc.resellerId === r.id).reduce((s, rc) => s + rc.amount, 0);
    const commRate = commissions.find((c) => c.resellerId === r.id)?.rate ?? 0;
    const commission = Math.round(totalRecharge * commRate / 100);
    return { ...r, totalMacs: macs.length, activeMacs: macs.filter((b) => b.status === "active").length, totalRecharge, commission, commRate };
  }), [resellers, bindings, recharges, commissions]);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <Stat label={t("মোট রেসেলার", "Total Resellers")} value={toBn(resellers.length)} icon={<Users className="h-5 w-5" />} />
        <Stat label={t("মোট MAC", "Total MACs")} value={toBn(bindings.length)} icon={<Wifi className="h-5 w-5" />} />
        <Stat label={t("মোট রিচার্জ", "Total Recharge")} value={bdt(rows.reduce((s, r) => s + r.totalRecharge, 0))} icon={<Wallet className="h-5 w-5 text-emerald-500" />} />
        <Stat label={t("মোট কমিশন", "Total Commission")} value={bdt(rows.reduce((s, r) => s + r.commission, 0))} icon={<TrendingUp className="h-5 w-5 text-indigo-500" />} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {rows.map((r) => (
          <Card key={r.id} className="overflow-hidden">
            <CardHeader className="pb-3 bg-gradient-to-r from-primary/5 to-transparent">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">{r.name}</CardTitle>
                  <p className="text-xs text-muted-foreground">@{r.username} · {r.phone}</p>
                </div>
                <Badge className={r.status === "active" ? "bg-emerald-500/15 text-emerald-700 border-0" : "border-0"}>
                  {r.status === "active" ? t("সক্রিয়", "Active") : t("নিষ্ক্রিয়", "Inactive")}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="pt-4 grid grid-cols-2 gap-3">
              <MiniStat label={t("মোট MAC", "Total MACs")} value={toBn(r.totalMacs)} />
              <MiniStat label={t("সক্রিয় MAC", "Active MACs")} value={toBn(r.activeMacs)} color="emerald" />
              <MiniStat label={t("মোট রিচার্জ", "Total Recharge")} value={bdt(r.totalRecharge)} />
              <MiniStat label={t(`কমিশন (${r.commRate}%)`, `Commission (${r.commRate}%)`)} value={bdt(r.commission)} color="indigo" />
            </CardContent>
          </Card>
        ))}
        {rows.length === 0 && (
          <div className="col-span-2 text-center py-12 text-muted-foreground">{t("কোনো রেসেলার পাওয়া যায়নি", "No resellers found")}</div>
        )}
      </div>
    </div>
  );
}

function MiniStat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="rounded-lg bg-muted/40 p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`font-bold text-sm mt-0.5 ${color === "emerald" ? "text-emerald-600" : color === "indigo" ? "text-indigo-600" : ""}`}>{value}</p>
    </div>
  );
}

// ─── Tab 3: Commission ────────────────────────────────────────────────────────

const EMPTY_CP = { resellerId: 0, month: new Date().toISOString().slice(0, 7), amount: 0, paidAt: new Date().toISOString().slice(0, 10), note: "", status: "paid" as const };

function CommissionTab() {
  const { t } = useLang();
  const users = useUsers();
  const recharges = useRecharges();
  const commissions = useCommissionConfigs();
  const commPayments = useCommissionPayments();
  const resellers = useMemo(() => users.filter((u) => u.isReseller), [users]);

  // Rate editing
  const [editingRateId, setEditingRateId] = useState<number | null>(null);
  const [rateInput, setRateInput] = useState("");

  // Payment dialog
  const [payOpen, setPayOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<typeof commPayments[0] | null>(null);
  const [payDraft, setPayDraft] = useState(EMPTY_CP);

  const [monthFilter, setMonthFilter] = useState("all");
  const [resellerFilter, setResellerFilter] = useState("all");

  const rows = useMemo(() => resellers.map((r) => {
    const rate = commissions.find((c) => c.resellerId === r.id)?.rate ?? 0;
    const totalCollection = recharges.filter((rc) => rc.resellerId === r.id).reduce((s, rc) => s + rc.amount, 0);
    const commission = Math.round(totalCollection * rate / 100);
    const paidRecharges = recharges.filter((rc) => rc.resellerId === r.id && rc.status === "paid").reduce((s, rc) => s + rc.amount, 0);
    return { ...r, rate, totalCollection, commission, paidRecharges };
  }), [resellers, commissions, recharges]);

  // Monthly breakdown: group recharges by reseller × month
  const monthlyRows = useMemo(() => {
    const map = new Map<string, { resellerId: number; month: string; amount: number }>();
    recharges.forEach((rc) => {
      const month = rc.paidAt?.slice(0, 7) || rc.month || "2025-01";
      const key = `${rc.resellerId}::${month}`;
      const existing = map.get(key);
      if (existing) existing.amount += rc.amount;
      else map.set(key, { resellerId: rc.resellerId, month, amount: rc.amount });
    });
    return Array.from(map.values()).map((entry) => {
      const rate = commissions.find((c) => c.resellerId === entry.resellerId)?.rate ?? 0;
      const commission = Math.round(entry.amount * rate / 100);
      const payment = commPayments.find((p) => p.resellerId === entry.resellerId && p.month === entry.month);
      return { ...entry, rate, commission, payment };
    }).sort((a, b) => b.month.localeCompare(a.month) || a.resellerId - b.resellerId);
  }, [recharges, commissions, commPayments]);

  const availableMonths = useMemo(() => [...new Set(monthlyRows.map((r) => r.month))].sort((a, b) => b.localeCompare(a)), [monthlyRows]);

  const filteredMonthly = useMemo(() => monthlyRows.filter((r) => {
    if (monthFilter !== "all" && r.month !== monthFilter) return false;
    if (resellerFilter !== "all" && String(r.resellerId) !== resellerFilter) return false;
    return true;
  }), [monthlyRows, monthFilter, resellerFilter]);

  const startEdit = (r: typeof rows[0]) => { setEditingRateId(r.id); setRateInput(String(r.rate)); };
  const saveRate = (id: number) => {
    const v = parseFloat(rateInput);
    if (isNaN(v) || v < 0 || v > 100) { toast.error(t("০–১০০ এর মধ্যে হার দিন", "Enter rate between 0–100")); return; }
    upsertCommissionConfig(id, v);
    toast.success(t("কমিশন রেট আপডেট হয়েছে", "Commission rate updated"));
    setEditingRateId(null);
  };

  const openAddPayment = (resellerId: number, month: string, commission: number) => {
    setEditingPayment(null);
    setPayDraft({ ...EMPTY_CP, resellerId, month, amount: commission });
    setPayOpen(true);
  };
  const openEditPayment = (p: typeof commPayments[0]) => {
    setEditingPayment(p);
    setPayDraft({ resellerId: p.resellerId, month: p.month, amount: p.amount, paidAt: p.paidAt, note: p.note, status: p.status });
    setPayOpen(true);
  };
  const savePay = () => {
    if (!payDraft.resellerId) { toast.error(t("রেসেলার নির্বাচন করুন", "Select reseller")); return; }
    if (editingPayment) { updateCommissionPayment(editingPayment.id, payDraft); toast.success(t("আপডেট হয়েছে", "Updated")); }
    else { addCommissionPayment(payDraft); toast.success(t("পেমেন্ট রেকর্ড হয়েছে", "Payment recorded")); }
    setPayOpen(false);
  };

  const totalUnpaid = filteredMonthly.filter((r) => !r.payment || r.payment.status === "due").reduce((s, r) => s + r.commission, 0);
  const totalPaid = commPayments.reduce((s, p) => s + p.amount, 0);

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="grid gap-3 sm:grid-cols-4">
        <Stat label={t("মোট কালেকশন", "Total Collection")} value={bdt(rows.reduce((s, r) => s + r.totalCollection, 0))} icon={<DollarSign className="h-5 w-5" />} />
        <Stat label={t("মোট কমিশন", "Total Commission")} value={bdt(rows.reduce((s, r) => s + r.commission, 0))} icon={<TrendingUp className="h-5 w-5 text-indigo-500" />} />
        <Stat label={t("পরিশোধিত কমিশন", "Paid Commission")} value={bdt(totalPaid)} icon={<CheckCircle2 className="h-5 w-5 text-emerald-500" />} />
        <Stat label={t("বকেয়া কমিশন", "Due Commission")} value={bdt(totalUnpaid)} icon={<XCircle className="h-5 w-5 text-amber-500" />} />
      </div>

      {/* Rate management table */}
      <Card>
        <CardHeader><CardTitle className="text-base">{t("কমিশন রেট পরিচালনা", "Commission Rate Management")}</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("রেসেলার", "Reseller")}</TableHead>
                <TableHead>{t("মোট রিচার্জ", "Total Recharge")}</TableHead>
                <TableHead>{t("পরিশোধিত রিচার্জ", "Paid Recharge")}</TableHead>
                <TableHead>{t("কমিশন হার (%)", "Commission Rate (%)")}</TableHead>
                <TableHead>{t("কমিশন পরিমাণ", "Commission Amount")}</TableHead>
                <TableHead className="text-right">{t("অ্যাকশন", "Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{r.name}<br /><span className="text-xs text-muted-foreground">@{r.username}</span></TableCell>
                  <TableCell>{bdt(r.totalCollection)}</TableCell>
                  <TableCell className="text-emerald-600 font-medium">{bdt(r.paidRecharges)}</TableCell>
                  <TableCell>
                    {editingRateId === r.id ? (
                      <div className="flex items-center gap-2">
                        <Input type="number" min={0} max={100} value={rateInput} onChange={(e) => setRateInput(e.target.value)} className="h-8 w-20" />
                        <Button size="sm" onClick={() => saveRate(r.id)}>{t("সেভ", "Save")}</Button>
                        <Button size="sm" variant="outline" onClick={() => setEditingRateId(null)}>{t("বাতিল", "Cancel")}</Button>
                      </div>
                    ) : (
                      <span className="font-semibold text-indigo-600">{r.rate}%</span>
                    )}
                  </TableCell>
                  <TableCell className="font-bold text-indigo-600">{bdt(r.commission)}</TableCell>
                  <TableCell className="text-right">
                    {editingRateId !== r.id && <Button size="sm" variant="outline" onClick={() => startEdit(r)}><Pencil className="h-3.5 w-3.5 mr-1" />{t("হার পরিবর্তন", "Edit Rate")}</Button>}
                  </TableCell>
                </TableRow>
              ))}
              {rows.length === 0 && <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">{t("কোনো রেসেলার নেই", "No resellers")}</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Monthly commission tracking */}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-base">{t("মাসিক কমিশন ট্র্যাকিং", "Monthly Commission Tracking")}</CardTitle>
            <div className="flex flex-wrap gap-2">
              <Select value={resellerFilter} onValueChange={setResellerFilter}>
                <SelectTrigger className="h-9 w-[150px]"><SelectValue placeholder={t("সব রেসেলার", "All Resellers")} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("সব রেসেলার", "All Resellers")}</SelectItem>
                  {resellers.map((r) => <SelectItem key={r.id} value={String(r.id)}>{r.name}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={monthFilter} onValueChange={setMonthFilter}>
                <SelectTrigger className="h-9 w-[140px]"><SelectValue placeholder={t("সব মাস", "All Months")} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("সব মাস", "All Months")}</SelectItem>
                  {availableMonths.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                </SelectContent>
              </Select>
              <Button size="sm" className="h-9 gap-1" onClick={() => { setEditingPayment(null); setPayDraft(EMPTY_CP); setPayOpen(true); }}>
                <Plus className="h-4 w-4" />{t("পেমেন্ট যোগ", "Add Payment")}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("রেসেলার", "Reseller")}</TableHead>
                <TableHead>{t("মাস", "Month")}</TableHead>
                <TableHead>{t("রিচার্জ", "Recharge")}</TableHead>
                <TableHead>{t("হার", "Rate")}</TableHead>
                <TableHead>{t("কমিশন", "Commission")}</TableHead>
                <TableHead>{t("স্ট্যাটাস", "Status")}</TableHead>
                <TableHead className="text-right">{t("অ্যাকশন", "Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredMonthly.map((r, i) => {
                const reseller = resellers.find((rs) => rs.id === r.resellerId);
                const isPaid = r.payment && r.payment.status === "paid";
                const isPartial = r.payment && r.payment.status === "partial";
                return (
                  <TableRow key={i}>
                    <TableCell className="font-medium">{reseller?.name ?? `#${r.resellerId}`}</TableCell>
                    <TableCell className="font-mono text-sm">{r.month}</TableCell>
                    <TableCell>{bdt(r.amount)}</TableCell>
                    <TableCell className="text-indigo-600">{r.rate}%</TableCell>
                    <TableCell className="font-bold text-indigo-600">{bdt(r.commission)}</TableCell>
                    <TableCell>
                      {isPaid ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 bg-emerald-50 rounded-full px-2 py-0.5"><CheckCircle2 className="h-3 w-3" />{t("পরিশোধিত", "Paid")}</span>
                      ) : isPartial ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 bg-amber-50 rounded-full px-2 py-0.5"><Clock className="h-3 w-3" />{t("আংশিক", "Partial")} {bdt(r.payment!.amount)}</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-red-600 bg-red-50 rounded-full px-2 py-0.5"><XCircle className="h-3 w-3" />{t("বকেয়া", "Due")}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex gap-1">
                        {r.payment ? (
                          <>
                            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => openEditPayment(r.payment!)}><Pencil className="h-3 w-3 mr-1" />{t("এডিট", "Edit")}</Button>
                            <Button size="sm" variant="ghost" className="h-7 text-xs text-destructive" onClick={() => { if (confirm(t("মুছবেন?", "Delete?"))) { deleteCommissionPayment(r.payment!.id); toast.success(t("মুছে ফেলা হয়েছে", "Deleted")); } }}><Trash2 className="h-3 w-3" /></Button>
                          </>
                        ) : (
                          <Button size="sm" className="h-7 text-xs gap-1" onClick={() => openAddPayment(r.resellerId, r.month, r.commission)}>
                            <CheckCircle2 className="h-3 w-3" />{t("পরিশোধিত করুন", "Mark Paid")}
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
              {filteredMonthly.length === 0 && <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-8">{t("কোনো ডেটা নেই", "No data")}</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Commission payment history */}
      {commPayments.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base">{t("পেমেন্ট ইতিহাস", "Payment History")}</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("আইডি", "ID")}</TableHead>
                  <TableHead>{t("রেসেলার", "Reseller")}</TableHead>
                  <TableHead>{t("মাস", "Month")}</TableHead>
                  <TableHead>{t("পরিমাণ", "Amount")}</TableHead>
                  <TableHead>{t("পেমেন্ট তারিখ", "Paid At")}</TableHead>
                  <TableHead>{t("নোট", "Note")}</TableHead>
                  <TableHead>{t("স্ট্যাটাস", "Status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[...commPayments].sort((a, b) => b.paidAt.localeCompare(a.paidAt)).map((p) => {
                  const reseller = resellers.find((r) => r.id === p.resellerId);
                  return (
                    <TableRow key={p.id}>
                      <TableCell className="text-xs text-muted-foreground">{p.id}</TableCell>
                      <TableCell className="font-medium">{reseller?.name ?? `#${p.resellerId}`}</TableCell>
                      <TableCell className="font-mono text-sm">{p.month}</TableCell>
                      <TableCell className="font-bold text-emerald-600">{bdt(p.amount)}</TableCell>
                      <TableCell className="text-sm">{p.paidAt}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{p.note || "—"}</TableCell>
                      <TableCell>
                        {p.status === "paid" ? <span className="text-xs font-medium text-emerald-600">{t("পরিশোধিত", "Paid")}</span>
                          : p.status === "partial" ? <span className="text-xs font-medium text-amber-600">{t("আংশিক", "Partial")}</span>
                          : <span className="text-xs font-medium text-red-600">{t("বকেয়া", "Due")}</span>}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Add/Edit commission payment dialog */}
      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editingPayment ? t("পেমেন্ট এডিট", "Edit Payment") : t("কমিশন পেমেন্ট রেকর্ড", "Record Commission Payment")}</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-2">
            <Field label={t("রেসেলার", "Reseller")}>
              <Select value={String(payDraft.resellerId)} onValueChange={(v) => setPayDraft({ ...payDraft, resellerId: Number(v) })}>
                <SelectTrigger><SelectValue placeholder={t("রেসেলার নির্বাচন করুন", "Select reseller")} /></SelectTrigger>
                <SelectContent>{resellers.map((r) => <SelectItem key={r.id} value={String(r.id)}>{r.name}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label={t("মাস", "Month")}>
                <Input type="month" value={payDraft.month} onChange={(e) => setPayDraft({ ...payDraft, month: e.target.value })} />
              </Field>
              <Field label={t("পরিমাণ (৳)", "Amount (৳)")}>
                <Input type="number" min={0} value={payDraft.amount} onChange={(e) => setPayDraft({ ...payDraft, amount: Number(e.target.value) })} />
              </Field>
            </div>
            <Field label={t("পেমেন্ট তারিখ", "Payment Date")}>
              <Input type="date" value={payDraft.paidAt} onChange={(e) => setPayDraft({ ...payDraft, paidAt: e.target.value })} />
            </Field>
            <Field label={t("নোট", "Note")}>
              <Input placeholder={t("ঐচ্ছিক নোট...", "Optional note...")} value={payDraft.note} onChange={(e) => setPayDraft({ ...payDraft, note: e.target.value })} />
            </Field>
            <Field label={t("স্ট্যাটাস", "Status")}>
              <Select value={payDraft.status} onValueChange={(v) => setPayDraft({ ...payDraft, status: v as typeof payDraft.status })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="paid">{t("পরিশোধিত", "Paid")}</SelectItem>
                  <SelectItem value="partial">{t("আংশিক", "Partial")}</SelectItem>
                  <SelectItem value="due">{t("বকেয়া", "Due")}</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPayOpen(false)}>{t("বাতিল", "Cancel")}</Button>
            <Button onClick={savePay}>{editingPayment ? t("আপডেট", "Update") : t("সেভ করুন", "Save")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Tab: Packages ─────────────────────────────────────────────────────────────

const PKG_COLORS = [
  { label: "আকাশী (Sky Blue)", value: "from-sky-400 to-blue-600" },
  { label: "বেগুনি (Purple)", value: "from-fuchsia-500 to-purple-600" },
  { label: "সবুজ (Green)", value: "from-emerald-400 to-teal-600" },
  { label: "কমলা (Orange)", value: "from-orange-400 to-rose-600" },
  { label: "নীল (Indigo)", value: "from-indigo-500 to-violet-700" },
];

const EMPTY_PKG: Omit<Pkg, "id"> = { name: "", down: 10, up: 10, price: 500, setup: 0, popular: false, color: PKG_COLORS[0].value };

function PackagesTab() {
  const { t } = useLang();
  const allPkgs = usePackages();
  const users = useUsers();
  const rpcConfigs = useResellerPkgConfigs();
  const resellers = useMemo(() => users.filter((u) => u.isReseller), [users]);

  // Add/Edit package dialog
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Pkg | null>(null);
  const [draft, setDraft] = useState<Omit<Pkg, "id">>(EMPTY_PKG);

  // Reseller settings dialog
  const [rsOpen, setRsOpen] = useState(false);
  const [rsPkg, setRsPkg] = useState<Pkg | null>(null);
  // { [resellerId]: { enabled, customPrice } }
  const [rsSettings, setRsSettings] = useState<Record<number, { enabled: boolean; customPrice: string }>>({});

  const openAdd = () => { setEditing(null); setDraft(EMPTY_PKG); setOpen(true); };
  const openEdit = (p: Pkg) => { setEditing(p); setDraft({ name: p.name, down: p.down, up: p.up, price: p.price, setup: p.setup, popular: p.popular, color: p.color }); setOpen(true); };

  const savePkg = () => {
    if (!draft.name.trim()) { toast.error(t("প্যাকেজের নাম দিন", "Enter package name")); return; }
    if (draft.down < 1 || draft.up < 1) { toast.error(t("ব্যান্ডউইথ কমপক্ষে ১ Mbps হতে হবে", "Bandwidth must be at least 1 Mbps")); return; }
    if (editing) { updatePkg(editing.id, draft); toast.success(t("প্যাকেজ আপডেট হয়েছে", "Package updated")); }
    else { addPkg(draft); toast.success(t("প্যাকেজ যোগ হয়েছে", "Package added")); }
    setOpen(false);
  };

  const openResellerSettings = (p: Pkg) => {
    setRsPkg(p);
    const init: Record<number, { enabled: boolean; customPrice: string }> = {};
    resellers.forEach((r) => {
      const cfg = rpcConfigs.find((c) => c.resellerId === r.id);
      const enabled = !cfg || cfg.pkgIds.length === 0 || cfg.pkgIds.includes(p.id);
      const customPrice = cfg?.customPrices[p.id] != null ? String(cfg.customPrices[p.id]) : "";
      init[r.id] = { enabled, customPrice };
    });
    setRsSettings(init);
    setRsOpen(true);
  };

  const saveResellerSettings = () => {
    if (!rsPkg) return;
    resellers.forEach((r) => {
      const s = rsSettings[r.id];
      const existing = rpcConfigs.find((c) => c.resellerId === r.id);
      const currentPkgIds = existing?.pkgIds ?? [];
      const currentPrices = existing?.customPrices ?? {};

      let newPkgIds = currentPkgIds.length === 0 ? allPkgs.map((p) => p.id) : [...currentPkgIds];
      if (s.enabled) { if (!newPkgIds.includes(rsPkg.id)) newPkgIds.push(rsPkg.id); }
      else { newPkgIds = newPkgIds.filter((id) => id !== rsPkg.id); }
      // If all enabled = same as "all packages" → set to empty for simplicity
      if (newPkgIds.length === allPkgs.length) newPkgIds = [];

      const newPrices = { ...currentPrices };
      if (s.customPrice && !isNaN(Number(s.customPrice)) && Number(s.customPrice) > 0) {
        newPrices[rsPkg.id] = Number(s.customPrice);
      } else {
        delete newPrices[rsPkg.id];
      }
      upsertResellerPkgConfig(r.id, { pkgIds: newPkgIds, customPrices: newPrices });
    });
    toast.success(t("রেসেলার সেটিং সেভ হয়েছে", "Reseller settings saved"));
    setRsOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label={t("মোট প্যাকেজ", "Total Packages")} value={toBn(allPkgs.length)} icon={<Package className="h-5 w-5 text-blue-500" />} />
        <Stat label={t("জনপ্রিয় প্যাকেজ", "Popular Packages")} value={toBn(allPkgs.filter((p) => p.popular).length)} icon={<Star className="h-5 w-5 text-amber-500" />} />
        <Stat label={t("সর্বনিম্ন মূল্য", "Lowest Price")} value={allPkgs.length ? bdt(Math.min(...allPkgs.map((p) => p.price))) : "—"} icon={<DollarSign className="h-5 w-5 text-emerald-500" />} />
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">{t("প্যাকেজ তালিকা", "Package List")}</CardTitle>
            <Button onClick={openAdd} className="gap-1 h-9"><Plus className="h-4 w-4" />{t("নতুন প্যাকেজ", "New Package")}</Button>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("আইডি", "ID")}</TableHead>
                <TableHead>{t("নাম", "Name")}</TableHead>
                <TableHead>{t("ডাউন↓ / আপ↑", "Down↓ / Up↑")}</TableHead>
                <TableHead>{t("মাসিক মূল্য", "Monthly Price")}</TableHead>
                <TableHead>{t("সেটআপ ফি", "Setup Fee")}</TableHead>
                <TableHead>{t("জনপ্রিয়", "Popular")}</TableHead>
                <TableHead>{t("রঙ", "Color")}</TableHead>
                <TableHead className="text-right">{t("অ্যাকশন", "Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {allPkgs.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="text-xs text-muted-foreground font-mono">{p.id}</TableCell>
                  <TableCell className="font-semibold">{p.name}</TableCell>
                  <TableCell className="text-sm">{p.down} / {p.up} Mbps</TableCell>
                  <TableCell className="font-bold">{bdt(p.price)}</TableCell>
                  <TableCell>{p.setup ? bdt(p.setup) : <span className="text-muted-foreground text-sm">—</span>}</TableCell>
                  <TableCell>
                    {p.popular
                      ? <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 bg-amber-50 rounded-full px-2 py-0.5"><Star className="h-3 w-3" />{t("হ্যাঁ", "Yes")}</span>
                      : <span className="text-xs text-muted-foreground">{t("না", "No")}</span>}
                  </TableCell>
                  <TableCell>
                    <div className={`w-8 h-4 rounded bg-gradient-to-r ${p.color}`} title={p.color} />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex gap-1">
                      <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => openResellerSettings(p)}>
                        <Users className="h-3 w-3" />{t("রেসেলার", "Reseller")}
                      </Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(p)}><Pencil className="h-3.5 w-3.5" /></Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => {
                        if (allPkgs.length <= 1) { toast.error(t("কমপক্ষে একটি প্যাকেজ থাকতে হবে", "At least one package required")); return; }
                        if (confirm(t(`"${p.name}" প্যাকেজ মুছবেন?`, `Delete package "${p.name}"?`))) { deletePkg(p.id); toast.success(t("মুছে ফেলা হয়েছে", "Deleted")); }
                      }}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {allPkgs.length === 0 && <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-10">{t("কোনো প্যাকেজ নেই", "No packages")}</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Add/Edit package dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editing ? t("প্যাকেজ এডিট", "Edit Package") : t("নতুন প্যাকেজ", "New Package")}</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-2">
            <Field label={t("প্যাকেজের নাম", "Package Name")}>
              <Input placeholder={t("যেমন: হোম ২০", "e.g. Home 20")} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label={t("ডাউনলোড (Mbps)", "Download (Mbps)")}>
                <Input type="number" min={1} value={draft.down} onChange={(e) => setDraft({ ...draft, down: Number(e.target.value) })} />
              </Field>
              <Field label={t("আপলোড (Mbps)", "Upload (Mbps)")}>
                <Input type="number" min={1} value={draft.up} onChange={(e) => setDraft({ ...draft, up: Number(e.target.value) })} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label={t("মাসিক মূল্য (৳)", "Monthly Price (৳)")}>
                <Input type="number" min={0} value={draft.price} onChange={(e) => setDraft({ ...draft, price: Number(e.target.value) })} />
              </Field>
              <Field label={t("সেটআপ ফি (৳)", "Setup Fee (৳)")}>
                <Input type="number" min={0} value={draft.setup} onChange={(e) => setDraft({ ...draft, setup: Number(e.target.value) })} />
              </Field>
            </div>
            <Field label={t("রঙ", "Color")}>
              <Select value={draft.color} onValueChange={(v) => setDraft({ ...draft, color: v })}>
                <SelectTrigger>
                  <div className="flex items-center gap-2">
                    <div className={`w-5 h-3 rounded bg-gradient-to-r ${draft.color}`} />
                    <SelectValue />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  {PKG_COLORS.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      <div className="flex items-center gap-2">
                        <div className={`w-5 h-3 rounded bg-gradient-to-r ${c.value}`} />
                        {c.label}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <div className="flex items-center gap-3">
              <input type="checkbox" id="popular-chk" checked={!!draft.popular} onChange={(e) => setDraft({ ...draft, popular: e.target.checked })} className="h-4 w-4 accent-amber-500" />
              <label htmlFor="popular-chk" className="text-sm font-medium cursor-pointer">{t("জনপ্রিয় প্যাকেজ হিসেবে চিহ্নিত করুন", "Mark as popular package")}</label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>{t("বাতিল", "Cancel")}</Button>
            <Button onClick={savePkg}>{editing ? t("আপডেট", "Update") : t("যোগ করুন", "Add")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reseller settings dialog */}
      <Dialog open={rsOpen} onOpenChange={setRsOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("রেসেলার সেটিং", "Reseller Settings")} — {rsPkg?.name}</DialogTitle>
          </DialogHeader>
          <div className="py-2 space-y-3 max-h-[60vh] overflow-y-auto">
            <p className="text-sm text-muted-foreground">{t("প্রতিটি রেসেলারের জন্য এই প্যাকেজ সক্রিয়/নিষ্ক্রিয় করুন এবং কাস্টম মূল্য সেট করুন।", "Enable/disable this package per reseller and set custom pricing.")}</p>
            {resellers.map((r) => {
              const s = rsSettings[r.id] ?? { enabled: true, customPrice: "" };
              return (
                <div key={r.id} className="rounded-lg border p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <input type="checkbox" id={`rs-${r.id}`} checked={s.enabled} onChange={(e) => setRsSettings((prev) => ({ ...prev, [r.id]: { ...s, enabled: e.target.checked } }))} className="h-4 w-4 accent-blue-500" />
                      <label htmlFor={`rs-${r.id}`} className="font-medium text-sm cursor-pointer">{r.name}</label>
                    </div>
                    <span className="text-xs text-muted-foreground">@{r.username}</span>
                  </div>
                  {s.enabled && (
                    <div className="flex items-center gap-2 pl-6">
                      <span className="text-xs text-muted-foreground w-24">{t("কাস্টম মূল্য:", "Custom price:")}</span>
                      <Input
                        type="number" min={0} placeholder={`${t("ডিফল্ট", "Default")}: ৳${rsPkg?.price}`}
                        value={s.customPrice}
                        onChange={(e) => setRsSettings((prev) => ({ ...prev, [r.id]: { ...s, customPrice: e.target.value } }))}
                        className="h-8 w-36 text-sm"
                      />
                      <span className="text-xs text-muted-foreground">{t("(খালি রাখলে ডিফল্ট মূল্য)", "(empty = default price)")}</span>
                    </div>
                  )}
                </div>
              );
            })}
            {resellers.length === 0 && <p className="text-center text-muted-foreground py-4 text-sm">{t("কোনো রেসেলার নেই", "No resellers found")}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRsOpen(false)}>{t("বাতিল", "Cancel")}</Button>
            <Button onClick={saveResellerSettings}>{t("সেভ করুন", "Save Settings")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Tab 4: Recharge ──────────────────────────────────────────────────────────

const emptyRecharge: Omit<Recharge, "id"> = {
  resellerId: 5, amount: 0, month: new Date().toISOString().slice(0, 7),
  paidAt: new Date().toISOString().slice(0, 10), note: "", status: "paid",
};

function RechargeTab() {
  const { t } = useLang();
  const users = useUsers();
  const recharges = useRecharges();
  const resellers = useMemo(() => users.filter((u) => u.isReseller), [users]);

  const [resellerFilter, setResellerFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Recharge | null>(null);
  const [draft, setDraft] = useState<Omit<Recharge, "id">>(emptyRecharge);

  const filtered = useMemo(() => recharges.filter((r) => {
    if (resellerFilter !== "all" && String(r.resellerId) !== resellerFilter) return false;
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    return true;
  }), [recharges, resellerFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const list = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const openNew = () => { setEditing(null); setDraft({ ...emptyRecharge, resellerId: resellers[0]?.id ?? 5 }); setOpen(true); };
  const openEdit = (r: Recharge) => { setEditing(r); setDraft({ resellerId: r.resellerId, amount: r.amount, month: r.month, paidAt: r.paidAt, note: r.note, status: r.status }); setOpen(true); };

  const save = () => {
    if (!draft.amount || draft.amount <= 0) { toast.error(t("পরিমাণ দিন", "Enter amount")); return; }
    if (editing) { updateRecharge(editing.id, draft); toast.success(t("আপডেট হয়েছে", "Updated")); }
    else { addRecharge(draft); toast.success(t("রিচার্জ যোগ হয়েছে", "Recharge added")); }
    setOpen(false);
  };

  const totals = useMemo(() => ({
    total: recharges.reduce((s, r) => s + r.amount, 0),
    paid: recharges.filter((r) => r.status === "paid").reduce((s, r) => s + r.amount, 0),
    due: recharges.filter((r) => r.status === "due").reduce((s, r) => s + r.amount, 0),
  }), [recharges]);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label={t("মোট রিচার্জ", "Total Recharge")} value={bdt(totals.total)} icon={<Wallet className="h-5 w-5" />} />
        <Stat label={t("পরিশোধিত", "Paid")} value={bdt(totals.paid)} icon={<CheckCircle2 className="h-5 w-5 text-emerald-500" />} />
        <Stat label={t("বকেয়া", "Due")} value={bdt(totals.due)} icon={<Clock className="h-5 w-5 text-red-500" />} />
      </div>

      <Card>
        <CardHeader className="pb-2">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-base">{t("রিচার্জ লিস্ট", "Recharge List")}</CardTitle>
            <div className="flex flex-wrap gap-2 items-center">
              <Select value={resellerFilter} onValueChange={(v) => { setResellerFilter(v); setPage(1); }}>
                <SelectTrigger className="h-9 w-[150px]"><SelectValue placeholder={t("সব রেসেলার", "All Resellers")} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("সব রেসেলার", "All Resellers")}</SelectItem>
                  {resellers.map((r) => <SelectItem key={r.id} value={String(r.id)}>{r.name}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
                <SelectTrigger className="h-9 w-[120px]"><SelectValue placeholder={t("স্ট্যাটাস", "Status")} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("সব", "All")}</SelectItem>
                  <SelectItem value="paid">{t("পরিশোধিত", "Paid")}</SelectItem>
                  <SelectItem value="due">{t("বকেয়া", "Due")}</SelectItem>
                  <SelectItem value="partial">{t("আংশিক", "Partial")}</SelectItem>
                </SelectContent>
              </Select>
              <Button onClick={openNew} className="gap-1 h-9"><Plus className="h-4 w-4" />{t("নতুন রিচার্জ", "New Recharge")}</Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>{t("রেসেলার", "Reseller")}</TableHead>
                <TableHead>{t("মাস", "Month")}</TableHead>
                <TableHead>{t("পরিমাণ", "Amount")}</TableHead>
                <TableHead>{t("পেমেন্ট তারিখ", "Paid At")}</TableHead>
                <TableHead>{t("নোট", "Note")}</TableHead>
                <TableHead>{t("স্ট্যাটাস", "Status")}</TableHead>
                <TableHead className="text-right">{t("অ্যাকশন", "Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="text-xs text-muted-foreground">{r.id}</TableCell>
                  <TableCell className="font-medium">{resellers.find((u) => u.id === r.resellerId)?.name ?? RESELLER_NAMES[r.resellerId] ?? `#${r.resellerId}`}</TableCell>
                  <TableCell>{r.month}</TableCell>
                  <TableCell className="font-semibold">{bdt(r.amount)}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{r.paidAt || "—"}</TableCell>
                  <TableCell className="text-sm text-muted-foreground max-w-[150px] truncate">{r.note || "—"}</TableCell>
                  <TableCell><StatusBadge status={r.status} /></TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex gap-1">
                      <Button size="icon" variant="ghost" onClick={() => openEdit(r)}><Pencil className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => { if (confirm(t("এই রিচার্জ মুছবেন?", "Delete this recharge?"))) { deleteRecharge(r.id); toast.success(t("মুছে ফেলা হয়েছে", "Deleted")); } }}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {list.length === 0 && <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-10">{t("কোনো রিচার্জ পাওয়া যায়নি", "No recharges found")}</TableCell></TableRow>}
            </TableBody>
          </Table>
          <Pagination page={safePage} totalPages={totalPages} total={filtered.length} onChange={setPage} />
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editing ? t("রিচার্জ এডিট", "Edit Recharge") : t("নতুন রিচার্জ", "New Recharge")}</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-2">
            <Field label={t("রেসেলার", "Reseller")}>
              <Select value={String(draft.resellerId)} onValueChange={(v) => setDraft({ ...draft, resellerId: Number(v) })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{resellers.map((r) => <SelectItem key={r.id} value={String(r.id)}>{r.name}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label={t("মাস", "Month")}>
                <Input type="month" value={draft.month} onChange={(e) => setDraft({ ...draft, month: e.target.value })} />
              </Field>
              <Field label={t("পরিমাণ (৳)", "Amount (৳)")}>
                <Input type="number" min={0} value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: Number(e.target.value) })} />
              </Field>
            </div>
            <Field label={t("পেমেন্ট তারিখ", "Payment Date")}>
              <Input type="date" value={draft.paidAt} onChange={(e) => setDraft({ ...draft, paidAt: e.target.value })} />
            </Field>
            <Field label={t("নোট", "Note")}>
              <Input placeholder={t("ঐচ্ছিক নোট", "Optional note")} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
            </Field>
            <Field label={t("স্ট্যাটাস", "Status")}>
              <Select value={draft.status} onValueChange={(v) => setDraft({ ...draft, status: v as Recharge["status"] })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="paid">{t("পরিশোধিত", "Paid")}</SelectItem>
                  <SelectItem value="due">{t("বকেয়া", "Due")}</SelectItem>
                  <SelectItem value="partial">{t("আংশিক", "Partial")}</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>{t("বাতিল", "Cancel")}</Button>
            <Button onClick={save}>{editing ? t("আপডেট", "Update") : t("যোগ করুন", "Add")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Tab 5: Bandwidth ─────────────────────────────────────────────────────────

function BandwidthTab() {
  const { t } = useLang();
  const bindings = useMacBindings();
  const users = useUsers();
  const resellers = useMemo(() => users.filter((u) => u.isReseller), [users]);

  const [resellerFilter, setResellerFilter] = useState("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [downInput, setDownInput] = useState("");
  const [upInput, setUpInput] = useState("");

  const filtered = useMemo(() =>
    bindings.filter((b) => resellerFilter === "all" || String(b.resellerId) === resellerFilter),
    [bindings, resellerFilter]
  );

  const startEdit = (b: MacBinding) => { setEditingId(b.id); setDownInput(String(b.bandwidthDown)); setUpInput(String(b.bandwidthUp)); };
  const saveBw = (id: string) => {
    const d = Number(downInput), u = Number(upInput);
    if (!d || !u || d < 1 || u < 1) { toast.error(t("সঠিক মান দিন", "Enter valid values")); return; }
    updateMacBinding(id, { bandwidthDown: d, bandwidthUp: u });
    toast.success(t("ব্যান্ডউইথ আপডেট হয়েছে", "Bandwidth updated"));
    setEditingId(null);
  };

  const maxBw = Math.max(...bindings.map((b) => b.bandwidthDown), 1);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label={t("মোট MAC", "Total MACs")} value={toBn(bindings.length)} icon={<Wifi className="h-5 w-5" />} />
        <Stat label={t("গড় ডাউনলোড", "Avg Download")} value={`${toBn(Math.round(bindings.reduce((s, b) => s + b.bandwidthDown, 0) / Math.max(bindings.length, 1)))} Mbps`} icon={<Download className="h-5 w-5 text-blue-500" />} />
        <Stat label={t("সর্বোচ্চ স্পিড", "Max Speed")} value={`${toBn(maxBw)} Mbps`} icon={<Activity className="h-5 w-5 text-emerald-500" />} />
      </div>

      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">{t("ব্যান্ডউইথ লিমিট পরিচালনা", "Bandwidth Limit Management")}</CardTitle>
            <Select value={resellerFilter} onValueChange={setResellerFilter}>
              <SelectTrigger className="h-9 w-[160px]"><SelectValue placeholder={t("সব রেসেলার", "All Resellers")} /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("সব রেসেলার", "All Resellers")}</SelectItem>
                {resellers.map((r) => <SelectItem key={r.id} value={String(r.id)}>{r.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {filtered.map((b) => (
              <div key={b.id} className="rounded-lg border p-4">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-sm font-semibold">{b.mac}</span>
                      <StatusBadge status={b.status} />
                    </div>
                    <p className="text-sm text-muted-foreground mt-0.5">{b.clientName} · {b.zone} · {b.pkg}</p>
                    <div className="mt-2 space-y-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="w-20 text-muted-foreground">{t("ডাউনলোড", "Download")}</span>
                        <Progress value={(b.bandwidthDown / maxBw) * 100} className="h-2 flex-1" />
                        <span className="w-16 text-right font-medium">{b.bandwidthDown} Mbps</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="w-20 text-muted-foreground">{t("আপলোড", "Upload")}</span>
                        <Progress value={(b.bandwidthUp / maxBw) * 100} className="h-2 flex-1" />
                        <span className="w-16 text-right font-medium">{b.bandwidthUp} Mbps</span>
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0">
                    {editingId === b.id ? (
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className="flex items-center gap-1">
                          <span className="text-xs text-muted-foreground">↓</span>
                          <Input type="number" min={1} value={downInput} onChange={(e) => setDownInput(e.target.value)} className="h-8 w-20" />
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="text-xs text-muted-foreground">↑</span>
                          <Input type="number" min={1} value={upInput} onChange={(e) => setUpInput(e.target.value)} className="h-8 w-20" />
                        </div>
                        <Button size="sm" onClick={() => saveBw(b.id)}>{t("সেভ", "Save")}</Button>
                        <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>{t("বাতিল", "Cancel")}</Button>
                      </div>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => startEdit(b)}><Pencil className="h-3.5 w-3.5 mr-1" />{t("পরিবর্তন", "Edit")}</Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
            {filtered.length === 0 && <div className="text-center py-10 text-muted-foreground">{t("কোনো MAC পাওয়া যায়নি", "No MACs found")}</div>}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Tab 6: Report ────────────────────────────────────────────────────────────

function ReportTab() {
  const { t } = useLang();
  const bindings = useMacBindings();
  const recharges = useRecharges();
  const users = useUsers();
  const commissions = useCommissionConfigs();
  const resellers = useMemo(() => users.filter((u) => u.isReseller), [users]);
  const reportRef = useRef<HTMLDivElement>(null);
  const [pdfLoading, setPdfLoading] = useState(false);

  const resellerChartData = useMemo(() => resellers.map((r) => ({
    name: r.name.split(" ")[0],
    MACs: bindings.filter((b) => b.resellerId === r.id).length,
    রিচার্জ: recharges.filter((rc) => rc.resellerId === r.id).reduce((s, rc) => s + rc.amount, 0),
    কমিশন: Math.round(
      recharges.filter((rc) => rc.resellerId === r.id).reduce((s, rc) => s + rc.amount, 0) *
      (commissions.find((c) => c.resellerId === r.id)?.rate ?? 0) / 100
    ),
  })), [resellers, bindings, recharges, commissions]);

  const statusData = [
    { name: t("সক্রিয়", "Active"), value: bindings.filter((b) => b.status === "active").length },
    { name: t("স্থগিত", "Suspended"), value: bindings.filter((b) => b.status === "suspended").length },
    { name: t("মেয়াদোত্তীর্ণ", "Expired"), value: bindings.filter((b) => b.status === "expired").length },
  ].filter((d) => d.value > 0);

  const rechargeStatusData = [
    { name: t("পরিশোধিত", "Paid"), value: recharges.filter((r) => r.status === "paid").reduce((s, r) => s + r.amount, 0) },
    { name: t("বকেয়া", "Due"), value: recharges.filter((r) => r.status === "due").reduce((s, r) => s + r.amount, 0) },
    { name: t("আংশিক", "Partial"), value: recharges.filter((r) => r.status === "partial").reduce((s, r) => s + r.amount, 0) },
  ].filter((d) => d.value > 0);

  const zoneData = useMemo(() => {
    const z: Record<string, number> = {};
    bindings.forEach((b) => { z[b.zone] = (z[b.zone] ?? 0) + 1; });
    return Object.entries(z).map(([zone, count]) => ({ zone, count })).sort((a, b) => b.count - a.count);
  }, [bindings]);

  const totalRecharge = recharges.reduce((s, r) => s + r.amount, 0);
  const totalCommission = resellers.reduce((sum, r) => {
    const rate = commissions.find((c) => c.resellerId === r.id)?.rate ?? 0;
    const col = recharges.filter((rc) => rc.resellerId === r.id).reduce((s, rc) => s + rc.amount, 0);
    return sum + Math.round(col * rate / 100);
  }, 0);

  // ── Excel export ──────────────────────────────────────────────────────────
  const exportExcel = async () => {
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.utils.book_new();

      // Sheet 1: Summary
      const summaryData = [
        ["MAC রেসেলার রিপোর্ট", "", "", "", "", ""],
        ["তৈরির তারিখ:", new Date().toLocaleDateString("bn-BD"), "", "", "", ""],
        [],
        ["রেসেলার", "মোট MAC", "সক্রিয় MAC", "মোট রিচার্জ (৳)", "কমিশন হার (%)", "কমিশন (৳)"],
        ...resellers.map((r) => {
          const rate = commissions.find((c) => c.resellerId === r.id)?.rate ?? 0;
          const macs = bindings.filter((b) => b.resellerId === r.id);
          const totalRc = recharges.filter((rc) => rc.resellerId === r.id).reduce((s, rc) => s + rc.amount, 0);
          return [r.name, macs.length, macs.filter((b) => b.status === "active").length, totalRc, rate, Math.round(totalRc * rate / 100)];
        }),
        ["মোট", bindings.length, bindings.filter((b) => b.status === "active").length, totalRecharge, "", totalCommission],
      ];
      const ws1 = XLSX.utils.aoa_to_sheet(summaryData);
      ws1["!cols"] = [{ wch: 24 }, { wch: 12 }, { wch: 14 }, { wch: 20 }, { wch: 18 }, { wch: 14 }];
      XLSX.utils.book_append_sheet(wb, ws1, "সারসংক্ষেপ");

      // Sheet 2: MAC Bindings
      const macData = [
        ["MAC বাইন্ডিং লিস্ট"],
        ["আইডি", "MAC ঠিকানা", "ক্লায়েন্ট নাম", "রেসেলার", "জোন", "প্যাকেজ", "ডাউন (Mbps)", "আপ (Mbps)", "স্ট্যাটাস", "যোগ তারিখ"],
        ...bindings.map((b) => [
          b.id, b.mac, b.clientName,
          resellers.find((r) => r.id === b.resellerId)?.name ?? RESELLER_NAMES[b.resellerId] ?? `#${b.resellerId}`,
          b.zone, b.pkg, b.bandwidthDown, b.bandwidthUp,
          b.status === "active" ? "সক্রিয়" : b.status === "suspended" ? "স্থগিত" : "মেয়াদোত্তীর্ণ",
          b.createdAt,
        ]),
      ];
      const ws2 = XLSX.utils.aoa_to_sheet(macData);
      ws2["!cols"] = [{ wch: 10 }, { wch: 20 }, { wch: 22 }, { wch: 20 }, { wch: 14 }, { wch: 16 }, { wch: 14 }, { wch: 12 }, { wch: 16 }, { wch: 14 }];
      XLSX.utils.book_append_sheet(wb, ws2, "MAC বাইন্ডিং");

      // Sheet 3: Recharges
      const rcData = [
        ["রিচার্জ লিস্ট"],
        ["আইডি", "রেসেলার", "মাস", "পরিমাণ (৳)", "পেমেন্ট তারিখ", "নোট", "স্ট্যাটাস"],
        ...recharges.map((r) => [
          r.id,
          resellers.find((u) => u.id === r.resellerId)?.name ?? RESELLER_NAMES[r.resellerId] ?? `#${r.resellerId}`,
          r.month, r.amount, r.paidAt || "—", r.note || "—",
          r.status === "paid" ? "পরিশোধিত" : r.status === "due" ? "বকেয়া" : "আংশিক",
        ]),
      ];
      const ws3 = XLSX.utils.aoa_to_sheet(rcData);
      ws3["!cols"] = [{ wch: 10 }, { wch: 22 }, { wch: 12 }, { wch: 14 }, { wch: 16 }, { wch: 24 }, { wch: 14 }];
      XLSX.utils.book_append_sheet(wb, ws3, "রিচার্জ");

      XLSX.writeFile(wb, `MAC-Reseller-Report-${new Date().toISOString().slice(0, 10)}.xlsx`);
      toast.success(t("Excel ফাইল ডাউনলোড হয়েছে", "Excel file downloaded"));
    } catch {
      toast.error(t("Excel এক্সপোর্ট ব্যর্থ হয়েছে", "Excel export failed"));
    }
  };

  // ── PDF export ────────────────────────────────────────────────────────────
  const exportPdf = async () => {
    if (!reportRef.current) return;
    setPdfLoading(true);
    try {
      const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
        import("jspdf"),
        import("html2canvas"),
      ]);
      const canvas = await html2canvas(reportRef.current, { scale: 1.5, useCORS: true, logging: false });
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      const pdfW = pdf.internal.pageSize.getWidth();
      const pdfH = (canvas.height * pdfW) / canvas.width;
      let y = 0;
      const pageH = pdf.internal.pageSize.getHeight();
      while (y < pdfH) {
        if (y > 0) pdf.addPage();
        pdf.addImage(imgData, "PNG", 0, -y, pdfW, pdfH);
        y += pageH;
      }
      pdf.save(`MAC-Reseller-Report-${new Date().toISOString().slice(0, 10)}.pdf`);
      toast.success(t("PDF ডাউনলোড হয়েছে", "PDF downloaded"));
    } catch {
      toast.error(t("PDF এক্সপোর্ট ব্যর্থ হয়েছে", "PDF export failed"));
    } finally {
      setPdfLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Export toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">{t("MAC রেসেলার রিপোর্ট", "MAC Reseller Report")}</h2>
          <p className="text-xs text-muted-foreground">{new Date().toLocaleDateString("bn-BD", { year: "numeric", month: "long", day: "numeric" })}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={exportExcel} className="gap-2 border-emerald-300 text-emerald-700 hover:bg-emerald-50">
            <FileSpreadsheet className="h-4 w-4" />
            {t("Excel ডাউনলোড", "Download Excel")}
          </Button>
          <Button variant="outline" size="sm" onClick={exportPdf} disabled={pdfLoading} className="gap-2 border-red-300 text-red-700 hover:bg-red-50">
            {pdfLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
            {pdfLoading ? t("তৈরি হচ্ছে...", "Generating...") : t("PDF ডাউনলোড", "Download PDF")}
          </Button>
        </div>
      </div>

      {/* Printable report area */}
      <div ref={reportRef} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-4">
          <Stat label={t("মোট রেসেলার", "Total Resellers")} value={toBn(resellers.length)} icon={<Users className="h-5 w-5" />} />
          <Stat label={t("মোট MAC", "Total MACs")} value={toBn(bindings.length)} icon={<Wifi className="h-5 w-5" />} />
          <Stat label={t("মোট রিচার্জ", "Total Recharge")} value={bdt(totalRecharge)} icon={<Wallet className="h-5 w-5 text-emerald-500" />} />
          <Stat label={t("মোট কমিশন", "Total Commission")} value={bdt(totalCommission)} icon={<TrendingUp className="h-5 w-5 text-indigo-500" />} />
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle className="text-sm flex items-center gap-2"><BarChart3 className="h-4 w-4" />{t("রেসেলার ভিত্তিক রিচার্জ ও কমিশন", "Recharge & Commission by Reseller")}</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={resellerChartData} barCategoryGap="30%">
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `৳${(v / 1000).toFixed(0)}k`} />
                  <Tooltip formatter={(v: number) => bdt(v)} />
                  <Legend />
                  <Bar dataKey="রিচার্জ" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="কমিশন" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-sm flex items-center gap-2"><Activity className="h-4 w-4" />{t("MAC স্ট্যাটাস বিতরণ", "MAC Status Distribution")}</CardTitle></CardHeader>
            <CardContent className="flex items-center justify-center">
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={statusData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, value }) => `${name}: ${value}`}>
                    {statusData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-sm flex items-center gap-2"><DollarSign className="h-4 w-4" />{t("রিচার্জ পেমেন্ট স্ট্যাটাস", "Recharge Payment Status")}</CardTitle></CardHeader>
            <CardContent className="flex items-center justify-center">
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={rechargeStatusData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, value }) => `${name}: ${bdt(value)}`}>
                    {rechargeStatusData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v: number) => bdt(v)} />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-sm flex items-center gap-2"><Network className="h-4 w-4" />{t("জোন ভিত্তিক MAC বিতরণ", "MACs by Zone")}</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={zoneData} layout="vertical" barCategoryGap="25%">
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis dataKey="zone" type="category" tick={{ fontSize: 12 }} width={80} />
                  <Tooltip />
                  <Bar dataKey="count" name={t("MAC সংখ্যা", "MAC Count")} fill="#6366f1" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader><CardTitle className="text-sm">{t("রেসেলার সারসংক্ষেপ টেবিল", "Reseller Summary Table")}</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("রেসেলার", "Reseller")}</TableHead>
                  <TableHead>{t("মোট MAC", "Total MACs")}</TableHead>
                  <TableHead>{t("সক্রিয়", "Active")}</TableHead>
                  <TableHead>{t("মোট রিচার্জ", "Total Recharge")}</TableHead>
                  <TableHead>{t("কমিশন হার", "Comm. Rate")}</TableHead>
                  <TableHead>{t("কমিশন", "Commission")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {resellerChartData.map((r, i) => {
                  const ru = resellers[i];
                  if (!ru) return null;
                  const rate = commissions.find((c) => c.resellerId === ru.id)?.rate ?? 0;
                  const macs = bindings.filter((b) => b.resellerId === ru.id);
                  return (
                    <TableRow key={ru.id}>
                      <TableCell className="font-medium">{ru.name}</TableCell>
                      <TableCell>{toBn(macs.length)}</TableCell>
                      <TableCell className="text-emerald-600 font-medium">{toBn(macs.filter((b) => b.status === "active").length)}</TableCell>
                      <TableCell>{bdt(r.রিচার্জ)}</TableCell>
                      <TableCell>{rate}%</TableCell>
                      <TableCell className="font-bold text-indigo-600">{bdt(r.কমিশন)}</TableCell>
                    </TableRow>
                  );
                })}
                <TableRow className="bg-muted/40 font-semibold">
                  <TableCell>{t("মোট", "Total")}</TableCell>
                  <TableCell>{toBn(bindings.length)}</TableCell>
                  <TableCell className="text-emerald-600">{toBn(bindings.filter((b) => b.status === "active").length)}</TableCell>
                  <TableCell>{bdt(totalRecharge)}</TableCell>
                  <TableCell>—</TableCell>
                  <TableCell className="text-indigo-600">{bdt(totalCommission)}</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ─── Shared components ────────────────────────────────────────────────────────

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-sm font-medium">{label}</Label>
      {children}
    </div>
  );
}

function Pagination({ page, totalPages, total, onChange }: { page: number; totalPages: number; total: number; onChange: (p: number) => void }) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between pt-4">
      <p className="text-sm text-muted-foreground">পৃষ্ঠা {toBn(page)} এর {toBn(totalPages)} — {toBn(total)} মোট রেকর্ড</p>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={() => onChange(Math.max(1, page - 1))} disabled={page <= 1}><ChevronLeft className="h-4 w-4 mr-1" />আগে</Button>
        <Button variant="outline" size="sm" onClick={() => onChange(Math.min(totalPages, page + 1))} disabled={page >= totalPages}>পরে<ChevronRight className="h-4 w-4 ml-1" /></Button>
      </div>
    </div>
  );
}
