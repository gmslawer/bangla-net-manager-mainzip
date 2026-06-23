import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "@/components/module-shell";
import { useLang } from "@/lib/i18n";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";

const ALL_PERMS = [
  "all",
  // Clients & Billing
  "client", "billing", "income", "expense", "daily-account", "accounting", "report",
  // Network
  "mikrotik", "olt", "onu", "network", "bandwidth-buy", "bandwidth-sale",
  // Operations
  "task", "ticket", "support", "sms", "events", "vas",
  // Inventory & Sales
  "inventory", "assets", "purchase", "sales", "packages", "mac-reseller",
  // HR
  "hr", "leave",
  // Reseller-specific
  "reseller", "reseller-client", "reseller-billing", "reseller-package", "reseller-report",
  // System
  "configuration", "system", "user-role",
] as const;
import {
  Building2, MapPin, Users2, Receipt, CreditCard, Bell, Mail, MessageSquare, Shield,
  FileText, Save, Plus, Trash2, Edit3, Globe, Palette, Database, Download, Upload, Server,
} from "lucide-react";
import { toast } from "sonner";
import { BrandUploader } from "@/components/brand-uploader";
import { LogoCropControls } from "@/components/logo-crop-controls";
import { useBrandAsset } from "@/lib/use-brand-asset";
import { useCompany, saveCompany } from "@/lib/use-company";
import { useRoles, setRoles as setAclRoles, type AclRole } from "@/lib/use-acl";

export const Route = createFileRoute("/admin/configuration")({
  component: ConfigurationPage,
});

type Zone = { id: number; name: string; code: string; manager: string; clients: number; active: boolean };
type Role = { id: number; name: string; users: number; perms: string[] };

