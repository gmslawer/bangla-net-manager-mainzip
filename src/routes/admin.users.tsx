import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { Plus, Pencil, Trash2, Search, ShieldCheck, UserCog, KeyRound, Power, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useLang } from "@/lib/i18n";
import { useRoles } from "@/lib/use-acl";
import { useUsers, addUser, updateUser, deleteUser, type AppUser } from "@/lib/use-users";
import { UserDetailsSheet } from "@/components/user-details-sheet";

const PAGE_SIZE = 10;

export const Route = createFileRoute("/admin/users")({
  component: UsersPage,
  head: () => ({ meta: [{ title: "User Management — MYSOFTBD NET" }] }),
});

type Draft = Omit<AppUser, "id" | "createdAt" | "isReseller"> & { isReseller: boolean };

const empty: Draft = {
  name: "", username: "", email: "", phone: "",
  roleId: 1, isReseller: false, status: "active",
};

function UsersPage() {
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

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return users
      .filter((u) => !u.isReseller)
      .filter((u) => {
        if (statusFilter !== "all" && u.status !== statusFilter) return false;
        if (roleFilter !== "all" && String(u.roleId) !== roleFilter) return false;
        return true;
      })
      .filter((u) => !term || u.name.toLowerCase().includes(term) || u.username.toLowerCase().includes(term) || u.email.toLowerCase().includes(term));
  }, [users, q, statusFilter, roleFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const list = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const openNew = () => { setEditing(null); setDraft(empty); setOpen(true); };
  const openEdit = (u: AppUser) => {
    setEditing(u);
    setDraft({ name: u.name, username: u.username, email: u.email, phone: u.phone, roleId: u.roleId, isReseller: u.isReseller, status: u.status });
    setOpen(true);
  };

  const save = () => {
    if (!draft.name.trim() || !draft.username.trim()) {
      toast.error(t("নাম ও ইউজারনেম দিন", "Name and username required")); return;
    }
    if (editing) {
      updateUser(editing.id, draft);
      toast.success(t("আপডেট হয়েছে", "User updated"));
    } else {
      addUser(draft);
      toast.success(t("ইউজার যোগ হয়েছে", "User added"));
    }
    setOpen(false);
  };

  const remove = (u: AppUser) => {
    if (!confirm(t(`"${u.name}" ডিলেট করবেন?`, `Delete "${u.name}"?`))) return;
    deleteUser(u.id);
    toast.success(t("ডিলেট হয়েছে", "Deleted"));
  };

  const toggleStatus = (u: AppUser) => {
    updateUser(u.id, { status: u.status === "active" ? "inactive" : "active" });
  };

  const roleName = (id: number) => roles.find((r) => r.id === id)?.name ?? "—";

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <UserCog className="h-6 w-6 text-primary" />
            {t("ইউজার ব্যবস্থাপনা", "User Management")}
          </h1>
          <p className="text-sm text-muted-foreground">{t("সিস্টেম ইউজার অ্যাড, এডিট, ডিলেট ও রোল অ্যাসাইন করুন", "Add, edit, delete system users and assign roles")}</p>
        </div>
        <Button onClick={openNew} className="gap-2"><Plus className="h-4 w-4" />{t("নতুন ইউজার", "New User")}</Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label={t("মোট ইউজার", "Total Users")} value={filtered.length} icon={<UserCog className="h-4 w-4" />} />
        <StatCard label={t("সক্রিয়", "Active")} value={filtered.filter(u => u.status === "active").length} icon={<Power className="h-4 w-4 text-emerald-500" />} />
        <StatCard label={t("রোল", "Roles")} value={roles.length} icon={<ShieldCheck className="h-4 w-4 text-violet-500" />} />
      </div>

      <Card>
        <CardHeader className="pb-0">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-base">{t("ইউজার লিস্ট", "User List")}</CardTitle>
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
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <button onClick={() => toggleStatus(u)} className="inline-flex">
                        <Badge variant={u.status === "active" ? "default" : "outline"} className={u.status === "active" ? "bg-emerald-500/15 text-emerald-600 hover:bg-emerald-500/25" : ""}>
                          {u.status === "active" ? t("সক্রিয়", "Active") : t("নিষ্ক্রিয়", "Inactive")}
                        </Badge>
                      </button>
                    </TableCell>
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex gap-1">
                        <Button size="icon" variant="ghost" onClick={() => openEdit(u)} title="Edit"><Pencil className="h-4 w-4" /></Button>
                        <Button size="icon" variant="ghost" onClick={() => remove(u)} title="Delete" className="text-destructive hover:text-destructive"><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {list.length === 0 && (
                  <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-8">{t("কোনো ইউজার পাওয়া যায়নি", "No users found")}</TableCell></TableRow>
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
        roles={roles} editing={editing} onSave={save} lang={lang} t={t}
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
    </div>
  );
}

function StatCard({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="flex items-center justify-between p-4">
        <div>
          <div className="text-xs text-muted-foreground">{label}</div>
          <div className="text-2xl font-bold">{value}</div>
        </div>
        <div className="h-9 w-9 rounded-md bg-muted grid place-items-center">{icon}</div>
      </CardContent>
    </Card>
  );
}

export function UserDialog({
  open, setOpen, draft, setDraft, roles, editing, onSave, t,
  resellerOnly = false,
}: {
  open: boolean; setOpen: (v: boolean) => void;
  draft: Draft; setDraft: (d: Draft) => void;
  roles: { id: number; name: string }[];
  editing: AppUser | null;
  onSave: () => void;
  lang: string;
  t: (bn: string, en: string) => string;
  resellerOnly?: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="h-4 w-4" />
            {editing ? t("ইউজার এডিট", "Edit User") : t("নতুন ইউজার", "New User")}
          </DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          <div className="grid gap-2 sm:grid-cols-2">
            <Field label={t("নাম", "Name")}>
              <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </Field>
            <Field label={t("ইউজারনেম", "Username")}>
              <Input value={draft.username} onChange={(e) => setDraft({ ...draft, username: e.target.value })} />
            </Field>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <Field label={t("ইমেইল", "Email")}>
              <Input type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
            </Field>
            <Field label={t("ফোন", "Phone")}>
              <Input value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} />
            </Field>
          </div>
          <Field label={t("রোল", "Role")}>
            <Select value={String(draft.roleId)} onValueChange={(v) => setDraft({ ...draft, roleId: Number(v) })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {roles.map((r) => (
                  <SelectItem key={r.id} value={String(r.id)}>{r.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <div className="flex items-center justify-between rounded-md border p-3">
            <div>
              <div className="text-sm font-medium">{t("রিসেলার অ্যাকাউন্ট", "Reseller Account")}</div>
              <div className="text-xs text-muted-foreground">{t("রিসেলার লিস্টে দেখাবে", "Appears in reseller list")}</div>
            </div>
            <Switch
              checked={draft.isReseller}
              disabled={resellerOnly}
              onCheckedChange={(v) => setDraft({ ...draft, isReseller: v })}
            />
          </div>
          <div className="flex items-center justify-between rounded-md border p-3">
            <div className="text-sm font-medium">{t("সক্রিয়", "Active")}</div>
            <Switch
              checked={draft.status === "active"}
              onCheckedChange={(v) => setDraft({ ...draft, status: v ? "active" : "inactive" })}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>{t("বাতিল", "Cancel")}</Button>
          <Button onClick={onSave}>{editing ? t("আপডেট", "Update") : t("সেভ", "Save")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  );
}
