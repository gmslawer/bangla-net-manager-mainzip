import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { Plus, Pencil, Trash2, Shield, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useLang } from "@/lib/i18n";
import { useRoles, setRoles, type AclRole } from "@/lib/use-acl";
import { useUsers } from "@/lib/use-users";

export const Route = createFileRoute("/admin/permissions")({
  component: PermissionsPage,
  head: () => ({ meta: [{ title: "Permission Management — MYSOFTBD NET" }] }),
});

const PERM_GROUPS: { label: { bn: string; en: string }; perms: string[] }[] = [
  { label: { bn: "সারসংক্ষেপ", en: "Overview" }, perms: ["all", "configuration", "system", "user-role"] },
  { label: { bn: "গ্রাহক ও বিলিং", en: "Clients & Billing" }, perms: ["client", "packages", "billing", "sales", "income", "expense", "daily-account", "accounting", "report"] },
  { label: { bn: "নেটওয়ার্ক", en: "Network" }, perms: ["mikrotik", "olt", "onu", "network", "bandwidth-buy", "bandwidth-sale"] },
  { label: { bn: "অপারেশনস", en: "Operations" }, perms: ["task", "ticket", "support", "sms", "events", "vas"] },
  { label: { bn: "ইনভেন্টরি ও সম্পদ", en: "Inventory & Assets" }, perms: ["inventory", "assets", "purchase", "mac-reseller"] },
  { label: { bn: "মানবসম্পদ", en: "Human Resources" }, perms: ["hr", "leave"] },
  { label: { bn: "রিসেলার", en: "Reseller" }, perms: ["reseller", "reseller-client", "reseller-billing", "reseller-package", "reseller-report"] },
];

