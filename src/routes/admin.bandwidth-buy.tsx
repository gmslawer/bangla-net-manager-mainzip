import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo, useRef } from "react";
import {
  Plus, Pencil, Trash2, Search, Wifi, DollarSign, BarChart3,
  ChevronLeft, ChevronRight, CheckCircle2, XCircle, Clock,
  FileText, RefreshCw, Zap, Building2, FileSpreadsheet, Loader2,
  ToggleLeft, ToggleRight, AlertTriangle, TrendingUp, TrendingDown,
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
import { useLang } from "@/lib/i18n";
import { bdt, toBn } from "@/lib/isp-data";
import {
  useProviders, useContracts, useExpenses, useInvoices, useUsageRecords,
  addProvider, updateProvider, deleteProvider,
  addContract, updateContract, deleteContract,
  addExpense, updateExpense, deleteExpense,
  updateInvoice, toggleAutoRenew,
  type Provider, type Contract, type MonthlyExpense, type Invoice,
} from "@/lib/use-bandwidth-buy";
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  Legend, CartesianGrid, Area, AreaChart,
} from "recharts";
import { PageHeader } from "@/components/module-shell";

export const Route = createFileRoute("/admin/bandwidth-buy")({
  component: BandwidthBuyPage,
  head: () => ({ meta: [{ title: "ব্যান্ডউইথ ক্রয় — MYSOFTBD NET" }] }),
});

const PAGE_SIZE = 10;

// ─── Status helpers ───────────────────────────────────────────────────────────

const STATUS_COLORS: Record<string, string> = {
  active: "bg-emerald-500/15 text-emerald-700",
  inactive: "bg-slate-200/80 text-slate-600",
  expired: "bg-orange-100 text-orange-700",
  cancelled: "bg-red-100 text-red-700",
  paid: "bg-emerald-500/15 text-emerald-700",
  due: "bg-amber-100 text-amber-700",
  partial: "bg-blue-100 text-blue-700",
  unpaid: "bg-amber-100 text-amber-700",
  overdue: "bg-red-100 text-red-700",
};

const STATUS_LABELS: Record<string, string> = {
  active: "সক্রিয়", inactive: "নিষ্ক্রিয়", expired: "মেয়াদোত্তীর্ণ",
  cancelled: "বাতিল", paid: "পরিশোধিত", due: "বকেয়া", partial: "আংশিক",
  unpaid: "অপরিশোধিত", overdue: "বিলম্বিত",
};

// ─── Main page ────────────────────────────────────────────────────────────────

function BandwidthBuyPage() {
  const { t } = useLang();
  return (
    <div className="space-y-4 p-4 md:p-6">
      <PageHeader
        title={t("ব্যান্ডউইথ ক্রয়", "Bandwidth Purchase")}
        subtitle={t("আপস্ট্রিম প্রোভাইডার থেকে ব্যান্ডউইথ ক্রয় ও খরচ ট্র্যাকিং।", "Upstream bandwidth procurement and expense tracking.")}
      />
      <SummaryCards />
      <Tabs defaultValue="providers">
        <TabsList className="flex flex-wrap h-auto gap-1">
          <TabsTrigger value="providers"><Building2 className="h-4 w-4 mr-1" />{t("প্রোভাইডার", "Providers")}</TabsTrigger>
          <TabsTrigger value="contracts"><FileText className="h-4 w-4 mr-1" />{t("ক্রয় চুক্তি", "Contracts")}</TabsTrigger>
          <TabsTrigger value="expenses"><DollarSign className="h-4 w-4 mr-1" />{t("মাসিক খরচ", "Expenses")}</TabsTrigger>
          <TabsTrigger value="invoices"><FileSpreadsheet className="h-4 w-4 mr-1" />{t("ইনভয়েস", "Invoices")}</TabsTrigger>
          <TabsTrigger value="autorenew"><RefreshCw className="h-4 w-4 mr-1" />{t("অটো-রিনিউ", "Auto-Renew")}</TabsTrigger>
          <TabsTrigger value="usage"><BarChart3 className="h-4 w-4 mr-1" />{t("ব্যবহারের গ্রাফ", "Usage Graph")}</TabsTrigger>
        </TabsList>
        <TabsContent value="providers" className="mt-4"><ProviderTab /></TabsContent>
        <TabsContent value="contracts" className="mt-4"><ContractTab /></TabsContent>
        <TabsContent value="expenses" className="mt-4"><ExpenseTab /></TabsContent>
        <TabsContent value="invoices" className="mt-4"><InvoiceTab /></TabsContent>
        <TabsContent value="autorenew" className="mt-4"><AutoRenewTab /></TabsContent>
        <TabsContent value="usage" className="mt-4"><UsageTab /></TabsContent>
      </Tabs>
    </div>
  );
}

// ─── Summary cards ────────────────────────────────────────────────────────────

function SummaryCards() {
  const { t } = useLang();
  const providers = useProviders();
  const contracts = useContracts();
  const expenses = useExpenses();
  const totalBW = contracts.filter((c) => c.status === "active").reduce((s, c) => s + (c.unit === "Gbps" ? c.bandwidth * 1000 : c.bandwidth), 0);
  const monthlySpend = contracts.filter((c) => c.status === "active").reduce((s, c) => s + c.monthlyRate, 0);
  const unpaidCount = expenses.filter((e) => e.status === "due").length;
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Stat label={t("সক্রিয় প্রোভাইডার", "Active Providers")} value={toBn(providers.filter((p) => p.status === "active").length)} icon={<Building2 className="h-5 w-5 text-indigo-500" />} />
      <Stat label={t("মোট ব্যান্ডউইথ", "Total Bandwidth")} value={`${toBn(totalBW)} Mbps`} icon={<Zap className="h-5 w-5 text-amber-500" />} />
      <Stat label={t("মাসিক ব্যয়", "Monthly Spend")} value={bdt(monthlySpend)} icon={<DollarSign className="h-5 w-5 text-emerald-500" />} />
      <Stat label={t("বকেয়া বিল", "Unpaid Bills")} value={toBn(unpaidCount)} icon={<AlertTriangle className="h-5 w-5 text-red-500" />} highlight={unpaidCount > 0} />
    </div>
  );
}

