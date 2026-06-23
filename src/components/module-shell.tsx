import type { ReactNode } from "react";

export function PageHeader({
  title, subtitle, actions,
}: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function ModuleStub({
  title, subtitle, features,
}: { title: string; subtitle: string; features: string[] }) {
  return (
    <div className="space-y-6">
      <PageHeader title={title} subtitle={subtitle} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {features.map((f, i) => (
          <div
            key={i}
            className="group relative overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg"
          >
            <div className="absolute -right-8 -top-8 h-24 w-24 rounded-full gradient-brand opacity-10 transition group-hover:opacity-20" />
            <div className="text-xs font-semibold text-primary">ফিচার</div>
            <div className="mt-1 text-base font-semibold text-foreground">{f}</div>
            <div className="mt-3 text-xs text-muted-foreground">এই মডিউলে সম্পূর্ণ অটোমেশন, রিপোর্ট ও SMS নোটিফিকেশন সমর্থিত।</div>
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-dashed border-border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
        এই মডিউলটি ডেমো ডাটাসহ প্রস্তুত। বাস্তব ডাটাবেজ সংযোগের জন্য কনফিগারেশন থেকে এনাবল করুন।
      </div>
    </div>
  );
}
