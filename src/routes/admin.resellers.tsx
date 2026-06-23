import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { Plus, Pencil, Trash2, Search, Briefcase, Power, ChevronLeft, ChevronRight, KeyRound, Eye, EyeOff, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useLang } from "@/lib/i18n";
import { useRoles } from "@/lib/use-acl";
import { useUsers, addUser, updateUser, deleteUser, type AppUser } from "@/lib/use-users";
import { UserDialog } from "./admin.users";
import { UserDetailsSheet } from "@/components/user-details-sheet";
import { setResellerPassword, getResellerPassword, DEFAULT_PASS } from "@/lib/use-reseller-auth";

const PAGE_SIZE = 10;

export const Route = createFileRoute("/admin/resellers")({
  component: ResellersPage,
  head: () => ({ meta: [{ title: "Reseller Management — MYSOFTBD NET" }] }),
});

type Draft = Omit<AppUser, "id" | "createdAt">;
const empty: Draft = { name: "", username: "", email: "", phone: "", roleId: 6, isReseller: true, status: "active" };

function ResellersPage() {
  const { t, lang } = useLang();
  const users = useUsers();
  const roles = useRoles();
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AppUser | null>(null);
  const [draft, setDraft] = useState<Draft>(empty);
  const [detailsUser, setDetailsUser] = useState<AppUser | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<AppUser | null>(null);
  const [resetPass, setResetPass] = useState("");
  const [showResetPass, setShowResetPass] = useState(false);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return users
      .filter((u) => u.isReseller)
      .filter((u) => {
        if (statusFilter !== "all" && u.status !== statusFilter) return false;
        if (roleFilter !== "all" && String(u.roleId) !== roleFilter) return false;
        return true;
      })
      .filter((u) => !term || u.name.toLowerCase().includes(term) || u.username.toLowerCase().includes(term));
  }, [users, q, statusFilter, roleFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const list = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const openNew = () => { setEditing(null); setDraft(empty); setOpen(true); };
  const openEdit = (u: AppUser) => { setEditing(u); setDraft({ ...u, isReseller: true }); setOpen(true); };
  const save = () => {
    if (!draft.name.trim() || !draft.username.trim()) { toast.error(t("নাম ও ইউজারনেম দিন", "Name and username required")); return; }
    const data = { ...draft, isReseller: true };
    if (editing) { updateUser(editing.id, data); toast.success(t("আপডেট হয়েছে", "Reseller updated")); }
    else { addUser(data); toast.success(t("রিসেলার যোগ হয়েছে", "Reseller added")); }
    setOpen(false);
  };
  const remove = (u: AppUser) => {
    if (!confirm(t(`"${u.name}" ডিলেট করবেন?`, `Delete "${u.name}"?`))) return;
    deleteUser(u.id); toast.success(t("ডিলেট হয়েছে", "Deleted"));
  };
  const toggleStatus = (u: AppUser) => updateUser(u.id, { status: u.status === "active" ? "inactive" : "active" });
  const roleName = (id: number) => roles.find((r) => r.id === id)?.name ?? "—";

  const openReset = (u: AppUser) => {
    setResetTarget(u);
    setResetPass("");
    setShowResetPass(false);
  };
  const saveReset = () => {
    if (!resetTarget) return;
    const pass = resetPass.trim();
    if (pass.length < 6) { toast.error(t("পাসওয়ার্ড অন্তত ৬ অক্ষর হতে হবে", "Password must be at least 6 characters")); return; }
    setResellerPassword(resetTarget.id, pass);
    toast.success(t(`"${resetTarget.name}"-এর পাসওয়ার্ড রিসেট হয়েছে`, `Password reset for "${resetTarget.name}"`));
    setResetTarget(null);
  };
  const restoreDefault = () => {
    if (!resetTarget) return;
    setResellerPassword(resetTarget.id, DEFAULT_PASS);
    toast.success(t(`ডিফল্ট পাসওয়ার্ড পুনরুদ্ধার করা হয়েছে`, `Default password restored`));
    setResetTarget(null);
  };

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Briefcase className="h-6 w-6 text-primary" />
            {t("রিসেলার ব্যবস্থাপনা", "Reseller Management")}
          </h1>
          <p className="text-sm text-muted-foreground">{t("রিসেলার অ্যাকাউন্ট অ্যাড, এডিট ও ডিলেট করুন", "Add, edit and delete reseller accounts")}</p>
        </div>
        <Button onClick={openNew} className="gap-2"><Plus className="h-4 w-4" />{t("নতুন রিসেলার", "New Reseller")}</Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label={t("মোট রিসেলার", "Total Resellers")} value={filtered.length} icon={<Briefcase className="h-4 w-4" />} />
        <Stat label={t("সক্রিয়", "Active")} value={filtered.filter(u => u.status === "active").length} icon={<Power className="h-4 w-4 text-emerald-500" />} />
        <Stat label={t("নিষ্ক্রিয়", "Inactive")} value={filtered.filter(u => u.status === "inactive").length} icon={<Power className="h-4 w-4 text-muted-foreground" />} />
      </div>

      <Card>
        <CardHeader className="pb-0">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-base">{t("রিসেলার লিস্ট", "Reseller List")}</CardTitle>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Select value={roleFilter} onValueChange={(v) => { setRoleFilter(v); setPage(1); }}>
                <SelectTrigger className="h-9 w-full sm:w-[140px]">
                  <SelectValue placeholder={t("সব রোল", "All Roles")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("সব রোল", "All Roles")}</SelectItem>
                  {roles.map((r) => (
                    <SelectItem key={r.id} value={String(r.id)}>{r.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
                <SelectTrigger className="h-9 w-full sm:w-[140px]">
                  <SelectValue placeholder={t("সব স্ট্যাটাস", "All Status")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("সব স্ট্যাটাস", "All Status")}</SelectItem>
                  <SelectItem value="active">{t("সক্রিয়", "Active")}</SelectItem>
                  <SelectItem value="inactive">{t("নিষ্ক্রিয়", "Inactive")}</SelectItem>
                </SelectContent>
              </Select>
              <div className="relative w-full sm:w-60">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder={t("খুঁজুন...", "Search...")} className="pl-8 h-9" />
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>{t("নাম", "Name")}</TableHead>
                  <TableHead>{t("ইউজারনেম", "Username")}</TableHead>
                  <TableHead>{t("ইমেইল", "Email")}</TableHead>
                  <TableHead>{t("ফোন", "Phone")}</TableHead>
                  <TableHead>{t("রোল", "Role")}</TableHead>
                  <TableHead>{t("যোগদান", "Joined")}</TableHead>
                  <TableHead>{t("স্ট্যাটাস", "Status")}</TableHead>
                  <TableHead className="text-right">{t("অ্যাকশন", "Actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((u, i) => (
                  <TableRow
                    key={u.id}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => { setDetailsUser(u); setDetailsOpen(true); }}
                  >
                    <TableCell className="text-muted-foreground">{(safePage - 1) * PAGE_SIZE + i + 1}</TableCell>
                    <TableCell className="font-medium">{u.name}</TableCell>
                    <TableCell className="font-mono text-xs">{u.username}</TableCell>
                    <TableCell className="text-sm">{u.email}</TableCell>
                    <TableCell className="text-sm">{u.phone}</TableCell>
                    <TableCell><Badge variant="secondary">{roleName(u.roleId)}</Badge></TableCell>
                    <TableCell className="text-xs text-muted-foreground">{u.createdAt}</TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <button onClick={() => toggleStatus(u)}>
                        <Badge className={u.status === "active" ? "bg-emerald-500/15 text-emerald-600 hover:bg-emerald-500/25" : ""} variant={u.status === "active" ? "default" : "outline"}>
                          {u.status === "active" ? t("সক্রিয়", "Active") : t("নিষ্ক্রিয়", "Inactive")}
                        </Badge>
                      </button>
                    </TableCell>
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex gap-1">
                        <Button size="icon" variant="ghost" title={t("পাসওয়ার্ড রিসেট", "Reset Password")} onClick={() => openReset(u)} className="text-amber-600 hover:text-amber-700 hover:bg-amber-50"><KeyRound className="h-4 w-4" /></Button>
                        <Button size="icon" variant="ghost" onClick={() => openEdit(u)}><Pencil className="h-4 w-4" /></Button>
                        <Button size="icon" variant="ghost" onClick={() => remove(u)} className="text-destructive hover:text-destructive"><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {list.length === 0 && (
                  <TableRow><TableCell colSpan={9} className="text-center text-muted-foreground py-8">{t("কোনো রিসেলার নেই", "No resellers found")}</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-4">
              <div className="text-sm text-muted-foreground">
                {t("পৃষ্ঠা", "Page")} {safePage} {t("এর", "of")} {totalPages} — {filtered.length} {t("মোট রেকর্ড", "total records")}
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={safePage <= 1}>
                  <ChevronLeft className="h-4 w-4 mr-1" /> {t("পূর্ববর্তী", "Prev")}
                </Button>
                <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={safePage >= totalPages}>
                  {t("পরবর্তী", "Next")} <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <UserDialog
        open={open} setOpen={setOpen} draft={draft} setDraft={setDraft}
        roles={roles} editing={editing} onSave={save} lang={lang} t={t} resellerOnly
      />

      <UserDetailsSheet
        user={detailsUser}
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        roleName={roleName}
        onEdit={openEdit}
        onDelete={(u) => { deleteUser(u.id); toast.success(t("ডিলেট হয়েছে", "Deleted")); }}
        onToggleStatus={(u) => { toggleStatus(u); setDetailsUser({ ...u, status: u.status === "active" ? "inactive" : "active" }); }}
        t={t}
      />

      {/* ── Password Reset Dialog ─────────────────────────────── */}
      <Dialog open={!!resetTarget} onOpenChange={(v) => { if (!v) setResetTarget(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-amber-500" />
              {t("পাসওয়ার্ড রিসেট", "Reset Password")}
            </DialogTitle>
          </DialogHeader>

          {resetTarget && (
            <div className="space-y-4 py-1">
              <div className="rounded-xl bg-muted/50 px-4 py-3 text-sm">
                <span className="text-muted-foreground">{t("রিসেলার: ", "Reseller: ")}</span>
                <span className="font-semibold">{resetTarget.name}</span>
                <span className="ml-2 text-xs text-muted-foreground">(@{resetTarget.username})</span>
              </div>

              <div>
                <Label className="mb-1.5 block text-sm font-medium">
                  {t("নতুন পাসওয়ার্ড (৬+ অক্ষর)", "New Password (6+ chars)")}
                </Label>
                <div className="relative">
                  <KeyRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type={showResetPass ? "text" : "password"}
                    value={resetPass}
                    onChange={(e) => setResetPass(e.target.value)}
                    placeholder="••••••••"
                    className="pl-10 pr-10 h-10"
                    onKeyDown={(e) => e.key === "Enter" && saveReset()}
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPass((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showResetPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-dashed border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-700 flex items-center gap-2">
                <span>{t(`বর্তমান পাসওয়ার্ড: `, "Current password: ")}</span>
                <code className="font-mono font-bold">{getResellerPassword(resetTarget.id)}</code>
              </div>
            </div>
          )}

          <DialogFooter className="flex-col gap-2 sm:flex-row">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 border-slate-300 text-slate-600 hover:bg-slate-50 w-full sm:w-auto"
              onClick={restoreDefault}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t("ডিফল্ট পুনরুদ্ধার", "Restore Default")}
            </Button>
            <Button
              size="sm"
              className="gap-1.5 bg-amber-500 hover:bg-amber-600 text-white w-full sm:w-auto"
              onClick={saveReset}
            >
              <KeyRound className="h-3.5 w-3.5" />
              {t("পাসওয়ার্ড সেট করুন", "Set Password")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Stat({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) {
  return (
    <Card><CardContent className="flex items-center justify-between p-4">
      <div><div className="text-xs text-muted-foreground">{label}</div><div className="text-2xl font-bold">{value}</div></div>
      <div className="h-9 w-9 rounded-md bg-muted grid place-items-center">{icon}</div>
    </CardContent></Card>
  );
}
