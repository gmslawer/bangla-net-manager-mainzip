import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { KeyRound, Eye, EyeOff, User, Phone, Mail, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useResellerSession, setResellerPassword, getResellerPassword, DEFAULT_PASS } from "@/lib/use-reseller-auth";
import { toast } from "sonner";

export const Route = createFileRoute("/reseller/settings")({
  component: ResellerSettingsPage,
});

function ResellerSettingsPage() {
  const session = useResellerSession();
  const [oldPass, setOldPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  if (!session) return null;

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    const current = getResellerPassword(session.id);
    if (oldPass !== current) { toast.error("বর্তমান পাসওয়ার্ড সঠিক নয়"); return; }
    if (newPass.length < 6) { toast.error("নতুন পাসওয়ার্ড অন্তত ৬ অক্ষর হতে হবে"); return; }
    if (newPass !== confirmPass) { toast.error("নতুন পাসওয়ার্ড দুটো মিলছে না"); return; }
    setResellerPassword(session.id, newPass);
    toast.success("পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে");
    setOldPass(""); setNewPass(""); setConfirmPass("");
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">সেটিংস</h1>
        <p className="text-sm text-muted-foreground">আপনার অ্যাকাউন্ট তথ্য ও পাসওয়ার্ড পরিবর্তন করুন</p>
      </div>

      {/* Profile info (read-only) */}
      <Card>
        <CardHeader><CardTitle className="text-sm flex items-center gap-2"><User className="h-4 w-4" />প্রোফাইল তথ্য</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <InfoRow icon={<User className="h-4 w-4" />} label="পূর্ণ নাম" value={session.name} />
            <InfoRow icon={<Mail className="h-4 w-4" />} label="ইমেইল" value={session.email} />
            <InfoRow icon={<User className="h-4 w-4" />} label="ইউজারনেম" value={`@${session.username}`} />
            <InfoRow icon={<Phone className="h-4 w-4" />} label="ফোন" value={session.phone} />
          </div>
          <p className="text-xs text-muted-foreground">প্রোফাইল তথ্য পরিবর্তনের জন্য অ্যাডমিনের সাথে যোগাযোগ করুন।</p>
        </CardContent>
      </Card>

      {/* Change password */}
      <Card>
        <CardHeader><CardTitle className="text-sm flex items-center gap-2"><Shield className="h-4 w-4" />পাসওয়ার্ড পরিবর্তন</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <Label className="mb-1 block text-sm font-medium">বর্তমান পাসওয়ার্ড</Label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input type={showOld ? "text" : "password"} value={oldPass} onChange={(e) => setOldPass(e.target.value)}
                  placeholder="••••••••" className="h-11 pl-10 pr-10" required />
                <button type="button" onClick={() => setShowOld((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                  {showOld ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <Label className="mb-1 block text-sm font-medium">নতুন পাসওয়ার্ড (৬+ অক্ষর)</Label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input type={showNew ? "text" : "password"} value={newPass} onChange={(e) => setNewPass(e.target.value)}
                  placeholder="••••••••" className="h-11 pl-10 pr-10" required />
                <button type="button" onClick={() => setShowNew((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                  {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <Label className="mb-1 block text-sm font-medium">পাসওয়ার্ড নিশ্চিত করুন</Label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input type={showConfirm ? "text" : "password"} value={confirmPass} onChange={(e) => setConfirmPass(e.target.value)}
                  placeholder="••••••••" className="h-11 pl-10 pr-10" required />
                <button type="button" onClick={() => setShowConfirm((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                  {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-dashed border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-700">
              ডিফল্ট পাসওয়ার্ড: <strong>{DEFAULT_PASS}</strong> — প্রথম লগইনের পরে পরিবর্তন করুন।
            </div>

            <Button type="submit" className="w-full bg-gradient-to-r from-indigo-600 to-violet-600 text-white">
              পাসওয়ার্ড আপডেট করুন
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-muted/40 px-4 py-3">
      <div className="text-muted-foreground">{icon}</div>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium">{value}</p>
      </div>
    </div>
  );
}
