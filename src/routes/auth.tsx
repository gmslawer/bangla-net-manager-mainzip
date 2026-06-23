import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { ShieldCheck, ArrowLeft, Loader2, Mail, KeyRound, User } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [{ title: "অ্যাডমিন লগইন — MYSOFTBD NET" }] }),
  component: AuthPage,
});

function AuthPage() {
  const nav = useNavigate();
  const [tab, setTab] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetLoading, setResetLoading] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) nav({ to: "/admin" });
    });
  }, [nav]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("লগইন সফল");
    nav({ to: "/admin" });
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) return toast.error("পাসওয়ার্ড অন্তত ৬ অক্ষর হতে হবে");
    setLoading(true);
    const redirectUrl = `${window.location.origin}/admin`;
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: redirectUrl, data: { full_name: fullName } },
    });
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("অ্যাকাউন্ট তৈরি হয়েছে — ইমেইল কনফার্ম করুন বা লগইন করুন");
    setTab("signin");
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim()) return toast.error("ইমেইল দিন");
    setResetLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(resetEmail.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setResetLoading(false);
    if (error) return toast.error(error.message);
    toast.success("রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে");
    setForgotOpen(false);
  };

  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-background p-4">
      <div className="absolute inset-0 -z-10">
        <div className="absolute -left-32 top-10 h-80 w-80 rounded-full bg-primary/30 blur-3xl" />
        <div className="absolute -right-32 bottom-10 h-96 w-96 rounded-full bg-fuchsia-400/30 blur-3xl" />
      </div>
      <Link to="/" className="absolute left-5 top-5 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> হোমে ফিরে যান
      </Link>
      <div className="w-full max-w-md rounded-3xl border border-border bg-card p-8 shadow-2xl">
        <div className="mb-6 flex items-center gap-2 text-xs font-semibold text-primary">
          <ShieldCheck className="h-4 w-4" /> নিরাপদ অ্যাডমিন লগইন
        </div>
        <h1 className="text-2xl font-extrabold">অ্যাডমিন প্যানেল অ্যাক্সেস</h1>
        <p className="mt-1 text-sm text-muted-foreground">ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করুন।</p>

        <Tabs value={tab} onValueChange={(v) => setTab(v as "signin" | "signup")} className="mt-6">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="signin">লগইন</TabsTrigger>
            <TabsTrigger value="signup">নতুন অ্যাকাউন্ট</TabsTrigger>
          </TabsList>

          <TabsContent value="signin">
            <form onSubmit={handleSignIn} className="mt-4 space-y-4">
              <Field id="si-email" icon={<Mail className="h-4 w-4" />} label="ইমেইল" type="email" value={email} onChange={setEmail} placeholder="admin@example.com" required />
              <Field id="si-pass" icon={<KeyRound className="h-4 w-4" />} label="পাসওয়ার্ড" type="password" value={password} onChange={setPassword} placeholder="••••••••" required />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => { setResetEmail(email); setForgotOpen(true); }}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  পাসওয়ার্ড ভুলে গেছেন?
                </button>
              </div>
              <Button type="submit" size="lg" className="w-full gradient-brand text-white" disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} লগইন করুন
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="signup">
            <form onSubmit={handleSignUp} className="mt-4 space-y-4">
              <Field id="su-name" icon={<User className="h-4 w-4" />} label="পূর্ণ নাম" value={fullName} onChange={setFullName} placeholder="আপনার নাম" required />
              <Field id="su-email" icon={<Mail className="h-4 w-4" />} label="ইমেইল" type="email" value={email} onChange={setEmail} placeholder="admin@example.com" required />
              <Field id="su-pass" icon={<KeyRound className="h-4 w-4" />} label="পাসওয়ার্ড (৬+ অক্ষর)" type="password" value={password} onChange={setPassword} placeholder="••••••••" required />
              <p className="text-xs text-muted-foreground">প্রথম রেজিস্টার্ড ইউজার স্বয়ংক্রিয়ভাবে <b>Admin</b> হবেন।</p>
              <Button type="submit" size="lg" className="w-full gradient-brand text-white" disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} অ্যাকাউন্ট তৈরি করুন
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={forgotOpen} onOpenChange={setForgotOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>পাসওয়ার্ড রিসেট</DialogTitle>
            <DialogDescription>আপনার ইমেইলে একটি রিসেট লিংক পাঠানো হবে। লিংকে ক্লিক করে নতুন পাসওয়ার্ড সেট করুন।</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleForgot} className="space-y-4">
            <Field
              id="forgot-email"
              icon={<Mail className="h-4 w-4" />}
              label="ইমেইল"
              type="email"
              value={resetEmail}
              onChange={setResetEmail}
              placeholder="admin@example.com"
              required
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setForgotOpen(false)}>বাতিল</Button>
              <Button type="submit" className="gradient-brand text-white" disabled={resetLoading}>
                {resetLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} রিসেট লিংক পাঠান
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Field({ id, icon, label, value, onChange, placeholder, type = "text", required }: {
  id: string; icon: React.ReactNode; label: string; value: string; onChange: (v: string) => void; placeholder: string; type?: string; required?: boolean;
}) {
  return (
    <div>
      <Label htmlFor={id} className="mb-1 block text-sm font-medium">{label}</Label>
      <div className="relative">
        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">{icon}</div>
        <Input id={id} type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} required={required} className="h-12 pl-10" />
      </div>
    </div>
  );
}
