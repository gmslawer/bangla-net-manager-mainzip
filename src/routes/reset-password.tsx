import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShieldCheck, ArrowLeft, Loader2, KeyRound, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [{ title: "পাসওয়ার্ড রিসেট — MYSOFTBD NET" }] }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const nav = useNavigate();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    // Supabase auto-handles recovery token from URL hash → emits PASSWORD_RECOVERY
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setReady(true);
    });
    // Also check current session — token may already be applied
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setReady(true);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) return toast.error("পাসওয়ার্ড অন্তত ৬ অক্ষর হতে হবে");
    if (password !== confirm) return toast.error("পাসওয়ার্ড দুটো মিলছে না");
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) return toast.error(error.message);
    setDone(true);
    toast.success("পাসওয়ার্ড আপডেট হয়েছে");
    setTimeout(() => nav({ to: "/auth" }), 1500);
  };

  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-background p-4">
      <div className="absolute inset-0 -z-10">
        <div className="absolute -left-32 top-10 h-80 w-80 rounded-full bg-primary/30 blur-3xl" />
        <div className="absolute -right-32 bottom-10 h-96 w-96 rounded-full bg-fuchsia-400/30 blur-3xl" />
      </div>
      <Link to="/auth" className="absolute left-5 top-5 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> লগইনে ফিরে যান
      </Link>
      <div className="w-full max-w-md rounded-3xl border border-border bg-card p-8 shadow-2xl">
        <div className="mb-6 flex items-center gap-2 text-xs font-semibold text-primary">
          <ShieldCheck className="h-4 w-4" /> পাসওয়ার্ড রিসেট
        </div>
        <h1 className="text-2xl font-extrabold">নতুন পাসওয়ার্ড সেট করুন</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {ready ? "নতুন পাসওয়ার্ড দিন ও কনফার্ম করুন।" : "রিসেট লিংক যাচাই করা হচ্ছে…"}
        </p>

        {done ? (
          <div className="mt-6 flex flex-col items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center">
            <CheckCircle2 className="h-10 w-10 text-emerald-600" />
            <div className="font-semibold">পাসওয়ার্ড আপডেট হয়েছে</div>
            <div className="text-xs text-muted-foreground">লগইন পেজে ফিরিয়ে নেওয়া হচ্ছে…</div>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <Field id="np" label="নতুন পাসওয়ার্ড" value={password} onChange={setPassword} />
            <Field id="cp" label="পাসওয়ার্ড কনফার্ম" value={confirm} onChange={setConfirm} />
            <Button type="submit" size="lg" className="w-full gradient-brand text-white" disabled={loading || !ready}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} পাসওয়ার্ড আপডেট করুন
            </Button>
            {!ready && (
              <p className="text-center text-xs text-muted-foreground">
                লিংকটি অবৈধ বা মেয়াদ শেষ হয়ে গেলে আবার রিসেট লিংক চেয়ে নিন।
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  );
}

function Field({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <Label htmlFor={id} className="mb-1 block text-sm font-medium">{label}</Label>
      <div className="relative">
        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
          <KeyRound className="h-4 w-4" />
        </div>
        <Input id={id} type="password" value={value} onChange={(e) => onChange(e.target.value)} placeholder="••••••••" required className="h-12 pl-10" />
      </div>
    </div>
  );
}
