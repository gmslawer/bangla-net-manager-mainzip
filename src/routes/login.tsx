import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { Phone, KeyRound, ArrowLeft, ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "গ্রাহক লগইন — MYSOFTBD NET" }] }),
  component: LoginPage,
});

function LoginPage() {
  const nav = useNavigate();
  const [mobile, setMobile] = useState("");
  const [cid, setCid] = useState("");
  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-background p-4">
      <div className="absolute inset-0 -z-10">
        <div className="absolute -left-32 top-10 h-80 w-80 rounded-full bg-primary/30 blur-3xl" />
        <div className="absolute -right-32 bottom-10 h-96 w-96 rounded-full bg-fuchsia-400/30 blur-3xl" />
      </div>
      <Link to="/" className="absolute left-5 top-5 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> হোমে ফিরে যান
      </Link>
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-border bg-card shadow-2xl md:grid-cols-2">
        <div className="hidden gradient-brand p-10 text-white md:block">
          <div className="grid h-12 w-12 place-items-center rounded-xl bg-white/20 backdrop-blur">M</div>
          <h2 className="mt-6 text-3xl font-extrabold leading-tight">স্বাগতম! আপনার গ্রাহক পোর্টালে লগইন করুন</h2>
          <p className="mt-3 text-sm opacity-90">আপনার বিল, ব্যবহার ও সাপোর্ট টিকেট এক জায়গায় ম্যানেজ করুন।</p>
          <div className="mt-10 space-y-4 text-sm">
            <Feature t="তাৎক্ষণিক বিল পরিশোধ" d="bKash, Nagad, Rocket সাপোর্টেড" />
            <Feature t="রিয়েল-টাইম ব্যবহার" d="ডাউনলোড / আপলোড লাইভ মনিটরিং" />
            <Feature t="২৪/৭ সাপোর্ট টিকেট" d="যেকোন সময় সমস্যা জানান" />
          </div>
        </div>
        <div className="p-8 sm:p-10">
          <div className="mb-6 flex items-center gap-2 text-xs font-semibold text-primary">
            <ShieldCheck className="h-4 w-4" /> নিরাপদ লগইন
          </div>
          <h1 className="text-2xl font-extrabold">গ্রাহক লগইন</h1>
          <p className="mt-1 text-sm text-muted-foreground">মোবাইল নম্বর ও কাস্টমার আইডি দিয়ে লগইন করুন।</p>
          <form
            className="mt-6 space-y-4"
            onSubmit={(e) => { e.preventDefault(); nav({ to: "/portal" }); }}
          >
            <Field icon={<Phone className="h-4 w-4" />} label="মোবাইল নম্বর" value={mobile} onChange={setMobile} placeholder="০১XXXXXXXXX" />
            <Field icon={<KeyRound className="h-4 w-4" />} label="কাস্টমার আইডি" value={cid} onChange={setCid} placeholder="MS-1001" />
            <Button type="submit" size="lg" className="w-full gradient-brand text-white">লগইন করুন</Button>
          </form>
          <div className="mt-6 text-center text-xs text-muted-foreground">
            অ্যাডমিন প্যানেল? <Link to="/admin" className="font-semibold text-primary">এখানে যান</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function Feature({ t, d }: { t: string; d: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 grid h-8 w-8 place-items-center rounded-lg bg-white/20">✓</div>
      <div>
        <div className="font-semibold">{t}</div>
        <div className="text-xs opacity-80">{d}</div>
      </div>
    </div>
  );
}

function Field({ icon, label, value, onChange, placeholder }: {
  icon: React.ReactNode; label: string; value: string; onChange: (v: string) => void; placeholder: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium">{label}</label>
      <div className="relative">
        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">{icon}</div>
        <input
          value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
          className="h-12 w-full rounded-xl border border-input bg-background pl-10 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring"
        />
      </div>
    </div>
  );
}