function PermissionsPage() {
  const { t, lang } = useLang();
  const roles = useRoles();
  const users = useUsers();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AclRole | null>(null);
  const [draft, setDraft] = useState<{ name: string; perms: string[] }>({ name: "", perms: [] });

  const userCount = (roleId: number) => users.filter((u) => u.roleId === roleId).length;

  const openNew = () => { setEditing(null); setDraft({ name: "", perms: [] }); setOpen(true); };
  const openEdit = (r: AclRole) => { setEditing(r); setDraft({ name: r.name, perms: [...r.perms] }); setOpen(true); };

  const togglePerm = (p: string) => {
    setDraft((d) => ({ ...d, perms: d.perms.includes(p) ? d.perms.filter((x) => x !== p) : [...d.perms, p] }));
  };

  const save = () => {
    if (!draft.name.trim()) { toast.error(t("রোল নাম দিন", "Role name required")); return; }
    if (editing) {
      setRoles(roles.map((r) => r.id === editing.id ? { ...r, name: draft.name, perms: draft.perms } : r));
      toast.success(t("রোল আপডেট হয়েছে", "Role updated"));
    } else {
      const id = (roles.reduce((m, r) => Math.max(m, r.id), 0) || 0) + 1;
      setRoles([...roles, { id, name: draft.name, users: 0, perms: draft.perms }]);
      toast.success(t("রোল যোগ হয়েছে", "Role created"));
    }
    setOpen(false);
  };

  const remove = (r: AclRole) => {
    if (r.id === 1) { toast.error(t("সুপার অ্যাডমিন ডিলেট করা যাবে না", "Cannot delete Super Admin")); return; }
    if (!confirm(t(`"${r.name}" রোল ডিলেট করবেন?`, `Delete role "${r.name}"?`))) return;
    setRoles(roles.filter((x) => x.id !== r.id));
    toast.success(t("ডিলেট হয়েছে", "Deleted"));
  };

  const totalPerms = useMemo(() => PERM_GROUPS.reduce((s, g) => s + g.perms.length, 0), []);

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Shield className="h-6 w-6 text-primary" />
            {t("পারমিশন ব্যবস্থাপনা", "Permission Management")}
          </h1>
          <p className="text-sm text-muted-foreground">{t("রোল তৈরি, এডিট এবং প্রতিটি মডিউলের জন্য পারমিশন অ্যাসাইন করুন", "Create roles, edit them, and assign permissions per module")}</p>
        </div>
        <Button onClick={openNew} className="gap-2"><Plus className="h-4 w-4" />{t("নতুন রোল", "New Role")}</Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">{t("মোট রোল", "Total Roles")}</div><div className="text-2xl font-bold">{roles.length}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">{t("মোট পারমিশন", "Permissions")}</div><div className="text-2xl font-bold">{totalPerms}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">{t("মোট ইউজার", "Users")}</div><div className="text-2xl font-bold">{users.length}</div></CardContent></Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">{t("রোল লিস্ট", "Roles")}</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>{t("রোল নাম", "Role Name")}</TableHead>
                  <TableHead>{t("ইউজার", "Users")}</TableHead>
                  <TableHead>{t("পারমিশন", "Permissions")}</TableHead>
                  <TableHead className="text-right">{t("অ্যাকশন", "Actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {roles.map((r, i) => (
                  <TableRow key={r.id}>
                    <TableCell className="text-muted-foreground">{i + 1}</TableCell>
                    <TableCell className="font-medium">{r.name}</TableCell>
                    <TableCell><Badge variant="secondary">{userCount(r.id)}</Badge></TableCell>
                    <TableCell>
                      <Badge variant="outline">{r.perms.includes("all") ? t("সব", "All") : `${r.perms.length}`}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex gap-1">
                        <Button size="icon" variant="ghost" onClick={() => openEdit(r)}><Pencil className="h-4 w-4" /></Button>
                        <Button size="icon" variant="ghost" onClick={() => remove(r)} className="text-destructive hover:text-destructive" disabled={r.id === 1}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Shield className="h-4 w-4" />{editing ? t("রোল এডিট", "Edit Role") : t("নতুন রোল", "New Role")}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid gap-1.5">
              <Label className="text-xs">{t("রোল নাম", "Role Name")}</Label>
              <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder={t("যেমন: ম্যানেজার", "e.g. Manager")} />
            </div>
            <div className="grid gap-1.5">
              <Label className="text-xs">{t("পারমিশন সিলেক্ট করুন", "Select Permissions")}</Label>
              <div className="max-h-80 overflow-y-auto rounded-lg border bg-muted/30 p-3 space-y-3">
                {PERM_GROUPS.map((g) => (
                  <div key={g.label.en} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{lang === "bn" ? g.label.bn : g.label.en}</div>
                      <button
                        type="button"
                        onClick={() => {
                          const allSelected = g.perms.every((p) => draft.perms.includes(p));
                          setDraft({ ...draft, perms: allSelected ? draft.perms.filter((p) => !g.perms.includes(p)) : Array.from(new Set([...draft.perms, ...g.perms])) });
                        }}
                        className="text-[10px] text-primary hover:underline"
                      >{t("সব টগল", "Toggle all")}</button>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                      {g.perms.map((p) => {
                        const checked = draft.perms.includes(p);
                        return (
                          <label key={p} className={`flex cursor-pointer items-center gap-2 rounded-md border bg-background px-2 py-1.5 text-xs transition-colors ${checked ? "border-primary/50 bg-primary/5" : "hover:bg-muted/50"}`}>
                            <Checkbox checked={checked} onCheckedChange={() => togglePerm(p)} />
                            <span className="font-mono">{p}</span>
                            {checked && <Check className="ml-auto h-3 w-3 text-primary" />}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              <div className="text-xs text-muted-foreground">{t("নির্বাচিত", "Selected")}: <span className="font-semibold text-foreground">{draft.perms.length}</span></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>{t("বাতিল", "Cancel")}</Button>
            <Button onClick={save}>{editing ? t("আপডেট", "Update") : t("সেভ", "Save")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
