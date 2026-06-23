import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/module-shell";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/admin/system")({ component: Page });

function Page() {
  return (
    <div className="space-y-6">
      <PageHeader title="সিস্টেম সেটিংস" subtitle="ISP সিস্টেম, পেমেন্ট, API ও থিম কনফিগারেশন।" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="কোম্পানি তথ্য">
          <Field label="ISP নাম" v="MYSOFTBD NET" />
          <Field label="হটলাইন" v="০১৭১৭-৩৬৬৩৬৬" />
          <Field label="WhatsApp" v="০১৭১৭-৩৬৬৩৬৬" />
          <Field label="ঠিকানা" v="মিরপুর-১০, ঢাকা" />
          <Field label="ওয়েবসাইট" v="www.mysoftbd.com" />
          <Button className="mt-3 gradient-brand text-white">সংরক্ষণ করুন</Button>
        </Card>
        <Card title="API সেটিংস">
          <Field label="MikroTik API IP" v="192.168.88.1" />
          <Field label="MikroTik পোর্ট" v="8728" />
          <Field label="Radius সার্ভার" v="10.10.10.10" />
          <Field label="SMS API URL" v="https://api.example.com/send" />
          <Field label="WhatsApp API Token" v="••••••••••" />
          <Button className="mt-3 gradient-brand text-white">কানেকশন টেস্ট</Button>
        </Card>
        <Card title="নোটিফিকেশন কন্ট্রোল">
          {["নতুন সংযোগ","বিল জেনারেট","বকেয়া রিমাইন্ডার","পেমেন্ট সফল","মেয়াদ শেষ","সংযোগ সাসপেন্ড","ONU অফলাইন","কাস্টম নোটিশ"].map((n, i) => (
            <div key={n} className="flex items-center justify-between border-b border-border py-3 last:border-0">
              <span className="text-sm">{n}</span>
              <Switch defaultChecked={i % 3 !== 0} />
            </div>
          ))}
        </Card>
        <Card title="থিম ও ভাষা">
          <Row k="ডিফল্ট থিম" v="লাইট / ডার্ক টগল" />
          <Row k="প্রাইমারি ভাষা" v="বাংলা (Anek Bangla)" />
          <Row k="সেকেন্ডারি ভাষা" v="ইংরেজি" />
          <Row k="কারেন্সি" v="৳ BDT" />
          <Row k="টাইম জোন" v="Asia/Dhaka (GMT+6)" />
        </Card>
      </div>
    </div>
  );
}
function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="rounded-2xl border border-border bg-card p-5 shadow-sm"><h3 className="mb-4 font-bold">{title}</h3>{children}</div>;
}
function Field({ label, v }: { label: string; v: string }) {
  return (
    <div className="mb-3">
      <label className="mb-1 block text-xs text-muted-foreground">{label}</label>
      <input defaultValue={v} className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" />
    </div>
  );
}
function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex items-center justify-between border-b border-border py-2.5 last:border-0 text-sm"><span className="text-muted-foreground">{k}</span><span className="font-semibold">{v}</span></div>;
}
