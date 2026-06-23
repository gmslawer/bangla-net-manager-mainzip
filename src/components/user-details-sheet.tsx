import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import {
  AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogFooter,
  AlertDialogTitle, AlertDialogDescription, AlertDialogAction, AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { Pencil, Trash2, Power, Mail, Phone, User as UserIcon, ShieldCheck, Calendar, History, Plus, Edit3, PowerOff, X, KeyRound, Save, AlertTriangle, Users as UsersIcon, Receipt, LifeBuoy, ClipboardList } from "lucide-react";
import { updateUser, type AppUser } from "@/lib/use-users";
import { useUserLogs, logUserAction, type UserLogAction } from "@/lib/use-user-logs";
import { useRoles, setRoles, type AclRole } from "@/lib/use-acl";

// Deterministic mock counts of data linked to a user (bills, tickets, etc.)
function getUserDataCounts(user: AppUser) {
  const seed = user.id * 2654435761;
  const pick = (n: number, mod: number) => Math.abs(Math.floor(seed / Math.pow(7, n))) % mod;
  if (user.isReseller) {
    return {
      customers: pick(1, 80) + 5,
      bills: pick(2, 120) + 8,
      tickets: pick(3, 15),
      tasks: pick(4, 10),
    };
  }
  return {
    customers: 0,
    bills: pick(2, 25),
    tickets: pick(3, 30) + 1,
    tasks: pick(4, 20) + 1,
  };
}

const PERM_GROUPS: { label: { bn: string; en: string }; perms: string[] }[] = [
  { label: { bn: "সারসংক্ষেপ", en: "Overview" }, perms: ["all", "configuration", "system", "user-role"] },
  { label: { bn: "গ্রাহক ও বিলিং", en: "Clients & Billing" }, perms: ["client", "packages", "billing", "sales", "income", "expense", "daily-account", "accounting", "report"] },
  { label: { bn: "নেটওয়ার্ক", en: "Network" }, perms: ["mikrotik", "olt", "onu", "network", "bandwidth-buy", "bandwidth-sale"] },
  { label: { bn: "অপারেশনস", en: "Operations" }, perms: ["task", "ticket", "support", "sms", "events", "vas"] },
  { label: { bn: "ইনভেন্টরি ও সম্পদ", en: "Inventory & Assets" }, perms: ["inventory", "assets", "purchase", "mac-reseller"] },
  { label: { bn: "মানবসম্পদ", en: "Human Resources" }, perms: ["hr", "leave"] },
  { label: { bn: "রিসেলার", en: "Reseller" }, perms: ["reseller", "reseller-client", "reseller-billing", "reseller-package", "reseller-report"] },
];

export function UserDetailsSheet({
  user, open, onOpenChange, roleName, onEdit, onDelete, onToggleStatus, t,
}: {
  user: AppUser | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  roleName: (id: number) => string;
  onEdit: (u: AppUser) => void;
  onDelete: (u: AppUser) => void;
  onToggleStatus: (u: AppUser) => void;
  t: (bn: string, en: string) => string;
}) {
  const logs = useUserLogs(user?.id);
  const roles = useRoles();
  const currentRole: AclRole | undefined = useMemo(
    () => roles.find((r) => r.id === user?.roleId),
    [roles, user?.roleId],
  );
  const [permsDraft, setPermsDraft] = useState<string[] | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const effectivePerms = permsDraft ?? currentRole?.perms ?? [];
  const dirty = permsDraft !== null && currentRole
    ? JSON.stringify([...permsDraft].sort()) !== JSON.stringify([...currentRole.perms].sort())
    : false;

  const onRoleChange = (v: string) => {
    if (!user) return;
    const newRoleId = Number(v);
    if (newRoleId === user.roleId) return;
    updateUser(user.id, { roleId: newRoleId });
    setPermsDraft(null);
    toast.success(t("রোল আপডেট হয়েছে", "Role updated"));
  };
  const togglePerm = (p: string) => {
    setPermsDraft((d) => {
      const base = d ?? currentRole?.perms ?? [];
      return base.includes(p) ? base.filter((x) => x !== p) : [...base, p];
    });
  };
  const savePerms = () => {
    if (!user || !currentRole || !permsDraft) return;
    setRoles(roles.map((r) => (r.id === currentRole.id ? { ...r, perms: permsDraft } : r)));
    logUserAction({
      userId: user.id, userName: user.name, action: "update",
      detail: t(`রোল "${currentRole.name}" এর পারমিশন পরিবর্তন`, `Permissions changed on role "${currentRole.name}"`),
    });
    setPermsDraft(null);
    toast.success(t("পারমিশন সেভ হয়েছে", "Permissions saved"));
  };
  const doDelete = () => {
    if (!user) return;
    if (confirmText.trim() !== user.name) {
      toast.error(t("নাম মেলেনি। সঠিক নাম টাইপ করুন।", "Name didn't match. Please type the correct name."));
      return;
    }
    try {
      onDelete(user);
      setDeleteOpen(false);
      onOpenChange(false);
      toast.success(t(`"${user.name}" ডিলেট হয়েছে`, `"${user.name}" deleted successfully`));
    } catch (e) {
      toast.error(t("ডিলেট করতে ব্যর্থ হয়েছে। আবার চেষ্টা করুন।", "Delete failed. Please try again."));
    }
  };
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-md overflow-y-auto">
        {user && (
          <>
            <SheetHeader>
              <SheetTitle className="flex items-center gap-2">
                <UserIcon className="h-5 w-5 text-primary" />
                {user.name}
              </SheetTitle>
              <SheetDescription>
                {user.isReseller ? t("রিসেলার অ্যাকাউন্ট", "Reseller account") : t("সিস্টেম ইউজার", "System user")}
              </SheetDescription>
            </SheetHeader>

            <div className="mt-4 flex items-center gap-2">
              <Badge variant="secondary"><ShieldCheck className="h-3 w-3 mr-1" />{roleName(user.roleId)}</Badge>
              <Badge className={user.status === "active" ? "bg-emerald-500/15 text-emerald-600" : ""} variant={user.status === "active" ? "default" : "outline"}>
                {user.status === "active" ? t("সক্রিয়", "Active") : t("নিষ্ক্রিয়", "Inactive")}
              </Badge>
            </div>

            <Separator className="my-4" />

            <div className="space-y-3 text-sm">
              <Row icon={<UserIcon className="h-4 w-4" />} label={t("ইউজারনেম", "Username")} value={user.username} mono />
              <Row icon={<Mail className="h-4 w-4" />} label={t("ইমেইল", "Email")} value={user.email || "—"} />
              <Row icon={<Phone className="h-4 w-4" />} label={t("ফোন", "Phone")} value={user.phone || "—"} />
              <Row icon={<Calendar className="h-4 w-4" />} label={t("যোগদান", "Joined")} value={user.createdAt} />
            </div>

            <Separator className="my-4" />

            <div>
              <div className="flex items-center gap-2 mb-2">
                <ShieldCheck className="h-4 w-4 text-muted-foreground" />
                <h3 className="text-sm font-semibold">{t("রোল ও পারমিশন", "Role & Permissions")}</h3>
              </div>
              <div className="grid gap-1.5 mb-3">
                <label className="text-xs text-muted-foreground">{t("রোল", "Role")}</label>
                <Select value={String(user.roleId)} onValueChange={onRoleChange}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {roles.map((r) => (
                      <SelectItem key={r.id} value={String(r.id)}>{r.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {currentRole && (
                <div className="rounded-md border p-3 space-y-3">
                  <div className="flex items-start gap-2 text-[11px] text-muted-foreground">
                    <AlertTriangle className="h-3.5 w-3.5 mt-0.5 text-amber-500 shrink-0" />
                    <span>{t(
                      `পারমিশন পরিবর্তন "${currentRole.name}" রোলের সব ইউজারের জন্য প্রযোজ্য হবে।`,
                      `Permission changes apply to all users with the "${currentRole.name}" role.`,
                    )}</span>
                  </div>

                  {PERM_GROUPS.map((g) => (
                    <div key={g.label.en}>
                      <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground mb-1.5">
                        {t(g.label.bn, g.label.en)}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {g.perms.map((p) => {
                          const id = `perm-${user.id}-${p}`;
                          const checked = effectivePerms.includes(p);
                          return (
                            <label key={p} htmlFor={id} className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs cursor-pointer ${checked ? "bg-primary/10 border-primary/40" : "hover:bg-muted/50"}`}>
                              <Checkbox id={id} checked={checked} onCheckedChange={() => togglePerm(p)} />
                              <span>{p}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <Button size="sm" variant="ghost" disabled={!dirty} onClick={() => setPermsDraft(null)}>
                      {t("রিসেট", "Reset")}
                    </Button>
                    <Button size="sm" className="gap-1.5" disabled={!dirty} onClick={savePerms}>
                      <Save className="h-3.5 w-3.5" /> {t("সেভ", "Save")}
                    </Button>
                  </div>
                </div>
              )}
            </div>

            <Separator className="my-4" />


            <div className="space-y-2">
              <Button className="w-full gap-2" onClick={() => { onEdit(user); onOpenChange(false); }}>
                <Pencil className="h-4 w-4" /> {t("এডিট করুন", "Edit")}
              </Button>
              <Button variant="outline" className="w-full gap-2" onClick={() => onToggleStatus(user)}>
                <Power className="h-4 w-4" />
                {user.status === "active" ? t("নিষ্ক্রিয় করুন", "Deactivate") : t("সক্রিয় করুন", "Activate")}
              </Button>
              <Button
                variant="destructive"
                className="w-full gap-2"
                onClick={() => { setDeleteOpen(true); setConfirmText(""); }}
              >
                <Trash2 className="h-4 w-4" /> {t("ডিলেট করুন", "Delete")}
              </Button>
            </div>

            <Separator className="my-4" />

            <div>
              <div className="flex items-center gap-2 mb-3">
                <History className="h-4 w-4 text-muted-foreground" />
                <h3 className="text-sm font-semibold">{t("অ্যাকশন লগ", "Action Log")}</h3>
                <Badge variant="secondary" className="ml-auto">{logs.length}</Badge>
              </div>
              {logs.length === 0 ? (
                <div className="text-xs text-muted-foreground text-center py-6 border border-dashed rounded-md">
                  {t("কোনো ইতিহাস নেই", "No history yet")}
                </div>
              ) : (
                <ol className="relative border-l ml-2 space-y-3 max-h-72 overflow-y-auto pr-1">
                  {logs.map((l) => (
                    <li key={l.id} className="ml-4">
                      <span className={`absolute -left-2.5 mt-0.5 h-5 w-5 rounded-full grid place-items-center text-white ${actionColor(l.action)}`}>
                        {actionIcon(l.action)}
                      </span>
                      <div className="text-xs">
                        <div className="font-medium">{actionLabel(l.action, t)}</div>
                        {l.detail && <div className="text-muted-foreground">{l.detail}</div>}
                        <div className="text-muted-foreground mt-0.5">
                          {l.by} · {formatTime(l.at)}
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle className="flex items-center gap-2 text-destructive">
                    <AlertTriangle className="h-5 w-5" />
                    {t("নিশ্চিতভাবে ডিলেট করতে চান?", "Are you absolutely sure?")}
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    {t(
                      `এই অ্যাকাউন্টটি স্থায়ীভাবে মুছে ফেলা হবে। এটি ফিরিয়ে আনা যাবে না। নিশ্চিত করতে "${user.name}" টাইপ করুন।`,
                      `This account will be permanently deleted. This cannot be undone. Type "${user.name}" to confirm.`
                    )}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                {(() => {
                  const c = getUserDataCounts(user);
                  const total = c.customers + c.bills + c.tickets + c.tasks;
                  const items: { icon: React.ReactNode; label: string; n: number }[] = [
                    { icon: <UsersIcon className="h-3.5 w-3.5" />, label: t("গ্রাহক", "Customers"), n: c.customers },
                    { icon: <Receipt className="h-3.5 w-3.5" />, label: t("বিলিং রেকর্ড", "Billing records"), n: c.bills },
                    { icon: <LifeBuoy className="h-3.5 w-3.5" />, label: t("সাপোর্ট টিকিট", "Support tickets"), n: c.tickets },
                    { icon: <ClipboardList className="h-3.5 w-3.5" />, label: t("টাস্ক", "Tasks"), n: c.tasks },
                  ];
                  return (
                    <div className="rounded-md border bg-muted/30 p-3 space-y-2">
                      <div className="text-xs font-medium flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                        {total > 0
                          ? t(
                              `এই ইউজারের সাথে ${total}টি রেকর্ড যুক্ত আছে:`,
                              `${total} record(s) are linked to this user:`,
                            )
                          : t("এই ইউজারের সাথে কোনো রেকর্ড যুক্ত নেই।", "No linked records found.")}
                      </div>
                      {total > 0 && (
                        <ul className="grid grid-cols-2 gap-1.5 text-xs">
                          {items.map((it) => (
                            <li
                              key={it.label}
                              className={`flex items-center justify-between rounded border px-2 py-1 ${it.n > 0 ? "bg-background" : "opacity-60"}`}
                            >
                              <span className="flex items-center gap-1.5 text-muted-foreground">
                                {it.icon}
                                {it.label}
                              </span>
                              <span className="font-semibold tabular-nums">{it.n}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })()}
                <div className="py-2">
                  <Input
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    placeholder={t("নাম টাইপ করুন...", "Type the name...")}
                    className="w-full"
                    autoFocus
                  />
                </div>
                <AlertDialogFooter>
                  <AlertDialogCancel onClick={() => { setConfirmText(""); }}>
                    {t("বাতিল", "Cancel")}
                  </AlertDialogCancel>
                  <AlertDialogAction
                    onClick={(e) => { e.preventDefault(); doDelete(); }}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    disabled={confirmText.trim() !== user.name}
                  >
                    <Trash2 className="h-4 w-4 mr-1.5" />
                    {t("ডিলেট করুন", "Delete")}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function actionColor(a: UserLogAction): string {
  switch (a) {
    case "create": return "bg-emerald-500";
    case "update": return "bg-blue-500";
    case "activate": return "bg-emerald-600";
    case "deactivate": return "bg-amber-500";
    case "delete": return "bg-destructive";
  }
}
function actionIcon(a: UserLogAction) {
  const cls = "h-3 w-3";
  switch (a) {
    case "create": return <Plus className={cls} />;
    case "update": return <Edit3 className={cls} />;
    case "activate": return <Power className={cls} />;
    case "deactivate": return <PowerOff className={cls} />;
    case "delete": return <X className={cls} />;
  }
}
function actionLabel(a: UserLogAction, t: (bn: string, en: string) => string): string {
  switch (a) {
    case "create": return t("তৈরি করা হয়েছে", "Created");
    case "update": return t("আপডেট করা হয়েছে", "Updated");
    case "activate": return t("সক্রিয় করা হয়েছে", "Activated");
    case "deactivate": return t("নিষ্ক্রিয় করা হয়েছে", "Deactivated");
    case "delete": return t("ডিলেট করা হয়েছে", "Deleted");
  }
}
function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString();
  } catch { return iso; }
}

function Row({ icon, label, value, mono }: { icon: React.ReactNode; label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex items-center gap-2 text-muted-foreground min-w-[100px]">
        {icon}<span>{label}</span>
      </div>
      <div className={`text-right ${mono ? "font-mono text-xs" : ""}`}>{value}</div>
    </div>
  );
}