function Stat({ label, value, icon, highlight }: { label: string; value: string; icon: React.ReactNode; highlight?: boolean }) {
  return (
    <Card className={highlight ? "border-red-200" : ""}>
      <CardContent className="flex items-center gap-3 p-4">
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${highlight ? "bg-red-50" : "bg-muted"}`}>{icon}</div>
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className={`text-lg font-bold ${highlight ? "text-red-600" : ""}`}>{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Tab 1: Providers ─────────────────────────────────────────────────────────

const EMPTY_PROVIDER: Omit<Provider, "id"> = {
  name: "", contactPerson: "", phone: "", email: "", address: "",
  bandwidth: 100, unit: "Mbps", status: "active", joinedAt: new Date().toISOString().slice(0, 10),
};

function ProviderTab() {
  const { t } = useLang();
  const providers = useProviders();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Provider | null>(null);
  const [form, setForm] = useState<Omit<Provider, "id">>(EMPTY_PROVIDER);
  const [deleting, setDeleting] = useState<string | null>(null);

  const filtered = useMemo(() => providers.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase()) || p.contactPerson.includes(search)
  ), [providers, search]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const slice = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openAdd = () => { setEditing(null); setForm(EMPTY_PROVIDER); setOpen(true); };
  const openEdit = (p: Provider) => { setEditing(p); setForm({ name: p.name, contactPerson: p.contactPerson, phone: p.phone, email: p.email, address: p.address, bandwidth: p.bandwidth, unit: p.unit, status: p.status, joinedAt: p.joinedAt }); setOpen(true); };

  const save = () => {
    if (!form.name.trim()) { toast.error("প্রোভাইডারের নাম দিন"); return; }
    if (editing) { updateProvider({ ...editing, ...form }); toast.success("প্রোভাইডার আপডেট হয়েছে"); }
    else { addProvider(form); toast.success("প্রোভাইডার যোগ হয়েছে"); }
    setOpen(false);
  };

  const confirmDelete = (id: string) => {
    deleteProvider(id);
    setDeleting(null);
    toast.success("প্রোভাইডার মুছে ফেলা হয়েছে");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-center justify-between">
        <div className="relative w-64">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder={t("প্রোভাইডার খুঁজুন...", "Search providers...")} className="pl-8" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <Button onClick={openAdd} className="gap-2"><Plus className="h-4 w-4" />{t("নতুন প্রোভাইডার", "Add Provider")}</Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("আইডি", "ID")}</TableHead>
                <TableHead>{t("নাম", "Name")}</TableHead>
                <TableHead>{t("যোগাযোগ", "Contact")}</TableHead>
                <TableHead>{t("ব্যান্ডউইথ", "Bandwidth")}</TableHead>
                <TableHead>{t("যোগদান", "Joined")}</TableHead>
                <TableHead>{t("স্ট্যাটাস", "Status")}</TableHead>
                <TableHead className="text-right">{t("একশন", "Action")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {slice.length === 0 && <TableRow><TableCell colSpan={7} className="text-center py-10 text-muted-foreground">কোনো প্রোভাইডার নেই</TableCell></TableRow>}
              {slice.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-mono text-xs text-muted-foreground">{p.id}</TableCell>
                  <TableCell>
                    <div className="font-medium">{p.name}</div>
                    <div className="text-xs text-muted-foreground">{p.email}</div>
                  </TableCell>
                  <TableCell>
                    <div>{p.contactPerson}</div>
                    <div className="text-xs text-muted-foreground">{p.phone}</div>
                  </TableCell>
                  <TableCell className="font-semibold">{toBn(p.bandwidth)} {p.unit}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{p.joinedAt}</TableCell>
                  <TableCell>
                    <Badge className={STATUS_COLORS[p.status]}>{STATUS_LABELS[p.status]}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex gap-1 justify-end">
                      <Button size="icon" variant="ghost" onClick={() => openEdit(p)}><Pencil className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" className="text-red-500 hover:text-red-700" onClick={() => setDeleting(p.id)}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <Pagination page={page} totalPages={totalPages} total={filtered.length} onChange={setPage} />

      {/* Add/Edit dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{editing ? "প্রোভাইডার সম্পাদনা" : "নতুন প্রোভাইডার যোগ করুন"}</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            <Field label="প্রোভাইডারের নাম *"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="যোগাযোগ ব্যক্তি"><Input value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} /></Field>
              <Field label="ফোন"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
            </div>
            <Field label="ইমেইল"><Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
            <Field label="ঠিকানা"><Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="ব্যান্ডউইথ"><Input type="number" value={form.bandwidth} onChange={(e) => setForm({ ...form, bandwidth: +e.target.value })} /></Field>
              <Field label="একক">
                <Select value={form.unit} onValueChange={(v) => setForm({ ...form, unit: v as "Mbps" | "Gbps" })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="Mbps">Mbps</SelectItem><SelectItem value="Gbps">Gbps</SelectItem></SelectContent>
                </Select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="স্ট্যাটাস">
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as Provider["status"] })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="active">সক্রিয়</SelectItem><SelectItem value="inactive">নিষ্ক্রিয়</SelectItem></SelectContent>
                </Select>
              </Field>
              <Field label="যোগদানের তারিখ"><Input type="date" value={form.joinedAt} onChange={(e) => setForm({ ...form, joinedAt: e.target.value })} /></Field>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>বাতিল</Button>
            <Button onClick={save}>{editing ? "আপডেট" : "সেভ করুন"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <Dialog open={!!deleting} onOpenChange={() => setDeleting(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>প্রোভাইডার মুছে ফেলুন?</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">এই প্রোভাইডারটি স্থায়ীভাবে মুছে ফেলা হবে।</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>বাতিল</Button>
            <Button variant="destructive" onClick={() => confirmDelete(deleting!)}>হ্যাঁ, মুছুন</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Tab 2: Contracts ─────────────────────────────────────────────────────────

const EMPTY_CONTRACT: Omit<Contract, "id"> = {
  providerId: "", title: "", bandwidth: 100, unit: "Mbps", monthlyRate: 0,
  startDate: new Date().toISOString().slice(0, 10),
  endDate: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
  autoRenew: false, status: "active", notes: "",
};

function ContractTab() {
  const { t } = useLang();
  const contracts = useContracts();
  const providers = useProviders();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Contract | null>(null);
  const [form, setForm] = useState<Omit<Contract, "id">>(EMPTY_CONTRACT);
  const [deleting, setDeleting] = useState<string | null>(null);

  const providerName = (id: string) => providers.find((p) => p.id === id)?.name ?? id;

  const filtered = useMemo(() => contracts.filter((c) =>
    c.title.toLowerCase().includes(search.toLowerCase()) || providerName(c.providerId).toLowerCase().includes(search.toLowerCase())
  ), [contracts, search, providers]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const slice = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openAdd = () => { setEditing(null); setForm({ ...EMPTY_CONTRACT, providerId: providers[0]?.id ?? "" }); setOpen(true); };
  const openEdit = (c: Contract) => { setEditing(c); setForm({ providerId: c.providerId, title: c.title, bandwidth: c.bandwidth, unit: c.unit, monthlyRate: c.monthlyRate, startDate: c.startDate, endDate: c.endDate, autoRenew: c.autoRenew, status: c.status, notes: c.notes }); setOpen(true); };

  const save = () => {
    if (!form.title.trim() || !form.providerId) { toast.error("শিরোনাম ও প্রোভাইডার দিন"); return; }
    if (editing) { updateContract({ ...editing, ...form }); toast.success("চুক্তি আপডেট হয়েছে"); }
    else { addContract(form); toast.success("চুক্তি যোগ হয়েছে"); }
    setOpen(false);
  };

  const daysLeft = (endDate: string) => {
    const diff = Math.ceil((new Date(endDate).getTime() - Date.now()) / 86400000);
    return diff;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-center justify-between">
        <div className="relative w-64">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder={t("চুক্তি খুঁজুন...", "Search contracts...")} className="pl-8" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <Button onClick={openAdd} className="gap-2"><Plus className="h-4 w-4" />{t("নতুন চুক্তি", "New Contract")}</Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("শিরোনাম", "Title")}</TableHead>
                <TableHead>{t("প্রোভাইডার", "Provider")}</TableHead>
                <TableHead>{t("ব্যান্ডউইথ", "BW")}</TableHead>
                <TableHead>{t("মাসিক রেট", "Monthly Rate")}</TableHead>
                <TableHead>{t("মেয়াদ শেষ", "Expires")}</TableHead>
                <TableHead>{t("অটো-রিনিউ", "Auto-Renew")}</TableHead>
                <TableHead>{t("স্ট্যাটাস", "Status")}</TableHead>
                <TableHead className="text-right">{t("একশন", "Action")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {slice.length === 0 && <TableRow><TableCell colSpan={8} className="text-center py-10 text-muted-foreground">কোনো চুক্তি নেই</TableCell></TableRow>}
              {slice.map((c) => {
                const days = daysLeft(c.endDate);
                return (
                  <TableRow key={c.id}>
                    <TableCell>
                      <div className="font-medium">{c.title}</div>
                      <div className="text-xs font-mono text-muted-foreground">{c.id}</div>
                    </TableCell>
                    <TableCell>{providerName(c.providerId)}</TableCell>
                    <TableCell className="font-semibold">{toBn(c.bandwidth)} {c.unit}</TableCell>
                    <TableCell>{bdt(c.monthlyRate)}</TableCell>
                    <TableCell>
                      <div className={`text-sm ${days < 30 && c.status === "active" ? "text-red-600 font-semibold" : "text-muted-foreground"}`}>
                        {c.endDate}
                        {c.status === "active" && days >= 0 && <div className="text-xs">{toBn(days)} দিন বাকি</div>}
                      </div>
                    </TableCell>
                    <TableCell>
                      <button onClick={() => toggleAutoRenew(c.id)} className="flex items-center gap-1 text-sm">
                        {c.autoRenew ? <ToggleRight className="h-5 w-5 text-emerald-600" /> : <ToggleLeft className="h-5 w-5 text-muted-foreground" />}
                        {c.autoRenew ? <span className="text-emerald-600">চালু</span> : <span className="text-muted-foreground">বন্ধ</span>}
                      </button>
                    </TableCell>
                    <TableCell><Badge className={STATUS_COLORS[c.status]}>{STATUS_LABELS[c.status]}</Badge></TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-1 justify-end">
                        <Button size="icon" variant="ghost" onClick={() => openEdit(c)}><Pencil className="h-4 w-4" /></Button>
                        <Button size="icon" variant="ghost" className="text-red-500 hover:text-red-700" onClick={() => setDeleting(c.id)}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <Pagination page={page} totalPages={totalPages} total={filtered.length} onChange={setPage} />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{editing ? "চুক্তি সম্পাদনা" : "নতুন চুক্তি যোগ করুন"}</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            <Field label="চুক্তির শিরোনাম *"><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
            <Field label="প্রোভাইডার *">
              <Select value={form.providerId} onValueChange={(v) => setForm({ ...form, providerId: v })}>
                <SelectTrigger><SelectValue placeholder="প্রোভাইডার নির্বাচন করুন" /></SelectTrigger>
                <SelectContent>{providers.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="ব্যান্ডউইথ"><Input type="number" value={form.bandwidth} onChange={(e) => setForm({ ...form, bandwidth: +e.target.value })} /></Field>
              <Field label="একক">
                <Select value={form.unit} onValueChange={(v) => setForm({ ...form, unit: v as "Mbps" | "Gbps" })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="Mbps">Mbps</SelectItem><SelectItem value="Gbps">Gbps</SelectItem></SelectContent>
                </Select>
              </Field>
            </div>
            <Field label="মাসিক রেট (৳)"><Input type="number" value={form.monthlyRate} onChange={(e) => setForm({ ...form, monthlyRate: +e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="শুরুর তারিখ"><Input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></Field>
              <Field label="শেষের তারিখ"><Input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="স্ট্যাটাস">
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as Contract["status"] })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="active">সক্রিয়</SelectItem><SelectItem value="expired">মেয়াদোত্তীর্ণ</SelectItem><SelectItem value="cancelled">বাতিল</SelectItem></SelectContent>
                </Select>
              </Field>
              <Field label="অটো-রিনিউ">
                <Select value={form.autoRenew ? "yes" : "no"} onValueChange={(v) => setForm({ ...form, autoRenew: v === "yes" })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="yes">চালু</SelectItem><SelectItem value="no">বন্ধ</SelectItem></SelectContent>
                </Select>
              </Field>
            </div>
            <Field label="নোট"><Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>বাতিল</Button>
            <Button onClick={save}>{editing ? "আপডেট" : "সেভ করুন"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleting} onOpenChange={() => setDeleting(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>চুক্তি মুছে ফেলুন?</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">এই চুক্তিটি স্থায়ীভাবে মুছে ফেলা হবে।</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>বাতিল</Button>
            <Button variant="destructive" onClick={() => { deleteContract(deleting!); setDeleting(null); toast.success("চুক্তি মুছে ফেলা হয়েছে"); }}>হ্যাঁ, মুছুন</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Tab 3: Monthly Expenses ──────────────────────────────────────────────────

const EMPTY_EXPENSE: Omit<MonthlyExpense, "id"> = {
  contractId: "", providerId: "", month: new Date().toISOString().slice(0, 7),
  amount: 0, paidAt: "", status: "due", invoice: "", note: "",
};

function ExpenseTab() {
  const { t } = useLang();
  const expenses = useExpenses();
  const providers = useProviders();
  const contracts = useContracts();
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<MonthlyExpense | null>(null);
  const [form, setForm] = useState<Omit<MonthlyExpense, "id">>(EMPTY_EXPENSE);
  const [deleting, setDeleting] = useState<string | null>(null);

  const providerName = (id: string) => providers.find((p) => p.id === id)?.name ?? id;
  const contractTitle = (id: string) => contracts.find((c) => c.id === id)?.title ?? id;

  const filtered = useMemo(() => expenses.filter((e) =>
    (filterStatus === "all" || e.status === filterStatus) &&
    (providerName(e.providerId).toLowerCase().includes(search.toLowerCase()) || e.month.includes(search) || e.invoice.toLowerCase().includes(search.toLowerCase()))
  ), [expenses, search, filterStatus, providers]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const slice = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const totalPaid = expenses.filter((e) => e.status === "paid").reduce((s, e) => s + e.amount, 0);
  const totalDue = expenses.filter((e) => e.status === "due").reduce((s, e) => s + e.amount, 0);

  const openAdd = () => {
    setEditing(null);
    setForm({ ...EMPTY_EXPENSE, providerId: providers[0]?.id ?? "", contractId: contracts[0]?.id ?? "" });
    setOpen(true);
  };
  const openEdit = (e: MonthlyExpense) => {
    setEditing(e);
    setForm({ contractId: e.contractId, providerId: e.providerId, month: e.month, amount: e.amount, paidAt: e.paidAt, status: e.status, invoice: e.invoice, note: e.note });
    setOpen(true);
  };

  const save = () => {
    if (!form.providerId || !form.month) { toast.error("প্রোভাইডার ও মাস দিন"); return; }
    if (editing) { updateExpense({ ...editing, ...form }); toast.success("খরচ আপডেট হয়েছে"); }
    else { addExpense(form); toast.success("খরচ যোগ হয়েছে"); }
    setOpen(false);
  };

  const markPaid = (e: MonthlyExpense) => {
    updateExpense({ ...e, status: "paid", paidAt: new Date().toISOString().slice(0, 10) });
    toast.success("পরিশোধিত হিসেবে চিহ্নিত");
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Card><CardContent className="p-4 flex items-center gap-3"><CheckCircle2 className="h-8 w-8 text-emerald-500" /><div><p className="text-xs text-muted-foreground">মোট পরিশোধিত</p><p className="text-lg font-bold text-emerald-600">{bdt(totalPaid)}</p></div></CardContent></Card>
        <Card><CardContent className="p-4 flex items-center gap-3"><AlertTriangle className="h-8 w-8 text-red-400" /><div><p className="text-xs text-muted-foreground">মোট বকেয়া</p><p className="text-lg font-bold text-red-600">{bdt(totalDue)}</p></div></CardContent></Card>
        <Card><CardContent className="p-4 flex items-center gap-3"><DollarSign className="h-8 w-8 text-indigo-500" /><div><p className="text-xs text-muted-foreground">মোট রেকর্ড</p><p className="text-lg font-bold">{toBn(expenses.length)}</p></div></CardContent></Card>
      </div>

      <div className="flex flex-wrap gap-2 items-center justify-between">
        <div className="flex gap-2 flex-wrap">
          <div className="relative w-52">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input placeholder="খুঁজুন..." className="pl-8" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>
          <Select value={filterStatus} onValueChange={(v) => { setFilterStatus(v); setPage(1); }}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">সব স্ট্যাটাস</SelectItem>
              <SelectItem value="paid">পরিশোধিত</SelectItem>
              <SelectItem value="due">বকেয়া</SelectItem>
              <SelectItem value="partial">আংশিক</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button onClick={openAdd} className="gap-2"><Plus className="h-4 w-4" />{t("নতুন খরচ", "Add Expense")}</Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>মাস</TableHead>
                <TableHead>প্রোভাইডার</TableHead>
                <TableHead>চুক্তি</TableHead>
                <TableHead>পরিমাণ</TableHead>
                <TableHead>পেমেন্ট তারিখ</TableHead>
                <TableHead>ইনভয়েস</TableHead>
                <TableHead>স্ট্যাটাস</TableHead>
                <TableHead className="text-right">একশন</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {slice.length === 0 && <TableRow><TableCell colSpan={8} className="text-center py-10 text-muted-foreground">কোনো খরচ রেকর্ড নেই</TableCell></TableRow>}
              {slice.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="font-semibold">{e.month}</TableCell>
                  <TableCell>{providerName(e.providerId)}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{contractTitle(e.contractId)}</TableCell>
                  <TableCell className="font-bold">{bdt(e.amount)}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{e.paidAt || "—"}</TableCell>
                  <TableCell className="font-mono text-xs">{e.invoice || "—"}</TableCell>
                  <TableCell><Badge className={STATUS_COLORS[e.status]}>{STATUS_LABELS[e.status]}</Badge></TableCell>
                  <TableCell className="text-right">
                    <div className="flex gap-1 justify-end">
                      {e.status !== "paid" && <Button size="sm" variant="outline" className="text-emerald-600 border-emerald-200 h-7 text-xs" onClick={() => markPaid(e)}>পরিশোধ</Button>}
                      <Button size="icon" variant="ghost" onClick={() => openEdit(e)}><Pencil className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" className="text-red-500 hover:text-red-700" onClick={() => setDeleting(e.id)}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <Pagination page={page} totalPages={totalPages} total={filtered.length} onChange={setPage} />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{editing ? "খরচ সম্পাদনা" : "নতুন মাসিক খরচ যোগ করুন"}</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="প্রোভাইডার *">
                <Select value={form.providerId} onValueChange={(v) => setForm({ ...form, providerId: v })}>
                  <SelectTrigger><SelectValue placeholder="নির্বাচন করুন" /></SelectTrigger>
                  <SelectContent>{providers.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
              <Field label="চুক্তি">
                <Select value={form.contractId} onValueChange={(v) => setForm({ ...form, contractId: v })}>
                  <SelectTrigger><SelectValue placeholder="নির্বাচন করুন" /></SelectTrigger>
                  <SelectContent>{contracts.map((c) => <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="মাস *"><Input type="month" value={form.month} onChange={(e) => setForm({ ...form, month: e.target.value })} /></Field>
              <Field label="পরিমাণ (৳)"><Input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: +e.target.value })} /></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="পেমেন্ট তারিখ"><Input type="date" value={form.paidAt} onChange={(e) => setForm({ ...form, paidAt: e.target.value })} /></Field>
              <Field label="স্ট্যাটাস">
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as MonthlyExpense["status"] })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="paid">পরিশোধিত</SelectItem><SelectItem value="due">বকেয়া</SelectItem><SelectItem value="partial">আংশিক</SelectItem></SelectContent>
                </Select>
              </Field>
            </div>
            <Field label="ইনভয়েস নম্বর"><Input value={form.invoice} onChange={(e) => setForm({ ...form, invoice: e.target.value })} /></Field>
            <Field label="নোট"><Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>বাতিল</Button>
            <Button onClick={save}>{editing ? "আপডেট" : "সেভ করুন"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleting} onOpenChange={() => setDeleting(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>খরচ রেকর্ড মুছে ফেলুন?</DialogTitle></DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>বাতিল</Button>
            <Button variant="destructive" onClick={() => { deleteExpense(deleting!); setDeleting(null); toast.success("মুছে ফেলা হয়েছে"); }}>হ্যাঁ, মুছুন</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Tab 4: Invoices ──────────────────────────────────────────────────────────

function InvoiceTab() {
  const { t } = useLang();
  const invoices = useInvoices();
  const providers = useProviders();
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [page, setPage] = useState(1);

  const providerName = (id: string) => providers.find((p) => p.id === id)?.name ?? id;

  const filtered = useMemo(() => invoices.filter((inv) =>
    (filterStatus === "all" || inv.status === filterStatus) &&
    (inv.id.toLowerCase().includes(search.toLowerCase()) || providerName(inv.providerId).toLowerCase().includes(search.toLowerCase()) || inv.month.includes(search))
  ), [invoices, search, filterStatus, providers]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const slice = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const markInvoicePaid = (inv: Invoice) => {
    updateInvoice({ ...inv, status: "paid" });
    toast.success("ইনভয়েস পরিশোধিত হিসেবে চিহ্নিত");
  };

  const totalUnpaid = invoices.filter((i) => i.status !== "paid").reduce((s, i) => s + i.total, 0);
  const totalPaid = invoices.filter((i) => i.status === "paid").reduce((s, i) => s + i.total, 0);
  const overdueCount = invoices.filter((i) => i.status === "overdue").length;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Card><CardContent className="p-4 flex items-center gap-3"><CheckCircle2 className="h-8 w-8 text-emerald-500" /><div><p className="text-xs text-muted-foreground">পরিশোধিত (ট্যাক্সসহ)</p><p className="text-lg font-bold text-emerald-600">{bdt(totalPaid)}</p></div></CardContent></Card>
        <Card><CardContent className="p-4 flex items-center gap-3"><Clock className="h-8 w-8 text-amber-400" /><div><p className="text-xs text-muted-foreground">বকেয়া মোট</p><p className="text-lg font-bold text-amber-600">{bdt(totalUnpaid)}</p></div></CardContent></Card>
        <Card><CardContent className="p-4 flex items-center gap-3"><XCircle className="h-8 w-8 text-red-400" /><div><p className="text-xs text-muted-foreground">বিলম্বিত ইনভয়েস</p><p className="text-lg font-bold text-red-600">{toBn(overdueCount)}</p></div></CardContent></Card>
      </div>

      <div className="flex flex-wrap gap-2 items-center justify-between">
        <div className="flex gap-2">
          <div className="relative w-52">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input placeholder="ইনভয়েস খুঁজুন..." className="pl-8" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>
          <Select value={filterStatus} onValueChange={(v) => { setFilterStatus(v); setPage(1); }}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">সব</SelectItem>
              <SelectItem value="paid">পরিশোধিত</SelectItem>
              <SelectItem value="unpaid">অপরিশোধিত</SelectItem>
              <SelectItem value="overdue">বিলম্বিত</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ইনভয়েস আইডি</TableHead>
                <TableHead>প্রোভাইডার</TableHead>
                <TableHead>মাস</TableHead>
                <TableHead>মূল পরিমাণ</TableHead>
                <TableHead>ভ্যাট/ট্যাক্স</TableHead>
                <TableHead>মোট</TableHead>
                <TableHead>ইস্যু তারিখ</TableHead>
                <TableHead>স্ট্যাটাস</TableHead>
                <TableHead className="text-right">একশন</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {slice.length === 0 && <TableRow><TableCell colSpan={9} className="text-center py-10 text-muted-foreground">কোনো ইনভয়েস নেই</TableCell></TableRow>}
              {slice.map((inv) => (
                <TableRow key={inv.id} className={inv.status === "overdue" ? "bg-red-50/40" : ""}>
                  <TableCell className="font-mono text-xs font-semibold">{inv.id}</TableCell>
                  <TableCell>{providerName(inv.providerId)}</TableCell>
                  <TableCell>{inv.month}</TableCell>
                  <TableCell>{bdt(inv.amount)}</TableCell>
                  <TableCell className="text-muted-foreground">{bdt(inv.tax)}</TableCell>
                  <TableCell className="font-bold">{bdt(inv.total)}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{inv.issuedAt}</TableCell>
                  <TableCell><Badge className={STATUS_COLORS[inv.status]}>{STATUS_LABELS[inv.status]}</Badge></TableCell>
                  <TableCell className="text-right">
                    {inv.status !== "paid" && (
                      <Button size="sm" variant="outline" className="text-emerald-600 border-emerald-200 h-7 text-xs" onClick={() => markInvoicePaid(inv)}>
                        <CheckCircle2 className="h-3.5 w-3.5 mr-1" />পরিশোধ
                      </Button>
                    )}
                    {inv.status === "paid" && <span className="text-xs text-muted-foreground">পরিশোধিত</span>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <Pagination page={page} totalPages={totalPages} total={filtered.length} onChange={setPage} />
    </div>
  );
}

// ─── Tab 5: Auto-Renew ────────────────────────────────────────────────────────

function AutoRenewTab() {
  const { t } = useLang();
  const contracts = useContracts();
  const providers = useProviders();
  const providerName = (id: string) => providers.find((p) => p.id === id)?.name ?? id;

  const activeContracts = contracts.filter((c) => c.status === "active");
  const autoRenewOn = activeContracts.filter((c) => c.autoRenew);
  const autoRenewOff = activeContracts.filter((c) => !c.autoRenew);
  const expiringSoon = activeContracts.filter((c) => {
    const days = Math.ceil((new Date(c.endDate).getTime() - Date.now()) / 86400000);
    return days >= 0 && days <= 60;
  });

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="border-emerald-200"><CardContent className="p-4 flex items-center gap-3"><ToggleRight className="h-8 w-8 text-emerald-500" /><div><p className="text-xs text-muted-foreground">অটো-রিনিউ চালু</p><p className="text-xl font-bold text-emerald-600">{toBn(autoRenewOn.length)}</p></div></CardContent></Card>
        <Card><CardContent className="p-4 flex items-center gap-3"><ToggleLeft className="h-8 w-8 text-muted-foreground" /><div><p className="text-xs text-muted-foreground">অটো-রিনিউ বন্ধ</p><p className="text-xl font-bold">{toBn(autoRenewOff.length)}</p></div></CardContent></Card>
        <Card className={expiringSoon.length > 0 ? "border-amber-300" : ""}><CardContent className="p-4 flex items-center gap-3"><AlertTriangle className={`h-8 w-8 ${expiringSoon.length > 0 ? "text-amber-500" : "text-muted-foreground"}`} /><div><p className="text-xs text-muted-foreground">৬০ দিনের মধ্যে মেয়াদ শেষ</p><p className={`text-xl font-bold ${expiringSoon.length > 0 ? "text-amber-600" : ""}`}>{toBn(expiringSoon.length)}</p></div></CardContent></Card>
      </div>

      {expiringSoon.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/40">
          <CardHeader><CardTitle className="text-sm flex items-center gap-2 text-amber-700"><AlertTriangle className="h-4 w-4" />শীঘ্রই মেয়াদ শেষ হচ্ছে</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-2">
              {expiringSoon.map((c) => {
                const days = Math.ceil((new Date(c.endDate).getTime() - Date.now()) / 86400000);
                return (
                  <div key={c.id} className="flex items-center justify-between rounded-lg border border-amber-200 bg-white px-4 py-3">
                    <div>
                      <p className="font-medium">{c.title}</p>
                      <p className="text-xs text-muted-foreground">{providerName(c.providerId)} · {c.endDate}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge className="bg-amber-100 text-amber-700">{toBn(days)} দিন বাকি</Badge>
                      <button onClick={() => toggleAutoRenew(c.id)} title="অটো-রিনিউ টগল করুন">
                        {c.autoRenew ? <ToggleRight className="h-6 w-6 text-emerald-600" /> : <ToggleLeft className="h-6 w-6 text-muted-foreground" />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle className="text-sm">{t("সকল সক্রিয় চুক্তির অটো-রিনিউ স্ট্যাটাস", "Auto-Renew Status of All Active Contracts")}</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>চুক্তির নাম</TableHead>
                <TableHead>প্রোভাইডার</TableHead>
                <TableHead>মেয়াদ শেষ</TableHead>
                <TableHead>মাসিক রেট</TableHead>
                <TableHead>অটো-রিনিউ</TableHead>
                <TableHead className="text-right">টগল</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {activeContracts.map((c) => {
                const days = Math.ceil((new Date(c.endDate).getTime() - Date.now()) / 86400000);
                return (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.title}</TableCell>
                    <TableCell>{providerName(c.providerId)}</TableCell>
                    <TableCell>
                      <span className={days <= 30 ? "text-red-600 font-semibold" : days <= 60 ? "text-amber-600" : "text-muted-foreground"}>
                        {c.endDate} ({toBn(days)}d)
                      </span>
                    </TableCell>
                    <TableCell>{bdt(c.monthlyRate)}</TableCell>
                    <TableCell>
                      <Badge className={c.autoRenew ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}>
                        {c.autoRenew ? "চালু" : "বন্ধ"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <button onClick={() => { toggleAutoRenew(c.id); toast.success(`অটো-রিনিউ ${c.autoRenew ? "বন্ধ" : "চালু"} করা হয়েছে`); }} className="flex items-center gap-1 ml-auto">
                        {c.autoRenew
                          ? <><ToggleRight className="h-6 w-6 text-emerald-600" /><span className="text-xs text-emerald-600">চালু</span></>
                          : <><ToggleLeft className="h-6 w-6 text-muted-foreground" /><span className="text-xs text-muted-foreground">বন্ধ</span></>}
                      </button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Tab 6: Usage Graph ───────────────────────────────────────────────────────

function UsageTab() {
  const { t } = useLang();
  const usage = useUsageRecords();
  const providers = useProviders();
  const expenses = useExpenses();
  const reportRef = useRef<HTMLDivElement>(null);
  const [pdfLoading, setPdfLoading] = useState(false);

  const providerName = (id: string) => providers.find((p) => p.id === id)?.name ?? id;

  const monthlyExpenseChart = useMemo(() => {
    const byMonth: Record<string, number> = {};
    expenses.forEach((e) => { byMonth[e.month] = (byMonth[e.month] ?? 0) + e.amount; });
    return Object.entries(byMonth).sort(([a], [b]) => a.localeCompare(b)).map(([month, amount]) => ({ month, amount }));
  }, [expenses]);

  const exportExcel = async () => {
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.utils.book_new();
      const usageData = [
        ["ব্যান্ডউইথ ব্যবহার রিপোর্ট"],
        ["মাস", "গড় ডাউনলোড (Mbps)", "গড় আপলোড (Mbps)", "পিক ডাউনলোড (Mbps)", "পিক আপলোড (Mbps)"],
        ...usage.map((u) => [u.month, u.avgDown, u.avgUp, u.peakDown, u.peakUp]),
      ];
      const ws1 = XLSX.utils.aoa_to_sheet(usageData);
      ws1["!cols"] = [{ wch: 12 }, { wch: 22 }, { wch: 20 }, { wch: 22 }, { wch: 20 }];
      XLSX.utils.book_append_sheet(wb, ws1, "ব্যবহার");

      const expenseData = [
        ["মাসিক খরচ রিপোর্ট"],
        ["মাস", "মোট খরচ (৳)"],
        ...monthlyExpenseChart.map((r) => [r.month, r.amount]),
      ];
      const ws2 = XLSX.utils.aoa_to_sheet(expenseData);
      XLSX.utils.book_append_sheet(wb, ws2, "খরচ");

      XLSX.writeFile(wb, `Bandwidth-Usage-${new Date().toISOString().slice(0, 10)}.xlsx`);
      toast.success("Excel ডাউনলোড হয়েছে");
    } catch { toast.error("Export ব্যর্থ হয়েছে"); }
  };

  const exportPdf = async () => {
    if (!reportRef.current) return;
    setPdfLoading(true);
    try {
      const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([import("jspdf"), import("html2canvas")]);
      const canvas = await html2canvas(reportRef.current, { scale: 1.5, useCORS: true, logging: false });
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      const pdfW = pdf.internal.pageSize.getWidth();
      const pdfH = (canvas.height * pdfW) / canvas.width;
      let y = 0;
      const pageH = pdf.internal.pageSize.getHeight();
      while (y < pdfH) { if (y > 0) pdf.addPage(); pdf.addImage(imgData, "PNG", 0, -y, pdfW, pdfH); y += pageH; }
      pdf.save(`Bandwidth-Usage-${new Date().toISOString().slice(0, 10)}.pdf`);
      toast.success("PDF ডাউনলোড হয়েছে");
    } catch { toast.error("PDF ব্যর্থ হয়েছে"); }
    finally { setPdfLoading(false); }
  };

  const latestUsage = usage[usage.length - 1];
  const prevUsage = usage[usage.length - 2];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2 items-center justify-between">
        <div>
          <h2 className="text-base font-semibold">{t("ব্যান্ডউইথ ব্যবহারের গ্রাফ", "Bandwidth Usage Graphs")}</h2>
          <p className="text-xs text-muted-foreground">{t("প্রোভাইডার ভিত্তিক মাসিক ব্যবহার ও খরচ বিশ্লেষণ", "Monthly usage and cost analysis by provider")}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={exportExcel} className="gap-2 border-emerald-300 text-emerald-700 hover:bg-emerald-50">
            <FileSpreadsheet className="h-4 w-4" />Excel
          </Button>
          <Button variant="outline" size="sm" onClick={exportPdf} disabled={pdfLoading} className="gap-2 border-red-300 text-red-700 hover:bg-red-50">
            {pdfLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}PDF
          </Button>
        </div>
      </div>

      {latestUsage && (
        <div className="grid gap-3 sm:grid-cols-4">
          <Stat label="সর্বশেষ মাস গড় ↓" value={`${toBn(latestUsage.avgDown)} Mbps`} icon={<TrendingDown className="h-5 w-5 text-indigo-500" />} />
          <Stat label="সর্বশেষ মাস গড় ↑" value={`${toBn(latestUsage.avgUp)} Mbps`} icon={<TrendingUp className="h-5 w-5 text-emerald-500" />} />
          <Stat label="পিক ডাউনলোড" value={`${toBn(latestUsage.peakDown)} Mbps`} icon={<Zap className="h-5 w-5 text-amber-500" />} />
          <Stat label="প্রোভাইডার" value={providerName(latestUsage.providerId).split(" ")[0]} icon={<Building2 className="h-5 w-5 text-slate-500" />} />
        </div>
      )}

      <div ref={reportRef} className="space-y-4">
        <Card>
          <CardHeader><CardTitle className="text-sm flex items-center gap-2"><Wifi className="h-4 w-4" />{t("মাসিক গড় ব্যান্ডউইথ ব্যবহার", "Monthly Average Bandwidth Usage")}</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={usage}>
                <defs>
                  <linearGradient id="colorDown" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorUp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${v}M`} />
                <Tooltip formatter={(v: number) => [`${v} Mbps`]} />
                <Legend />
                <Area type="monotone" dataKey="avgDown" name="গড় ডাউনলোড" stroke="#6366f1" fill="url(#colorDown)" strokeWidth={2} dot={{ r: 4 }} />
                <Area type="monotone" dataKey="avgUp" name="গড় আপলোড" stroke="#10b981" fill="url(#colorUp)" strokeWidth={2} dot={{ r: 4 }} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm flex items-center gap-2"><Zap className="h-4 w-4" />{t("পিক ব্যান্ডউইথ (মাসিক)", "Peak Bandwidth (Monthly)")}</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={usage} barCategoryGap="30%">
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${v}M`} />
                <Tooltip formatter={(v: number) => [`${v} Mbps`]} />
                <Legend />
                <Bar dataKey="peakDown" name="পিক ডাউনলোড" fill="#6366f1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="peakUp" name="পিক আপলোড" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm flex items-center gap-2"><DollarSign className="h-4 w-4" />{t("মাসিক ব্যান্ডউইথ ব্যয়", "Monthly Bandwidth Expenditure")}</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={monthlyExpenseChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `৳${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: number) => [bdt(v), "মাসিক খরচ"]} />
                <Line type="monotone" dataKey="amount" name="মাসিক খরচ" stroke="#f59e0b" strokeWidth={2.5} dot={{ r: 5, fill: "#f59e0b" }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm">{t("ব্যবহার সারণি", "Usage Data Table")}</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>মাস</TableHead>
                  <TableHead>গড় ডাউন</TableHead>
                  <TableHead>গড় আপ</TableHead>
                  <TableHead>পিক ডাউন</TableHead>
                  <TableHead>পিক আপ</TableHead>
                  <TableHead>পরিবর্তন</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[...usage].reverse().map((u, i, arr) => {
                  const prev = arr[i + 1];
                  const change = prev ? Math.round(((u.avgDown - prev.avgDown) / prev.avgDown) * 100) : null;
                  return (
                    <TableRow key={u.month}>
                      <TableCell className="font-semibold">{u.month}</TableCell>
                      <TableCell>{toBn(u.avgDown)} Mbps</TableCell>
                      <TableCell>{toBn(u.avgUp)} Mbps</TableCell>
                      <TableCell className="font-bold text-indigo-600">{toBn(u.peakDown)} Mbps</TableCell>
                      <TableCell className="font-bold text-emerald-600">{toBn(u.peakUp)} Mbps</TableCell>
                      <TableCell>
                        {change !== null && (
                          <span className={`text-sm font-medium ${change > 0 ? "text-red-500" : "text-emerald-600"}`}>
                            {change > 0 ? "+" : ""}{toBn(change)}%
                          </span>
                        )}
                        {change === null && <span className="text-muted-foreground text-xs">—</span>}
                      </TableCell>
                    </TableRow>
                  );
                })}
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
      <p className="text-sm text-muted-foreground">পৃষ্ঠা {toBn(page)} এর {toBn(totalPages)} — {toBn(total)} রেকর্ড</p>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={() => onChange(Math.max(1, page - 1))} disabled={page <= 1}><ChevronLeft className="h-4 w-4 mr-1" />আগে</Button>
        <Button variant="outline" size="sm" onClick={() => onChange(Math.min(totalPages, page + 1))} disabled={page >= totalPages}>পরে<ChevronRight className="h-4 w-4 ml-1" /></Button>
      </div>
    </div>
  );
}
