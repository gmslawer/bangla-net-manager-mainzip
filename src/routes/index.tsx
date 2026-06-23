import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Wifi, Zap, Shield, Headphones, MapPin, Phone, Mail, Star, MessageCircle, CreditCard,
  Router, Globe2, Gauge, CheckCircle2,
} from "lucide-react";
import { packages, bdt, toBn } from "@/lib/isp-data";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MYSOFTBD NET — বাংলাদেশের প্রিমিয়াম ISP" },
      { name: "description", content: "দ্রুত গতির ফাইবার ইন্টারনেট, ২৪/৭ সাপোর্ট ও আধুনিক বিলিং সিস্টেম — সবকিছু এক প্ল্যাটফর্মে।" },
      { property: "og:title", content: "MYSOFTBD NET — প্রিমিয়াম ISP সেবা" },
      { property: "og:description", content: "বাংলাদেশের সেরা ফাইবার ইন্টারনেট ও ISP অটোমেশন সফটওয়্যার।" },
    ],
  }),
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-background to-accent/30 text-foreground">
      <TopNav />
      <Hero />
      <Stats />
      <Packages />
      <Coverage />
      <About />
      <Reviews />
      <FAQ />
      <Contact />
      <Footer />
      <Floating />
    </div>
  );
}

function TopNav() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
        <Link to="/" className="flex items-center gap-2">
          <div className="grid h-10 w-10 place-items-center rounded-xl gradient-brand text-white font-extrabold shadow-lg">M</div>
          <div className="leading-tight">
            <div className="text-base font-bold">MYSOFTBD NET</div>
            <div className="text-[11px] text-muted-foreground">ফাইবার ইন্টারনেট সেবা</div>
          </div>
        </Link>
        <nav className="hidden items-center gap-6 text-sm font-medium md:flex">
          <a href="#packages" className="hover:text-primary">প্যাকেজ</a>
          <a href="#coverage" className="hover:text-primary">কভারেজ</a>
          <a href="#about" className="hover:text-primary">আমাদের সম্পর্কে</a>
          <a href="#faq" className="hover:text-primary">FAQ</a>
          <a href="#contact" className="hover:text-primary">যোগাযোগ</a>
        </nav>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
            <Link to="/login">গ্রাহক লগইন</Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="hidden sm:inline-flex border-indigo-300 text-indigo-700 hover:bg-indigo-50">
            <Link to="/reseller-login">রেসেলার</Link>
          </Button>
          <Button asChild size="sm" className="gradient-brand text-white shadow-md">
            <Link to="/admin">অ্যাডমিন</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0 -z-10">
        <div className="absolute -top-32 left-1/2 h-[36rem] w-[36rem] -translate-x-1/2 rounded-full bg-primary/25 blur-3xl" />
        <div className="absolute right-0 top-40 h-72 w-72 rounded-full bg-fuchsia-400/30 blur-3xl" />
        <div className="absolute left-0 top-60 h-80 w-80 rounded-full bg-cyan-400/30 blur-3xl" />
      </div>
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-20 lg:grid-cols-2 lg:py-28">
        <div>
          <Badge className="gradient-brand text-white border-0">নতুন · ফাইবার-টু-হোম GPON সংযোগ</Badge>
          <h1 className="mt-4 text-4xl font-extrabold leading-tight sm:text-5xl lg:text-6xl">
            বাংলাদেশের <span className="text-gradient-brand">সবচেয়ে দ্রুত</span> ও নির্ভরযোগ্য ইন্টারনেট সেবা
          </h1>
          <p className="mt-5 max-w-xl text-base text-muted-foreground sm:text-lg">
            আনলিমিটেড ফাইবার ইন্টারনেট, ২৪/৭ লাইভ সাপোর্ট, স্বয়ংক্রিয় বিলিং ও আধুনিক MikroTik + OLT অটোমেশন — সব এক ছাদের নিচে।
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild size="lg" className="gradient-brand text-white shadow-xl">
              <a href="#packages">প্যাকেজ দেখুন</a>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/login">বিল পরিশোধ করুন</Link>
            </Button>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-5 text-sm text-muted-foreground">
            <div className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> ৯৯.৯% আপটাইম</div>
            <div className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> ২৪/৭ সাপোর্ট</div>
            <div className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> ফ্রি ONU</div>
          </div>
        </div>
        <div className="relative">
          <div className="glass rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs text-muted-foreground">এখনই সংযোগ নিন</div>
                <div className="text-lg font-bold">হোম ১০ Mbps প্যাকেজ</div>
              </div>
              <Badge className="bg-emerald-500/15 text-emerald-600 border-0">জনপ্রিয়</Badge>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-3 text-center">
              <Tile icon={<Gauge className="h-5 w-5" />} label="ডাউনলোড" value="১০ Mbps" />
              <Tile icon={<Zap className="h-5 w-5" />} label="আপলোড" value="১০ Mbps" />
              <Tile icon={<Globe2 className="h-5 w-5" />} label="ডাটা" value="আনলিমিটেড" />
            </div>
            <div className="mt-6 rounded-2xl gradient-brand p-5 text-white">
              <div className="text-sm/none opacity-80">মাসিক মাত্র</div>
              <div className="mt-1 text-4xl font-extrabold">৳ ৬০০</div>
              <div className="mt-1 text-xs opacity-80">+ ১৫% ভ্যাট প্রযোজ্য</div>
              <Button asChild className="mt-4 w-full bg-white text-foreground hover:bg-white/90">
                <a href="#contact">সংযোগ নিন</a>
              </Button>
            </div>
          </div>
          <div className="pointer-events-none absolute -bottom-6 -right-6 hidden h-32 w-32 rounded-3xl gradient-mint opacity-50 blur-2xl md:block" />
        </div>
      </div>
    </section>
  );
}

