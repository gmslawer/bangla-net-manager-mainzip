import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { Mail, KeyRound, ArrowLeft, ShieldCheck, Loader2, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { resellerLogin, useResellerSession, DEFAULT_PASS } from "@/lib/use-reseller-auth";

export const Route = createFileRoute("/reseller-login")({
  head: () => ({ meta: [{ title: "রেসেলার লগইন — MYSOFTBD NET" }] }),
  component: ResellerLoginPage,
});

function ResellerLoginPage() {
  const nav = useNavigate();
  const session = useResellerSession();
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (session) nav({ to: "/reseller" });
  }, [session, nav]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !pass) { toast.error("ইমেইল/ইউজারনেম ও পাসওয়ার্ড দিন"); return; }
    setLoading(true);
    setTimeout(() => {
      const result = resellerLogin(email.trim(), pass);
      setLoading(false);
      if (result === "ok") { toast.success("লগইন সফল! স্বাগতম।"); nav({ to: "/reseller" }); }
      else if (result === "not_found") toast.error("রেসেলার অ্যাকাউন্ট পাওয়া যায়নি");
      else if (result === "wrong_pass") toast.error("পাসওয়ার্ড সঠিক নয়");
      else if (result === "inactive") toast.error("এই অ্যাকাউন্টটি নিষ্ক্রিয়। অ্যাডমিনের সাথে যোগাযোগ করুন।");
    }, 400);
  };

  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-background p-4">
      <div className="absolute inset-0 -z-10">
        <div className="absolute -left-32 top-10 h-80 w-80 rounded-full bg-indigo-400/25 blur-3xl" />
        <div className="absolute -right-32 bottom-10 h-96 w-96 rounded-full bg-fuchsia-400/25 blur-3xl" />
      </div>

      <Link to="/" className="absolute left-5 top-5 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> হোমে ফিরে যান
      </Link>

      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-border bg-card shadow-2xl md:grid-cols-2">
        {/* Left panel */}
        <div className="hidden bg-gradient-to-br from-indigo-600 to-violet-700 p-10 text-white md:flex md:flex-col">
          <div className="grid h-12 w-12 place-items-center rounded-xl bg-white/20 backdrop-blur text-xl font-extrabold">R</div>
          <h2 className="mt-6 text-3xl font-extrabold leading-tight">রেসেলার পোর্টালে স্বাগতম</h2>
          <p className="mt-3 text-sm opacity-90">আপনার MAC বাইন্ডিং, কমিশন ও রিচার্জ এক জায়গায় ম্যানেজ করুন।</p>
          <div className="mt-10 space-y-5 text-sm">
            <Feature icon="📡" title="MAC বাইন্ডিং" desc="আপনার অধীনে সব MAC দেখুন ও ম্যানেজ করুন" />
            <Feature icon="💰" title="কমিশন ট্র্যাকিং" desc="মাসিক কমিশন ও রিচার্জ ইতিহাস" />
            <Feature icon="📊" title="রিপোর্ট" desc="ব্যান্ডউইথ ব্যবহার ও আয়ের রিপোর্ট" />
            <Feature icon="🔔" title="নোটিফিকেশন" desc="মেয়াদ শেষ ও বকেয়ার স্বয়ংক্রিয় সতর্কতা" />
          </div>
          <div className="mt-auto pt-8 rounded-xl bg-white/10 p-4 text-xs opacity-90">
            <p className="font-semibold mb-1">ডেমো ক্রেডেনশিয়াল:</p>
            <p>ইমেইল: <span className="font-mono">hasan@reseller.com</span></p>
            <p>পাসওয়ার্ড: <span className="font-mono">{DEFAULT_PASS}</span></p>
          </div>
        </div>

        {/* Right panel */}
        <div className="p-8 sm:p-10">
          <div className="mb-5 flex items-center gap-2 text-xs font-semibold text-indigo-600">
            <ShieldCheck className="h-4 w-4" /> নিরাপদ রেসেলার লগইন
          </div>
          <h1 className="text-2xl font-extrabold">রেসেলার প্যানেল</h1>
          <p className="mt-1 text-sm text-muted-foreground">আপনার ইমেইল/ইউজারনেম ও পাসওয়ার্ড দিয়ে লগইন করুন।</p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <Label htmlFor="r-email" className="mb-1 block text-sm font-medium">ইমেইল / ইউজারনেম</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="r-email" value={email} onChange={(e) => setEmail(e.target.value)}
                  placeholder="hasan@reseller.com অথবা hasan" className="h-12 pl-10" required />
              </div>
            </div>

            <div>
              <Label htmlFor="r-pass" className="mb-1 block text-sm font-medium">পাসওয়ার্ড</Label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="r-pass" type={showPass ? "text" : "password"} value={pass} onChange={(e) => setPass(e.target.value)}
                  placeholder="••••••••" className="h-12 pl-10 pr-10" required />
                <button type="button" onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" size="lg" className="w-full bg-gradient-to-r from-indigo-600 to-violet-600 text-white hover:from-indigo-700 hover:to-violet-700" disabled={loading}>
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              লগইন করুন
            </Button>
          </form>

          {/* Demo hint on mobile */}
          <div className="mt-5 rounded-xl border border-dashed border-indigo-200 bg-indigo-50/50 p-4 text-xs text-indigo-700 md:hidden">
            <p className="font-semibold">ডেমো:</p>
            <p>ইমেইল: hasan@reseller.com · পাসওয়ার্ড: {DEFAULT_PASS}</p>
          </div>

          <div className="mt-6 text-center text-xs text-muted-foreground space-y-1">
            <p>অ্যাডমিন প্যানেল? <Link to="/auth" className="font-semibold text-primary hover:underline">এখানে যান</Link></p>
            <p>গ্রাহক পোর্টাল? <Link to="/login" className="font-semibold text-primary hover:underline">এখানে যান</Link></p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Feature({ icon, title, desc }: { icon: string; title: string; desc: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="grid h-9 w-9 flex-shrink-0 place-items-center rounded-xl bg-white/20 text-lg">{icon}</div>
      <div>
        <div className="font-semibold">{title}</div>
        <div className="text-xs opacity-80">{desc}</div>
      </div>
    </div>
  );
}