function ConfigurationPage() {
  const { t, lang, setLang } = useLang();
  const [zones, setZones] = useState<Zone[]>([
    { id: 1, name: lang === "bn" ? "মিরপুর জোন" : "Mirpur Zone", code: "MRP", manager: "রাকিব", clients: 184, active: true },
    { id: 2, name: lang === "bn" ? "ধানমন্ডি জোন" : "Dhanmondi Zone", code: "DMD", manager: "সাব্বির", clients: 142, active: true },
    { id: 3, name: lang === "bn" ? "উত্তরা জোন" : "Uttara Zone", code: "UTR", manager: "ইমরান", clients: 96, active: true },
    { id: 4, name: lang === "bn" ? "গুলশান জোন" : "Gulshan Zone", code: "GLS", manager: "নাফিস", clients: 71, active: false },
  ]);
  const roles = useRoles();
  const setRoles = (updater: (prev: AclRole[]) => AclRole[]) => setAclRoles(updater(roles));
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [newRoleOpen, setNewRoleOpen] = useState(false);
  const [newRole, setNewRole] = useState<{ name: string; perms: string[] }>({ name: "", perms: [] });

  const togglePerm = (list: string[], perm: string) =>
    list.includes(perm) ? list.filter((p) => p !== perm) : [...list, perm];

  const openNewRole = () => { setNewRole({ name: "", perms: [] }); setNewRoleOpen(true); };
  const addRole = () => {
    if (!newRole.name.trim()) { toast.error(t("রোলের নাম দিন", "Enter role name")); return; }
    setRoles((rs) => [...rs, { id: Date.now(), name: newRole.name.trim(), users: 0, perms: newRole.perms }]);
    setNewRoleOpen(false);
    toast.success(t("রোল যোগ হয়েছে", "Role added"));
  };
  const saveEditedRole = () => {
    if (!editingRole) return;
    if (!editingRole.name.trim()) { toast.error(t("রোলের নাম দিন", "Enter role name")); return; }
    setRoles((rs) => rs.map((x) => x.id === editingRole.id ? { ...x, name: editingRole.name.trim(), perms: editingRole.perms } : x));
    setEditingRole(null);
    toast.success(t("রোল আপডেট হয়েছে", "Role updated"));
  };
  const removeRole = (id: number) => {
    setRoles((rs) => rs.filter((x) => x.id !== id));
    toast.success(t("রোল মুছে ফেলা হয়েছে", "Role removed"));
  };
  const [newZone, setNewZone] = useState({ name: "", code: "", manager: "" });
  const [editingZone, setEditingZone] = useState<Zone | null>(null);
  const company = useCompany();
  const [companyErrors, setCompanyErrors] = useState<{ name?: string; tagline?: string }>({});

  const addZone = () => {
    if (!newZone.name.trim() || !newZone.code.trim()) {
      toast.error(t("জোন নাম ও কোড দিন", "Enter zone name and code"));
      return;
    }
    setZones((z) => [...z, { id: Date.now(), ...newZone, clients: 0, active: true }]);
    setNewZone({ name: "", code: "", manager: "" });
    toast.success(t("জোন যোগ হয়েছে", "Zone added"));
  };
  const removeZone = (id: number) => {
    setZones((z) => z.filter((x) => x.id !== id));
    toast.success(t("জোন মুছে ফেলা হয়েছে", "Zone removed"));
  };
  const saveEditedZone = () => {
    if (!editingZone) return;
    if (!editingZone.name.trim() || !editingZone.code.trim()) {
      toast.error(t("জোন নাম ও কোড দিন", "Enter zone name and code"));
      return;
    }
    setZones((zs) => zs.map((x) => x.id === editingZone.id ? editingZone : x));
    setEditingZone(null);
    toast.success(t("জোন আপডেট হয়েছে", "Zone updated"));
  };
  const save = (label: string) => {
    try {
      // future: real persistence may throw
      toast.success(t(`${label} সংরক্ষণ হয়েছে`, `${label} saved`));
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      toast.error(t(`${label} সংরক্ষণ ব্যর্থ`, `${label} save failed`), { description: reason });
    }
  };

  const [toastTimer, setToastTimer] = useState<ReturnType<typeof setTimeout> | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const saveCompanyWithToast = (data: Partial<import("@/lib/use-company").CompanyInfo>) => {
    const errors: { name?: string; tagline?: string } = {};
    if (data.name !== undefined && !data.name.trim()) {
      errors.name = t("কোম্পানির নাম খালি রাখা যাবে না", "Company name cannot be empty");
    }
    if (data.tagline !== undefined && !data.tagline.trim()) {
      errors.tagline = t("ট্যাগলাইন খালি রাখা যাবে না", "Tagline cannot be empty");
    }
    setCompanyErrors(errors);
    if (errors.name || errors.tagline) {
      toast.error(t("ভ্যালিডেশন ব্যর্থ", "Validation failed"), {
        description: errors.name || errors.tagline || "",
      });
      return;
    }
    try {
      saveCompany(data);
      setLastError(null);
    } catch (err) {
      setLastError(err instanceof Error ? err.message : String(err));
    }
    if (toastTimer) clearTimeout(toastTimer);
    const timer = setTimeout(() => {
      setLastError((prev) => {
        if (prev) {
          toast.error(t("কোম্পানি তথ্য আপডেট ব্যর্থ", "Company info update failed"), {
            description: prev,
          });
          return null;
        }
        toast.success(t("কোম্পানি তথ্য আপডেট হয়েছে", "Company info updated"));
        return null;
      });
    }, 600);
    setToastTimer(timer);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("কনফিগারেশন", "Configuration")}
        subtitle={t(
          "কোম্পানি, জোন, ইউজার রোল, ট্যাক্স, পেমেন্ট গেটওয়ে, নোটিফিকেশন ও সিস্টেম সেটআপ এক জায়গায়।",
          "Company, zones, user roles, tax, payment gateway, notifications and system setup — all in one place."
        )}
        actions={
          <Button onClick={() => save(t("সমস্ত সেটিংস", "All settings"))} className="gap-2">
            <Save className="h-4 w-4" /> {t("সব সংরক্ষণ", "Save all")}
          </Button>
        }
      />

      <Tabs defaultValue="company" className="space-y-4">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 rounded-xl bg-muted/60 p-1">
          <TabsTrigger value="company" className="gap-1.5"><Building2 className="h-4 w-4" />{t("কোম্পানি", "Company")}</TabsTrigger>
          <TabsTrigger value="zones" className="gap-1.5"><MapPin className="h-4 w-4" />{t("জোন/এরিয়া", "Zones")}</TabsTrigger>
          <TabsTrigger value="roles" className="gap-1.5"><Users2 className="h-4 w-4" />{t("রোল ও পারমিশন", "Roles")}</TabsTrigger>
          <TabsTrigger value="billing" className="gap-1.5"><Receipt className="h-4 w-4" />{t("বিলিং", "Billing")}</TabsTrigger>
          <TabsTrigger value="gateway" className="gap-1.5"><CreditCard className="h-4 w-4" />{t("গেটওয়ে", "Gateway")}</TabsTrigger>
          <TabsTrigger value="notify" className="gap-1.5"><Bell className="h-4 w-4" />{t("নোটিফিকেশন", "Notifications")}</TabsTrigger>
          <TabsTrigger value="invoice" className="gap-1.5"><FileText className="h-4 w-4" />{t("ইনভয়েস", "Invoice")}</TabsTrigger>
          <TabsTrigger value="system" className="gap-1.5"><Shield className="h-4 w-4" />{t("সিস্টেম", "System")}</TabsTrigger>
        </TabsList>

        {/* COMPANY */}
        <TabsContent value="company">
          <Card>
            <CardHeader>
              <CardTitle>{t("কোম্পানি তথ্য", "Company Information")}</CardTitle>
              <CardDescription>{t("ইনভয়েস, রিপোর্ট ও SMS-এ এই তথ্য ব্যবহৃত হবে।", "Used in invoices, reports and SMS.")}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <Field
                label={t("কোম্পানির নাম", "Company Name")}
                value={company.name}
                error={companyErrors.name}
                onChange={(e) => saveCompanyWithToast({ name: e.target.value })}
              />
              <Field
                label={t("ট্যাগলাইন", "Tagline")}
                value={company.tagline}
                error={companyErrors.tagline}
                onChange={(e) => saveCompanyWithToast({ tagline: e.target.value })}
              />
              <Field label={t("ট্রেড লাইসেন্স", "Trade License")} value={company.license} onChange={(e) => saveCompanyWithToast({ license: e.target.value })} />
              <Field label={t("ফোন", "Phone")} value={company.phone} onChange={(e) => saveCompanyWithToast({ phone: e.target.value })} />
              <Field label={t("ইমেইল", "Email")} type="email" value={company.email} onChange={(e) => saveCompanyWithToast({ email: e.target.value })} />
              <Field label={t("ওয়েবসাইট", "Website")} value={company.website} onChange={(e) => saveCompanyWithToast({ website: e.target.value })} />
              <Field label={t("BIN/TIN", "BIN/TIN")} value={company.bin} onChange={(e) => saveCompanyWithToast({ bin: e.target.value })} />
              <div className="md:col-span-2">
                <Label>{t("ঠিকানা", "Address")}</Label>
                <Textarea className="mt-1.5" rows={3} value={company.address} onChange={(e) => saveCompanyWithToast({ address: e.target.value })} />
              </div>
              <div className="md:col-span-2 grid gap-4 md:grid-cols-2">
                <BrandUploader
                  storageKey="company_logo"
                  label={t("কোম্পানির লোগো", "Company Logo")}
                  hint={t("PNG/JPG/SVG · সর্বোচ্চ ৫১২ KB · স্বচ্ছ ব্যাকগ্রাউন্ড বেস্ট", "PNG/JPG/SVG · max 512 KB · transparent works best")}
                  shape="rect"
                  uploadText={t("লোগো আপলোড", "Upload logo")}
                  removeText={t("মুছুন", "Remove")}
                />
                <BrandUploader
                  storageKey="company_favicon"
                  label={t("ফেভিকন (Favicon)", "Favicon")}
                  hint={t("PNG/ICO · ৩২×৩২ বা ৬৪×৬৪ · সর্বোচ্চ ১২৮ KB", "PNG/ICO · 32×32 or 64×64 · max 128 KB")}
                  shape="square"
                  maxKB={128}
                  applyToFavicon
                  uploadText={t("ফেভিকন আপলোড", "Upload favicon")}
                  removeText={t("মুছুন", "Remove")}
                />
              </div>
              <div className="md:col-span-2">
                <LogoCropPanel />
              </div>
              <div>
                <Label>{t("ডিফল্ট ভাষা", "Default Language")}</Label>
                <Select value={lang} onValueChange={(v) => setLang(v as "bn" | "en")}>
                  <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bn">বাংলা</SelectItem>
                    <SelectItem value="en">English</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="md:col-span-2 flex justify-end">
                <Button onClick={() => save(t("কোম্পানি তথ্য", "Company info"))} className="gap-2"><Save className="h-4 w-4" />{t("সংরক্ষণ", "Save")}</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ZONES */}
        <TabsContent value="zones" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{t("নতুন জোন যোগ করুন", "Add New Zone")}</CardTitle>
              <CardDescription>{t("গ্রাহকদের এলাকা/জোন অনুযায়ী ভাগ করুন।", "Group clients by service area / zone.")}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-4">
              <Input placeholder={t("জোন নাম", "Zone name")} value={newZone.name} onChange={(e) => setNewZone({ ...newZone, name: e.target.value })} />
              <Input placeholder={t("কোড (যেমন MRP)", "Code (e.g. MRP)")} value={newZone.code} onChange={(e) => setNewZone({ ...newZone, code: e.target.value.toUpperCase() })} />
              <Input placeholder={t("ম্যানেজার", "Manager")} value={newZone.manager} onChange={(e) => setNewZone({ ...newZone, manager: e.target.value })} />
              <Button onClick={addZone} className="gap-2"><Plus className="h-4 w-4" />{t("যোগ করুন", "Add")}</Button>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>{t("জোন তালিকা", "Zone List")}</CardTitle>
              <CardDescription>{zones.length} {t("টি জোন", "zones")}</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("নাম", "Name")}</TableHead>
                    <TableHead>{t("কোড", "Code")}</TableHead>
                    <TableHead>{t("ম্যানেজার", "Manager")}</TableHead>
                    <TableHead className="text-right">{t("গ্রাহক", "Clients")}</TableHead>
                    <TableHead>{t("সক্রিয়", "Active")}</TableHead>
                    <TableHead className="text-right">{t("অ্যাকশন", "Action")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {zones.map((z) => (
                    <TableRow key={z.id}>
                      <TableCell className="font-medium">{z.name}</TableCell>
                      <TableCell><Badge variant="secondary">{z.code}</Badge></TableCell>
                      <TableCell>{z.manager || "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">{z.clients}</TableCell>
                      <TableCell>
                        <Switch
                          checked={z.active}
                          onCheckedChange={(v) => setZones((zs) => zs.map((x) => x.id === z.id ? { ...x, active: v } : x))}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-8 w-8 rounded-lg border-border/70 text-primary hover:bg-primary/10 hover:text-primary hover:border-primary/40 transition-colors"
                            onClick={() => setEditingZone(z)}
                            aria-label={t("এডিট", "Edit")}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-8 w-8 rounded-lg border-border/70 text-destructive hover:bg-destructive/10 hover:text-destructive hover:border-destructive/40 transition-colors"
                            onClick={() => removeZone(z.id)}
                            aria-label={t("মুছুন", "Delete")}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Edit Zone Dialog */}
          <Dialog open={!!editingZone} onOpenChange={(o) => !o && setEditingZone(null)}>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>{t("জোন এডিট", "Edit Zone")}</DialogTitle>
                <DialogDescription>{t("জোনের তথ্য আপডেট করুন।", "Update zone details.")}</DialogDescription>
              </DialogHeader>
              {editingZone && (
                <div className="grid gap-3 py-2">
                  <div className="grid gap-1.5">
                    <Label>{t("নাম", "Name")}</Label>
                    <Input value={editingZone.name} onChange={(e) => setEditingZone({ ...editingZone, name: e.target.value })} />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>{t("কোড", "Code")}</Label>
                    <Input value={editingZone.code} onChange={(e) => setEditingZone({ ...editingZone, code: e.target.value.toUpperCase() })} />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>{t("ম্যানেজার", "Manager")}</Label>
                    <Input value={editingZone.manager} onChange={(e) => setEditingZone({ ...editingZone, manager: e.target.value })} />
                  </div>
                </div>
              )}
              <DialogFooter>
                <Button variant="outline" onClick={() => setEditingZone(null)}>{t("বাতিল", "Cancel")}</Button>
                <Button onClick={saveEditedZone} className="gap-2"><Save className="h-4 w-4" />{t("সংরক্ষণ", "Save")}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </TabsContent>

        {/* ROLES */}
        <TabsContent value="roles">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>{t("ইউজার রোল ও পারমিশন", "User Roles & Permissions")}</CardTitle>
                <CardDescription>{t("প্রত্যেক রোলের জন্য মডিউল অ্যাকসেস নির্ধারণ করুন।", "Configure module access per role.")}</CardDescription>
              </div>
              <Button onClick={openNewRole} className="gap-2"><Plus className="h-4 w-4" />{t("নতুন রোল", "New Role")}</Button>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2">
              {roles.map((r) => (
                <div key={r.id} className="rounded-xl border border-border bg-card p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-base font-semibold truncate">{r.name}</div>
                      <div className="text-xs text-muted-foreground">{r.users} {t("ইউজার", "users")}</div>
                    </div>
                    <div className="inline-flex items-center gap-1.5 shrink-0">
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8 rounded-lg border-border/70 text-primary hover:bg-primary/10 hover:text-primary hover:border-primary/40 transition-colors"
                        onClick={() => setEditingRole({ ...r, perms: [...r.perms] })}
                        aria-label={t("এডিট", "Edit")}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8 rounded-lg border-border/70 text-destructive hover:bg-destructive/10 hover:text-destructive hover:border-destructive/40 transition-colors"
                        onClick={() => removeRole(r.id)}
                        aria-label={t("মুছুন", "Delete")}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                  <Separator className="my-3" />
                  <div className="flex flex-wrap gap-1.5">
                    {r.perms.length === 0
                      ? <span className="text-xs text-muted-foreground">{t("কোনো পারমিশন নেই", "No permissions")}</span>
                      : r.perms.map((p) => (<Badge key={p} variant="outline" className="text-[10px]">{p}</Badge>))}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* New Role Dialog */}
          <Dialog open={newRoleOpen} onOpenChange={setNewRoleOpen}>
            <DialogContent className="sm:max-w-lg">

              <DialogHeader>
                <DialogTitle>{t("নতুন রোল", "New Role")}</DialogTitle>
                <DialogDescription>{t("রোলের নাম দিন ও পারমিশন বক্স টিক করুন।", "Enter role name and tick the permissions.")}</DialogDescription>
              </DialogHeader>
              <div className="grid gap-3 py-2">
                <div className="grid gap-1.5">
                  <Label>{t("নাম", "Name")}</Label>
                  <Input value={newRole.name} onChange={(e) => setNewRole({ ...newRole, name: e.target.value })} />
                </div>
                <div className="grid gap-1.5">
                  <Label>{t("পারমিশন", "Permissions")}</Label>
                  <div className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto rounded-lg border border-border bg-muted/30 p-3 sm:grid-cols-3">
                    {ALL_PERMS.map((p) => {
                      const id = `np-${p}`;
                      const checked = newRole.perms.includes(p);
                      return (
                        <label key={p} htmlFor={id} className="flex items-center gap-2 rounded-md px-1 py-1 text-sm cursor-pointer hover:bg-accent/40">
                          <Checkbox id={id} checked={checked} onCheckedChange={() => setNewRole({ ...newRole, perms: togglePerm(newRole.perms, p) })} />
                          <span>{p}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setNewRoleOpen(false)}>{t("বাতিল", "Cancel")}</Button>
                <Button onClick={addRole} className="gap-2"><Plus className="h-4 w-4" />{t("যোগ করুন", "Add")}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Edit Role Dialog */}
          <Dialog open={!!editingRole} onOpenChange={(o) => !o && setEditingRole(null)}>
            <DialogContent className="sm:max-w-lg">

              <DialogHeader>
                <DialogTitle>{t("রোল এডিট", "Edit Role")}</DialogTitle>
                <DialogDescription>{t("রোলের তথ্য আপডেট করুন।", "Update role details.")}</DialogDescription>
              </DialogHeader>
              {editingRole && (
                <div className="grid gap-3 py-2">
                  <div className="grid gap-1.5">
                    <Label>{t("নাম", "Name")}</Label>
                    <Input value={editingRole.name} onChange={(e) => setEditingRole({ ...editingRole, name: e.target.value })} />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>{t("পারমিশন", "Permissions")}</Label>
                    <div className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto rounded-lg border border-border bg-muted/30 p-3 sm:grid-cols-3">
                      {ALL_PERMS.map((p) => {
                        const id = `ep-${p}`;
                        const checked = editingRole.perms.includes(p);
                        return (
                          <label key={p} htmlFor={id} className="flex items-center gap-2 rounded-md px-1 py-1 text-sm cursor-pointer hover:bg-accent/40">
                            <Checkbox id={id} checked={checked} onCheckedChange={() => setEditingRole({ ...editingRole, perms: togglePerm(editingRole.perms, p) })} />
                            <span>{p}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
              <DialogFooter>
                <Button variant="outline" onClick={() => setEditingRole(null)}>{t("বাতিল", "Cancel")}</Button>
                <Button onClick={saveEditedRole} className="gap-2"><Save className="h-4 w-4" />{t("সংরক্ষণ", "Save")}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </TabsContent>

        {/* BILLING */}
        <TabsContent value="billing">
          <Card>
            <CardHeader>
              <CardTitle>{t("বিলিং ও ট্যাক্স", "Billing & Tax")}</CardTitle>
              <CardDescription>{t("বিল সাইকেল, ট্যাক্স, লেট ফি ও মুদ্রা সেটআপ।", "Bill cycle, tax, late fee and currency setup.")}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <div>
                <Label>{t("বিল সাইকেল", "Bill Cycle")}</Label>
                <Select defaultValue="monthly">
                  <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">{t("মাসিক", "Monthly")}</SelectItem>
                    <SelectItem value="quarterly">{t("ত্রৈমাসিক", "Quarterly")}</SelectItem>
                    <SelectItem value="halfyear">{t("ষাণ্মাসিক", "Half-yearly")}</SelectItem>
                    <SelectItem value="yearly">{t("বার্ষিক", "Yearly")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>{t("জেনারেশন তারিখ", "Generation Date")}</Label>
                <Input type="number" min={1} max={28} defaultValue={1} className="mt-1.5" />
              </div>
              <Field label={t("ভ্যাট %", "VAT %")} type="number" defaultValue="5" />
              <Field label={t("লেট ফি (৳)", "Late Fee (BDT)")} type="number" defaultValue="50" />
              <Field label={t("গ্রেস পিরিয়ড (দিন)", "Grace Period (days)")} type="number" defaultValue="5" />
              <div>
                <Label>{t("মুদ্রা", "Currency")}</Label>
                <Select defaultValue="bdt">
                  <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bdt">BDT (৳)</SelectItem>
                    <SelectItem value="usd">USD ($)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <ToggleRow label={t("অটো বিল জেনারেট", "Auto generate bills")} defaultChecked />
              <ToggleRow label={t("বকেয়া হলে ইন্টারনেট অটো ডিসকানেক্ট", "Auto disconnect on due")} defaultChecked />
              <ToggleRow label={t("পেমেন্টের পর অটো রিকানেক্ট", "Auto reconnect on payment")} defaultChecked />
              <ToggleRow label={t("বিল রিমাইন্ডার SMS", "Bill reminder SMS")} defaultChecked />
              <div className="md:col-span-2 flex justify-end">
                <Button onClick={() => save(t("বিলিং সেটিংস", "Billing settings"))} className="gap-2"><Save className="h-4 w-4" />{t("সংরক্ষণ", "Save")}</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* GATEWAY */}
        <TabsContent value="gateway">
          <div className="grid gap-4 md:grid-cols-2">
            {[
              { key: "bkash", name: "bKash", color: "from-pink-500 to-rose-500" },
              { key: "nagad", name: "Nagad", color: "from-orange-500 to-amber-500" },
              { key: "rocket", name: "Rocket", color: "from-purple-500 to-violet-500" },
              { key: "sslcommerz", name: "SSLCommerz", color: "from-blue-500 to-cyan-500" },
            ].map((g) => (
              <Card key={g.key}>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br ${g.color} text-white font-bold`}>{g.name[0]}</div>
                    <div>
                      <CardTitle className="text-base">{g.name}</CardTitle>
                      <CardDescription>{t("পেমেন্ট গেটওয়ে", "Payment gateway")}</CardDescription>
                    </div>
                  </div>
                  <Switch defaultChecked={g.key !== "rocket"} />
                </CardHeader>
                <CardContent className="grid gap-3 md:grid-cols-2">
                  <Field label={t("মার্চেন্ট নম্বর", "Merchant No")} placeholder="017XXXXXXXX" />
                  <Field label="API Key" placeholder="••••••••" type="password" />
                  <Field label="API Secret" placeholder="••••••••" type="password" />
                  <div>
                    <Label>{t("মোড", "Mode")}</Label>
                    <Select defaultValue="live">
                      <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="sandbox">Sandbox</SelectItem>
                        <SelectItem value="live">Live</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* NOTIFY */}
        <TabsContent value="notify" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><MessageSquare className="h-5 w-5 text-primary" />{t("SMS গেটওয়ে", "SMS Gateway")}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <div>
                <Label>{t("প্রোভাইডার", "Provider")}</Label>
                <Select defaultValue="bulksms">
                  <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bulksms">BulkSMSBD</SelectItem>
                    <SelectItem value="alpha">AlphaNet SMS</SelectItem>
                    <SelectItem value="mim">MIM SMS</SelectItem>
                    <SelectItem value="ssl">SSL Wireless</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Field label={t("সেন্ডার আইডি", "Sender ID")} defaultValue="MYSOFTBD" />
              <Field label="API Key" type="password" placeholder="••••••••" />
              <Field label="API URL" defaultValue="https://api.bulksmsbd.net/api/smsapi" />
              <ToggleRow label={t("বিল জেনারেট হলে SMS", "SMS on bill generate")} defaultChecked />
              <ToggleRow label={t("পেমেন্ট রিসিভ হলে SMS", "SMS on payment receive")} defaultChecked />
              <ToggleRow label={t("ডিসকানেক্ট হলে SMS", "SMS on disconnect")} defaultChecked />
              <ToggleRow label={t("জন্মদিনে অভিনন্দন SMS", "Birthday wish SMS")} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Mail className="h-5 w-5 text-primary" />{t("ইমেইল (SMTP)", "Email (SMTP)")}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <Field label="SMTP Host" defaultValue="smtp.gmail.com" />
              <Field label="Port" type="number" defaultValue="587" />
              <Field label={t("ইউজারনেম", "Username")} defaultValue="billing@mysoftbd.com" />
              <Field label={t("পাসওয়ার্ড", "Password")} type="password" placeholder="••••••••" />
              <Field label={t("ফ্রম নাম", "From Name")} defaultValue="MYSOFTBD NET" />
              <div className="flex items-end"><Button variant="outline" className="gap-2"><Mail className="h-4 w-4" />{t("টেস্ট ইমেইল", "Send test")}</Button></div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* INVOICE */}
        <TabsContent value="invoice">
          <Card>
            <CardHeader>
              <CardTitle>{t("ইনভয়েস টেমপ্লেট", "Invoice Template")}</CardTitle>
              <CardDescription>{t("প্রিন্ট ও PDF ইনভয়েসের ডিজাইন কাস্টমাইজ করুন।", "Customize printed and PDF invoice design.")}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <Field label={t("ইনভয়েস প্রিফিক্স", "Invoice Prefix")} defaultValue="INV-" />
              <Field label={t("পরবর্তী নম্বর", "Next Number")} type="number" defaultValue="1024" />
              <div>
                <Label>{t("পেপার সাইজ", "Paper Size")}</Label>
                <Select defaultValue="a4">
                  <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="a4">A4</SelectItem>
                    <SelectItem value="a5">A5</SelectItem>
                    <SelectItem value="pos80">POS 80mm</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="flex items-center gap-2"><Palette className="h-4 w-4" />{t("থিম কালার", "Theme Color")}</Label>
                <Input type="color" defaultValue="#6366f1" className="mt-1.5 h-10 w-full" />
              </div>
              <div className="md:col-span-2">
                <Label>{t("ফুটার নোট", "Footer Note")}</Label>
                <Textarea rows={3} className="mt-1.5" defaultValue={t("ধন্যবাদ! সময়মতো বিল পরিশোধের জন্য আপনাকে অনুরোধ করা হলো।", "Thank you! Please pay your bill on time.")} />
              </div>
              <ToggleRow label={t("QR কোড দেখান", "Show QR code")} defaultChecked />
              <ToggleRow label={t("কোম্পানি লোগো দেখান", "Show company logo")} defaultChecked />
            </CardContent>
          </Card>
        </TabsContent>

        {/* SYSTEM */}
        <TabsContent value="system" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Shield className="h-5 w-5 text-primary" />{t("নিরাপত্তা", "Security")}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <ToggleRow label={t("টু-ফ্যাক্টর অথেনটিকেশন (2FA)", "Two-factor authentication")} />
              <ToggleRow label={t("লগইন IP রেস্ট্রিকশন", "Login IP restriction")} />
              <Field label={t("সেশন টাইমআউট (মিনিট)", "Session timeout (min)")} type="number" defaultValue="60" />
              <Field label={t("পাসওয়ার্ড মিনিমাম দৈর্ঘ্য", "Password min length")} type="number" defaultValue="8" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Database className="h-5 w-5 text-primary" />{t("ব্যাকআপ ও ডেটা", "Backup & Data")}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-3">
              <Button variant="outline" className="gap-2"><Download className="h-4 w-4" />{t("ডেটা এক্সপোর্ট", "Export data")}</Button>
              <Button variant="outline" className="gap-2"><Upload className="h-4 w-4" />{t("ডেটা ইম্পোর্ট", "Import data")}</Button>
              <Button variant="outline" className="gap-2"><Server className="h-4 w-4" />{t("ম্যানুয়াল ব্যাকআপ", "Manual backup")}</Button>
              <div className="md:col-span-3"><ToggleRow label={t("অটো ডেইলি ব্যাকআপ", "Auto daily backup")} defaultChecked /></div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Globe className="h-5 w-5 text-primary" />{t("লোকালাইজেশন", "Localization")}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-3">
              <div>
                <Label>{t("টাইমজোন", "Timezone")}</Label>
                <Select defaultValue="dhaka">
                  <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="dhaka">Asia/Dhaka (GMT+6)</SelectItem>
                    <SelectItem value="utc">UTC</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>{t("তারিখ ফরম্যাট", "Date Format")}</Label>
                <Select defaultValue="dmy">
                  <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="dmy">DD/MM/YYYY</SelectItem>
                    <SelectItem value="mdy">MM/DD/YYYY</SelectItem>
                    <SelectItem value="ymd">YYYY-MM-DD</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>{t("সপ্তাহ শুরু", "Week starts on")}</Label>
                <Select defaultValue="sun">
                  <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sat">{t("শনিবার", "Saturday")}</SelectItem>
                    <SelectItem value="sun">{t("রবিবার", "Sunday")}</SelectItem>
                    <SelectItem value="mon">{t("সোমবার", "Monday")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Field({
  label, error, ...props
}: { label: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <Label>{label}</Label>
      <Input {...props} className={`mt-1.5${error ? " border-destructive focus-visible:ring-destructive" : ""}`} />
      {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
    </div>
  );
}

function ToggleRow({ label, defaultChecked }: { label: string; defaultChecked?: boolean }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2.5">
      <Label className="cursor-pointer">{label}</Label>
      <Switch defaultChecked={defaultChecked} />
    </div>
  );
}

function LogoCropPanel() {
  const logo = useBrandAsset("company_logo");
  return <LogoCropControls logo={logo} />;
}