function Tile({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <div className="mx-auto grid h-8 w-8 place-items-center rounded-lg bg-primary/10 text-primary">{icon}</div>
      <div className="mt-2 text-[11px] text-muted-foreground">{label}</div>
      <div className="text-sm font-bold">{value}</div>
    </div>
  );
}

function Stats() {
  const items = [
    { v: "১২,৪০০+", l: "সন্তুষ্ট গ্রাহক", c: "from-fuchsia-500 to-purple-600" },
    { v: "৯৯.৯%", l: "নেটওয়ার্ক আপটাইম", c: "from-emerald-500 to-teal-600" },
    { v: "২৪/৭", l: "লাইভ কাস্টমার সাপোর্ট", c: "from-sky-500 to-indigo-600" },
    { v: "৪৮+", l: "কভারেজ এরিয়া", c: "from-orange-500 to-rose-600" },
  ];
  return (
    <section className="mx-auto max-w-7xl px-4 py-12">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((s) => (
          <div key={s.l} className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${s.c} p-6 text-white shadow-lg`}>
            <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/20 blur-2xl" />
            <div className="text-4xl font-extrabold">{s.v}</div>
            <div className="mt-1 text-sm opacity-90">{s.l}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Packages() {
  return (
    <section id="packages" className="mx-auto max-w-7xl px-4 py-16">
      <SectionTitle eyebrow="প্যাকেজ" title="আপনার জন্য সেরা ইন্টারনেট প্ল্যান" desc="ঘর, পরিবার কিংবা ব্যবসা — সবার জন্য রয়েছে উপযুক্ত প্যাকেজ।" />
      <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {packages.map((p) => (
          <div key={p.id} className={`relative overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-2xl ${p.popular ? "ring-2 ring-primary" : ""}`}>
            {p.popular && <Badge className="absolute right-4 top-4 gradient-brand border-0 text-white">জনপ্রিয়</Badge>}
            <div className={`mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${p.color} text-white shadow`}><Wifi className="h-6 w-6" /></div>
            <div className="text-lg font-bold">{p.name}</div>
            <div className="mt-1 text-xs text-muted-foreground">আনলিমিটেড ডাটা · ফাইবার সংযোগ</div>
            <div className="mt-4 text-3xl font-extrabold">{bdt(p.price)}<span className="text-sm font-medium text-muted-foreground">/মাস</span></div>
            <ul className="mt-4 space-y-2 text-sm">
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> ডাউনলোড {toBn(p.down)} Mbps</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> আপলোড {toBn(p.up)} Mbps</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> ফ্রি ইনস্টলেশন</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> ২৪/৭ সাপোর্ট</li>
            </ul>
            <Button className="mt-5 w-full gradient-brand text-white">অর্ডার করুন</Button>
          </div>
        ))}
      </div>
    </section>
  );
}

function Coverage() {
  const areas = ["মিরপুর", "ধানমন্ডি", "উত্তরা", "মোহাম্মদপুর", "বনানী", "গুলশান", "যাত্রাবাড়ী", "বাড্ডা", "মগবাজার", "পল্টন", "ফার্মগেট", "মালিবাগ"];
  return (
    <section id="coverage" className="bg-accent/40 py-16">
      <div className="mx-auto max-w-7xl px-4">
        <SectionTitle eyebrow="কভারেজ এরিয়া" title="ঢাকা শহরের ৪৮+ এলাকা জুড়ে আমাদের নেটওয়ার্ক" desc="আপনার এলাকা না থাকলে যোগাযোগ করুন, দ্রুত পৌঁছে যাবো।" />
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {areas.map((a) => (
            <div key={a} className="glass flex items-center gap-2 rounded-xl px-3 py-3 text-sm">
              <MapPin className="h-4 w-4 text-primary" /> {a}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function About() {
  const items = [
    { icon: <Zap />, t: "অতি দ্রুত গতি", d: "GPON ফাইবার প্রযুক্তি ব্যবহার করে স্থিতিশীল ও সর্বোচ্চ গতির ইন্টারনেট।" },
    { icon: <Shield />, t: "নিরাপদ সংযোগ", d: "নিজস্ব ডাটা সেন্টার ও এন্টারপ্রাইজ গ্রেড নিরাপত্তা।" },
    { icon: <Headphones />, t: "২৪/৭ সাপোর্ট", d: "অভিজ্ঞ টেকনিশিয়ান দল সর্বক্ষণ সেবায় প্রস্তুত।" },
    { icon: <Router />, t: "MikroTik অটোমেশন", d: "স্মার্ট বিলিং, অটো-সাসপেন্ড ও সম্পূর্ণ নেটওয়ার্ক অটোমেশন।" },
  ];
  return (
    <section id="about" className="mx-auto max-w-7xl px-4 py-16">
      <SectionTitle eyebrow="আমাদের সম্পর্কে" title="কেন MYSOFTBD NET আপনার সেরা পছন্দ" />
      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((x) => (
          <div key={x.t} className="rounded-2xl border border-border bg-card p-6 shadow-sm">
            <div className="grid h-12 w-12 place-items-center rounded-xl gradient-brand text-white shadow">{x.icon}</div>
            <div className="mt-4 text-lg font-bold">{x.t}</div>
            <div className="mt-1 text-sm text-muted-foreground">{x.d}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Reviews() {
  const reviews = [
    { n: "রাকিবুল ইসলাম", a: "মিরপুর", r: 5, t: "৬ মাস ধরে ব্যবহার করছি, একদিনও সমস্যা হয়নি। দ্রুত সাপোর্ট পাই।" },
    { n: "নাফিসা তাবাসসুম", a: "ধানমন্ডি", r: 5, t: "WFH এর জন্য অসাধারণ স্পিড। জুম মিটিংয়ে কোন বাফারিং নেই।" },
    { n: "শাহরিয়ার কবির", a: "উত্তরা", r: 4, t: "ইনস্টলেশন খুব দ্রুত হয়েছে। বিলিং সিস্টেমও অনেক সহজ।" },
  ];
  return (
    <section className="bg-accent/40 py-16">
      <div className="mx-auto max-w-7xl px-4">
        <SectionTitle eyebrow="গ্রাহক রিভিউ" title="আমাদের গ্রাহকরা যা বলছেন" />
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {reviews.map((r) => (
            <div key={r.n} className="glass rounded-2xl p-6">
              <div className="flex items-center gap-1 text-amber-500">
                {Array.from({ length: r.r }).map((_, i) => <Star key={i} className="h-4 w-4 fill-current" />)}
              </div>
              <p className="mt-3 text-sm">{r.t}</p>
              <div className="mt-4 flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-full gradient-brand text-white font-bold">{r.n[0]}</div>
                <div>
                  <div className="text-sm font-semibold">{r.n}</div>
                  <div className="text-xs text-muted-foreground">{r.a}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function FAQ() {
  const faqs = [
    { q: "নতুন সংযোগ পেতে কত সময় লাগে?", a: "সাধারণত ২৪–৪৮ ঘণ্টার মধ্যে আমরা সংযোগ সম্পন্ন করি।" },
    { q: "ইনস্টলেশন চার্জ কত?", a: "প্যাকেজভেদে ১৫০০ – ৩০০০ টাকা। অফার চলাকালীন ফ্রি ইনস্টলেশন পাওয়া যায়।" },
    { q: "বিল কীভাবে পরিশোধ করব?", a: "bKash, Nagad, Rocket অথবা কাস্টমার পোর্টাল থেকে অনলাইনে পরিশোধ করা যায়।" },
    { q: "ONU কি কিনতে হবে?", a: "প্রতিটি প্যাকেজের সাথে ফ্রি ONU প্রদান করা হয় (ফেরতযোগ্য জামানতের ভিত্তিতে)।" },
    { q: "সাপোর্ট কখন পাওয়া যায়?", a: "২৪/৭ হটলাইন, WhatsApp ও কাস্টমার পোর্টালের মাধ্যমে সাপোর্ট পাওয়া যায়।" },
  ];
  return (
    <section id="faq" className="mx-auto max-w-4xl px-4 py-16">
      <SectionTitle eyebrow="FAQ" title="প্রায়শই জিজ্ঞাসিত প্রশ্ন" />
      <Accordion type="single" collapsible className="mt-8 rounded-2xl border border-border bg-card p-2">
        {faqs.map((f, i) => (
          <AccordionItem key={i} value={`i-${i}`}>
            <AccordionTrigger className="px-3 text-left">{f.q}</AccordionTrigger>
            <AccordionContent className="px-3 text-muted-foreground">{f.a}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}

function Contact() {
  return (
    <section id="contact" className="mx-auto max-w-7xl px-4 py-16">
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-3xl gradient-brand p-8 text-white shadow-xl">
          <h3 className="text-2xl font-extrabold">যোগাযোগ করুন</h3>
          <p className="mt-2 max-w-md opacity-90">আমাদের সাথে যেকোন প্রশ্ন বা নতুন সংযোগের জন্য যোগাযোগ করুন।</p>
          <div className="mt-6 space-y-3 text-sm">
            <div className="flex items-center gap-3"><Phone className="h-5 w-5" /> হটলাইন: ০১৭১৭-৩৬৬৩৬৬</div>
            <div className="flex items-center gap-3"><Mail className="h-5 w-5" /> support@mysoftbd.com</div>
            <div className="flex items-center gap-3"><MapPin className="h-5 w-5" /> মিরপুর-১০, ঢাকা-১২১৬, বাংলাদেশ</div>
          </div>
        </div>
        <form className="rounded-3xl border border-border bg-card p-8 shadow-sm">
          <div className="grid gap-4">
            <Field label="আপনার নাম" placeholder="পূর্ণ নাম লিখুন" />
            <Field label="মোবাইল নম্বর" placeholder="০১XXXXXXXXX" />
            <Field label="এলাকা" placeholder="যেমন: মিরপুর" />
            <div>
              <label className="mb-1 block text-sm font-medium">মন্তব্য</label>
              <textarea className="min-h-28 w-full rounded-xl border border-input bg-background p-3 text-sm outline-none focus:ring-2 focus:ring-ring" placeholder="আপনার বার্তা..." />
            </div>
            <Button type="button" size="lg" className="gradient-brand text-white">পাঠিয়ে দিন</Button>
          </div>
        </form>
      </div>
    </section>
  );
}

function Field({ label, placeholder }: { label: string; placeholder: string }) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium">{label}</label>
      <input className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" placeholder={placeholder} />
    </div>
  );
}

function SectionTitle({ eyebrow, title, desc }: { eyebrow: string; title: string; desc?: string }) {
  return (
    <div className="text-center">
      <div className="inline-block rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">{eyebrow}</div>
      <h2 className="mt-3 text-3xl font-extrabold sm:text-4xl">{title}</h2>
      {desc && <p className="mx-auto mt-3 max-w-2xl text-muted-foreground">{desc}</p>}
    </div>
  );
}

function Footer() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-10 sm:grid-cols-2 md:grid-cols-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="grid h-10 w-10 place-items-center rounded-xl gradient-brand text-white font-extrabold">M</div>
            <div className="font-bold">MYSOFTBD NET</div>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">বাংলাদেশের প্রিমিয়াম ফাইবার ইন্টারনেট ও ISP অটোমেশন সফটওয়্যার।</p>
        </div>
        <div>
          <div className="text-sm font-semibold">দ্রুত লিংক</div>
          <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
            <li><a href="#packages">প্যাকেজ</a></li>
            <li><a href="#coverage">কভারেজ</a></li>
            <li><a href="#faq">FAQ</a></li>
            <li><Link to="/login">গ্রাহক লগইন</Link></li>
          </ul>
        </div>
        <div>
          <div className="text-sm font-semibold">যোগাযোগ</div>
          <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
            <li>হটলাইন: ০১৭১৭-৩৬৬৩৬৬</li>
            <li>support@mysoftbd.com</li>
            <li>মিরপুর-১০, ঢাকা</li>
          </ul>
        </div>
        <div>
          <div className="text-sm font-semibold">ডেভেলপার</div>
          <p className="mt-3 text-xs text-muted-foreground">Made by <a className="text-primary" href="https://www.mysoftbd.com" target="_blank" rel="noreferrer">MYsoftBD</a></p>
          <p className="mt-1 text-xs text-muted-foreground">হটলাইন: ০১৭১৭-৩৬৬৩৬৬</p>
        </div>
      </div>
      <div className="border-t border-border py-4 text-center text-xs text-muted-foreground">© ২০২৬ MYSOFTBD NET · সর্বস্বত্ব সংরক্ষিত</div>
    </footer>
  );
}

function Floating() {
  return (
    <>
      <a
        href="https://wa.me/8801717366366"
        target="_blank" rel="noreferrer"
        className="fixed bottom-5 right-5 z-50 grid h-14 w-14 place-items-center rounded-full bg-emerald-500 text-white shadow-2xl ring-4 ring-emerald-500/20 transition hover:scale-105"
        aria-label="WhatsApp"
      >
        <MessageCircle className="h-7 w-7" />
      </a>
      <Link
        to="/login"
        className="fixed bottom-5 left-5 z-50 inline-flex items-center gap-2 rounded-full gradient-brand px-5 py-3 text-sm font-semibold text-white shadow-2xl ring-4 ring-primary/20 transition hover:scale-105"
      >
        <CreditCard className="h-4 w-4" /> বিল পরিশোধ
      </Link>
    </>
  );
}
