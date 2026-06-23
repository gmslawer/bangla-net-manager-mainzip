import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/module-shell";
import { packages as seedPackages, bdt, toBn, type Pkg } from "@/lib/isp-data";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Plus, Wifi, Pencil, Trash2, Power } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/packages")({ component: Page });

const STORAGE_KEY = "app.packages.v1";
const COLORS = [
  "from-sky-400 to-blue-600",
  "from-fuchsia-500 to-purple-600",
  "from-emerald-400 to-teal-600",
  "from-orange-400 to-rose-600",
  "from-indigo-500 to-violet-700",
  "from-amber-400 to-orange-600",
  "from-pink-500 to-rose-600",
  "from-cyan-400 to-sky-600",
];

type PkgX = Pkg & { enabled?: boolean };

function loadPackages(): PkgX[] {
  if (typeof window === "undefined") return seedPackages.map((p) => ({ ...p, enabled: true }));
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as PkgX[];
  } catch {}
  return seedPackages.map((p) => ({ ...p, enabled: true }));
}

function Page() {
  const [items, setItems] = useState<PkgX[]>(() => loadPackages());
  const [editing, setEditing] = useState<PkgX | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [deleting, setDeleting] = useState<PkgX | null>(null);

  // localStorage এ সংরক্ষণ — প্রথম রেন্ডার বাদে সফল/ব্যর্থ বার্তা (৩s)
  const firstSaveRef = useRef(true);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const t0 = performance.now();
    try {
      const payload = JSON.stringify(items);
      localStorage.setItem(STORAGE_KEY, payload);
      const ms = Math.round(performance.now() - t0);
      const sizeKb = (new Blob([payload]).size / 1024).toFixed(2);
      if (firstSaveRef.current) {
        firstSaveRef.current = false;
        return; // mount-এ চুপ থাকবো, শুধু আসল পরিবর্তনে দেখাবো
      }
      toast.success("ব্রাউজার স্টোরেজে সংরক্ষিত", {
        description: `অপারেশন: setItem("${STORAGE_KEY}") • আইটেম: ${items.length} • সাইজ: ${sizeKb} KB • সময়: ${ms} ms`,
        duration: 3000,
      });
    } catch (err) {
      const e = err as { name?: string; message?: string };
      const reason = e?.name === "QuotaExceededError"
        ? "ব্রাউজার স্টোরেজ পূর্ণ (Quota Exceeded)"
        : e?.name === "SecurityError"
        ? "প্রাইভেট মোড/পারমিশনে localStorage ব্লকড"
        : e?.message || "অজানা ত্রুটি";
      console.error("[pkg] localStorage সংরক্ষণ ব্যর্থ", err);
      toast.error("সংরক্ষণ ব্যর্থ", {
        description: `অপারেশন: setItem("${STORAGE_KEY}") • কারণ: ${reason}`,
        duration: 3000,
      });
    }
  }, [items]);



  const nextId = useMemo(() => {
    const nums = items.map((p) => Number((p.id.match(/\d+/) || ["100"])[0]));
    return `P-${Math.max(100, ...nums) + 1}`;
  }, [items]);

  const openNew = () => {
    setIsNew(true);
    setEditing({
      id: nextId, name: "", down: 10, up: 10, price: 500, setup: 1000,
      color: COLORS[items.length % COLORS.length], popular: false, enabled: true,
    });
  };

  const openEdit = (p: PkgX) => { setIsNew(false); setEditing({ ...p }); };

  const save = () => {
    if (!editing) return;
    const name = editing.name.trim();
    if (!name) return toast.error("নাম আবশ্যক");
    if (editing.price <= 0) return toast.error("মূল্য ০ এর বেশি হতে হবে");
    if (editing.down <= 0 || editing.up <= 0) return toast.error("স্পিড ০ এর বেশি হতে হবে");
    setItems((prev) => {
      if (isNew) {
        if (prev.some((x) => x.id === editing.id)) return prev.map((x) => x.id === editing.id ? editing : x);
        return [...prev, editing];
      }
      return prev.map((x) => x.id === editing.id ? editing : x);
    });
    toast.success(isNew ? "প্যাকেজ যোগ হয়েছে" : "প্যাকেজ আপডেট হয়েছে");
    setEditing(null);
  };

  const toggleEnabled = (p: PkgX) => {
    setItems((prev) => prev.map((x) => x.id === p.id ? { ...x, enabled: !x.enabled } : x));
    toast.success(`${p.name} — ${p.enabled ? "ডিসেবল" : "এনাবল"} করা হয়েছে`);
  };

  const confirmDelete = () => {
    if (!deleting) return;
    setItems((prev) => prev.filter((x) => x.id !== deleting.id));
    toast.success(`${deleting.name} মুছে ফেলা হয়েছে`);
    setDeleting(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader title="প্যাকেজ ব্যবস্থাপনা" subtitle="ইন্টারনেট প্যাকেজ তৈরি, এডিট ও মূল্য নির্ধারণ করুন।"
        actions={<Button className="gradient-brand text-white" onClick={openNew}><Plus className="mr-1 h-4 w-4" /> নতুন প্যাকেজ</Button>} />

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {items.map((p) => (
          <div key={p.id} className={`relative overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-sm transition ${p.enabled === false ? "opacity-60" : ""}`}>
            {p.popular && <Badge className="absolute right-3 top-3 gradient-brand border-0 text-white">জনপ্রিয়</Badge>}
            <div className={`mb-3 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${p.color} text-white shadow`}><Wifi className="h-6 w-6" /></div>
            <div className="flex items-center gap-2">
              <div className="text-base font-bold">{p.name}</div>
              {p.enabled === false && <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-600">ডিসেবল</span>}
            </div>
            <div className="text-xs text-muted-foreground">আইডি: {p.id}</div>
            <div className="mt-3 text-2xl font-extrabold">{bdt(p.price)}<span className="text-xs font-medium text-muted-foreground">/মাস</span></div>
            <div className="mt-1 text-xs text-muted-foreground">সেটআপ: {bdt(p.setup)}</div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-center text-xs">
              <div className="rounded-lg bg-accent/40 p-2"><div className="text-muted-foreground">ডাউনলোড</div><div className="font-bold">{toBn(p.down)} Mbps</div></div>
              <div className="rounded-lg bg-accent/40 p-2"><div className="text-muted-foreground">আপলোড</div><div className="font-bold">{toBn(p.up)} Mbps</div></div>
            </div>
            <div className="mt-4 flex gap-2">
              <Button type="button" size="sm" variant="outline" className="flex-1 touch-manipulation active:scale-95" onClick={() => { console.debug("[pkg] edit", p.id); openEdit(p); }}>
                <Pencil className="pointer-events-none mr-1 h-3.5 w-3.5" /> এডিট
              </Button>
              <Button
                type="button"
                size="sm"
                className={`flex-1 touch-manipulation text-white active:scale-95 ${p.enabled === false ? "bg-emerald-600 hover:bg-emerald-700" : "bg-amber-600 hover:bg-amber-700"}`}
                onClick={() => { console.debug("[pkg] toggle", p.id); toggleEnabled(p); }}
              >
                <Power className="pointer-events-none mr-1 h-3.5 w-3.5" /> {p.enabled === false ? "এনাবল" : "ডিসেবল"}
              </Button>
              <Button type="button" size="sm" variant="outline" className="touch-manipulation px-2 text-rose-600 hover:bg-rose-500/10 active:scale-95" onClick={() => { console.debug("[pkg] delete", p.id); setDeleting(p); }} title="মুছুন" aria-label="মুছুন">
                <Trash2 className="pointer-events-none h-3.5 w-3.5" />
              </Button>
            </div>

          </div>
        ))}
      </div>

      {/* Edit / New Dialog */}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {isNew ? <Plus className="h-5 w-5 text-primary" /> : <Pencil className="h-5 w-5 text-primary" />}
              {isNew ? "নতুন প্যাকেজ" : "প্যাকেজ এডিট"}
            </DialogTitle>
            <DialogDescription>নাম, স্পিড, মূল্য ও সেটআপ ফি সেট করুন</DialogDescription>
          </DialogHeader>
          {editing && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label className="text-xs">প্যাকেজ নাম</Label>
                <Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="যেমন: হোম ১০" />
              </div>
              <div>
                <Label className="text-xs">আইডি</Label>
                <Input value={editing.id} onChange={(e) => setEditing({ ...editing, id: e.target.value })} disabled={!isNew} />
              </div>
              <div>
                <Label className="text-xs">মূল্য (৳/মাস)</Label>
                <Input type="number" min={0} value={editing.price} onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) || 0 })} />
              </div>
              <div>
                <Label className="text-xs">ডাউনলোড (Mbps)</Label>
                <Input type="number" min={0} value={editing.down} onChange={(e) => setEditing({ ...editing, down: Number(e.target.value) || 0 })} />
              </div>
              <div>
                <Label className="text-xs">আপলোড (Mbps)</Label>
                <Input type="number" min={0} value={editing.up} onChange={(e) => setEditing({ ...editing, up: Number(e.target.value) || 0 })} />
              </div>
              <div>
                <Label className="text-xs">সেটআপ ফি (৳)</Label>
                <Input type="number" min={0} value={editing.setup} onChange={(e) => setEditing({ ...editing, setup: Number(e.target.value) || 0 })} />
              </div>
              <div className="sm:col-span-2">
                <Label className="text-xs">কালার থিম</Label>
                <div className="mt-1 flex flex-wrap gap-2">
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setEditing({ ...editing, color: c })}
                      className={`h-8 w-8 rounded-lg bg-gradient-to-br ${c} ring-offset-2 ring-offset-background transition ${editing.color === c ? "ring-2 ring-primary" : ""}`}
                      title={c}
                    />
                  ))}
                </div>
              </div>
              <label className="flex items-center gap-2 sm:col-span-2">
                <Checkbox checked={!!editing.popular} onCheckedChange={(c) => setEditing({ ...editing, popular: !!c })} />
                <span className="text-sm">"জনপ্রিয়" ব্যাজ দেখান</span>
              </label>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>বাতিল</Button>
            <Button className="gradient-brand text-white" onClick={save}>সংরক্ষণ</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>প্যাকেজ মুছে ফেলবেন?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting?.name} ({deleting?.id}) মুছে ফেলা হবে। এই কাজ ফেরানো যাবে না।
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>বাতিল</AlertDialogCancel>
            <AlertDialogAction className="bg-rose-600 hover:bg-rose-700" onClick={confirmDelete}>মুছুন</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
