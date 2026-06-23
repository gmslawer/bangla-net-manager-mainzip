import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/module-shell";
import { packages, zones, bdt } from "@/lib/isp-data";
import { useClients, addClient, updateClient, deleteClient, type Customer } from "@/lib/use-clients";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Plus, Search, Filter, Download, Edit, Trash2, Eye, Save, AlertTriangle,
  User as UserIcon, MapPin, Wifi, Briefcase, ImageIcon, ChevronRight,
  CalendarClock, Mail, Package as PackageIcon, FileDown, ArrowLeft, Power, Printer,
  Wallet, Timer, Calendar as CalendarIcon, FileText, BarChart3, Bookmark, Sparkles, ShieldCheck, Users,
} from "lucide-react";
import { useMemo, useState, useRef, useEffect } from "react";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { pushDebug } from "@/lib/debug-log";
import { useCompany } from "@/lib/use-company";
import { useDropdownLists } from "@/lib/use-dropdown-lists";
import { useClientMeta, setClientMeta } from "@/lib/use-client-meta";
import { CollectionDueBarChart, CollectorPerformanceChart } from "@/components/charts";
import { ClientLiveMonitor } from "@/components/client-live-monitor";



export const Route = createFileRoute("/admin/clients")({ component: Page });

const statusMap = {
  active: { t: "সক্রিয়", c: "bg-emerald-500/15 text-emerald-600" },
  pending: { t: "পেন্ডিং", c: "bg-amber-500/15 text-amber-600" },
  suspended: { t: "সাসপেন্ড", c: "bg-rose-500/15 text-rose-600" },
  expired: { t: "মেয়াদ শেষ", c: "bg-zinc-500/15 text-zinc-600" },
} as const;

type FormState = Omit<Customer, "id">;
const emptyForm = (): FormState => ({
  name: "", mobile: "", zone: zones[0], pkg: packages[0].name, bill: packages[0].price,
  status: "active", expiry: "", ip: "", pppoe: "", onuSerial: "",
  gender: "", isVip: false, sendSmsToEmployee: false, sendGreetingsSms: false,
});

function Page() {
  const customers = useClients();
  const dd = useDropdownLists();
  const meta = useClientMeta();
  const { districts, upazilas, servers, protocols, connectionTypes, devices, vendors, clientTypes, profiles: profilesList, employees } = dd;
  const [q, setQ] = useState("");
  const [zone, setZone] = useState("all");
  const [pkgFilter, setPkgFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [collectorFilter, setCollectorFilter] = useState("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [tab, setTab] = useState("personal");
  const [viewing, setViewing] = useState<Customer | null>(null);
  const [deleting, setDeleting] = useState<Customer | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const profileFileRef = useRef<HTMLInputElement>(null);

  // Payment / Extend / Print Preview state
  const [paying, setPaying] = useState<Customer | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payOpt, setPayOpt] = useState("");
  const [payCollector, setPayCollector] = useState("");
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payNextBilling, setPayNextBilling] = useState("");

  const [extending, setExtending] = useState<Customer | null>(null);
  const [extendDays, setExtendDays] = useState("3");

  const [printOpen, setPrintOpen] = useState(false);
  const [printPerPage, setPrintPerPage] = useState(4);
  const [printFrom, setPrintFrom] = useState(1);
  const [printTo, setPrintTo] = useState(1);
  const printPreviewRef = useRef<HTMLDivElement>(null);

  // Auto collection filter + Collection report + Saved ranges
  const [autoCollection, setAutoCollection] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [txOpen, setTxOpen] = useState(false);
  const [perfOpen, setPerfOpen] = useState(false);
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [savedRanges, setSavedRanges] = useState<{ name: string; from: number; to: number; perPage: number }[]>([]);

  // Load persisted ranges + auto-collection
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem("app.print-ranges.v1");
      if (raw) setSavedRanges(JSON.parse(raw));
      setAutoCollection(localStorage.getItem("app.auto-collection.v1") === "1");
    } catch {}
  }, []);


  const PAY_OPTS = ["বিকাশ", "নগদ", "রকেট", "ক্যাশ", "ব্যাংক"];
  const FALLBACK_COLLECTORS = ["রফিক মিয়া", "সাজ্জাদ হোসেন", "জামাল উদ্দিন", "করিম শেখ", "সোহেল রানা"];
  const COLLECTORS = employees && employees.length > 0 ? employees : FALLBACK_COLLECTORS;
  const hashStr = (s: string) => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
  const addDays = (iso: string, days: number) => { const d = new Date(iso); d.setDate(d.getDate() + days); return d.toISOString().slice(0, 10); };
  const billInfo = (c: Customer) => {
    const h = hashStr(c.id);
    const pct = [100, 75, 50, 100, 0, 60][h % 6];
    const defaultPaid = Math.round((c.bill * pct) / 100);
    const m = meta[c.id] ?? {};
    const paid = m.lastPaid ?? defaultPaid;
    const due = Math.max(c.bill - paid, 0);
    return {
      paid,
      due,
      payOpt: m.lastPayOpt ?? PAY_OPTS[h % PAY_OPTS.length],
      collector: m.lastCollector ?? COLLECTORS[h % COLLECTORS.length],
      nextBilling: m.nextBilling ?? m.tempExtendUntil ?? c.expiry,
      tempExtendUntil: m.tempExtendUntil,
      paymentStatus: m.paymentStatus ?? (due === 0 ? "paid" : paid > 0 ? "partial" : "due") as "paid" | "due" | "partial",
    };
  };


  const list = useMemo(() => customers.filter((c) =>
    (zone === "all" || c.zone === zone) &&
    (pkgFilter === "all" || c.pkg === pkgFilter) &&
    (statusFilter === "all" || c.status === statusFilter) &&
    (collectorFilter === "all" || billInfo(c).collector === collectorFilter) &&
    (q === "" || c.name.includes(q) || c.id.toLowerCase().includes(q.toLowerCase()) || c.mobile.includes(q))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [q, zone, pkgFilter, statusFilter, collectorFilter, customers, meta]);

  // Pagination
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(100);
  const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
  useEffect(() => { if (page > totalPages) setPage(1); }, [totalPages, page]);
  useEffect(() => { setPage(1); }, [q, zone, pkgFilter, statusFilter, collectorFilter, pageSize]);
  const pageStart = (page - 1) * pageSize;
  const pageEnd = Math.min(list.length, pageStart + pageSize);
  const paged = useMemo(() => list.slice(pageStart, pageEnd), [list, pageStart, pageEnd]);


  const counts = useMemo(() => ({
    total: customers.length,
    active: customers.filter((c) => c.status === "active").length,
    pending: customers.filter((c) => c.status === "pending").length,
    suspended: customers.filter((c) => c.status === "suspended").length,
  }), [customers]);

  const finance = useMemo(() => {
    let billed = 0, paid = 0, due = 0, pendingBill = 0, paidCount = 0, dueCount = 0;
    for (const c of list) {
      const b = billInfo(c);
      billed += b.paid + b.due;
      paid += b.paid;
      due += b.due;
      if (b.due > 0) { pendingBill += b.due; dueCount++; } else paidCount++;
    }
    const rate = billed > 0 ? Math.round((paid / billed) * 100) : 0;
    return { billed, paid, due, pendingBill, paidCount, dueCount, rate };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, meta]);

  const financeChart = useMemo(() => {
    // bucket clients by zone for paid vs due bars
    const map = new Map<string, { zone: string; paid: number; due: number }>();
    for (const c of list) {
      const b = billInfo(c);
      const row = map.get(c.zone) ?? { zone: c.zone, paid: 0, due: 0 };
      row.paid += b.paid; row.due += b.due;
      map.set(c.zone, row);
    }
    return Array.from(map.values());
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, meta]);

  const openCreate = () => { setEditing(null); setForm(emptyForm()); setTab("personal"); setFormOpen(true); };
  const openEdit = (c: Customer) => {
    setEditing(c);
    const { id: _id, ...rest } = c;
    setForm({ ...emptyForm(), ...rest });
    setTab("personal");
    setFormOpen(true);
  };
  const setF = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));

  const onPackageChange = (pkgName: string) => {
    const p = packages.find((x) => x.name === pkgName);
    setForm((f) => ({ ...f, pkg: pkgName, bill: p?.price ?? f.bill }));
  };

  const onProfilePic = (file: File | null) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return toast.error("ছবি ২MB এর বেশি");
    const reader = new FileReader();
    reader.onload = () => setF("profilePic", reader.result as string);
    reader.readAsDataURL(file);
  };

  const save = () => {
    if (!form.name.trim()) { setTab("personal"); return toast.error("গ্রাহকের নাম আবশ্যক"); }
    if (!form.mobile.trim()) { setTab("contact"); return toast.error("মোবাইল নম্বর আবশ্যক"); }
    try {
      if (editing) { updateClient(editing.id, form); toast.success(`"${form.name}" আপডেট হয়েছে`); }
      else { const created = addClient(form); toast.success(`"${created.name}" যোগ হয়েছে (${created.id})`); }
      setFormOpen(false);
    } catch { toast.error("সংরক্ষণ ব্যর্থ"); }
  };

  const doDelete = () => {
    if (!deleting) return;
    try { deleteClient(deleting.id); toast.success(`"${deleting.name}" ডিলেট হয়েছে`); setDeleting(null); }
    catch { toast.error("ডিলেট ব্যর্থ"); }
  };

  const exportCsv = () => {
    const header = ["ID", "Name", "Mobile", "Zone", "Package", "Bill", "Status", "Expiry", "IP", "PPPoE", "ONU"].join(",");
    const rows = list.map((c) => [c.id, c.name, c.mobile, c.zone, c.pkg, c.bill, c.status, c.expiry, c.ip, c.pppoe, c.onuSerial]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","));
    const blob = new Blob(["\ufeff" + [header, ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `clients-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    URL.revokeObjectURL(url);
    toast.success(`${list.length}টি গ্রাহক এক্সপোর্ট হয়েছে`);
  };

  const allSelected = list.length > 0 && list.every((c) => selected.has(c.id));
  const someSelected = selected.size > 0 && !allSelected;
  const toggleOne = (id: string) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const toggleAll = () => setSelected(() => allSelected ? new Set() : new Set(list.map((c) => c.id)));

  const printBills = (rows: Customer[]) => {
    if (rows.length === 0) return toast.error("কোনো গ্রাহক নির্বাচিত নেই");
    const esc = (s: string) => String(s).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[m]!);
    const items = rows.map((c) => {
      const b = billInfo(c);
      return `<div class="bill">
        <div class="hd"><b>${esc(c.id)}</b> · ${esc(c.name)} <span class="mob">${esc(c.mobile)}</span></div>
        <div class="sub">জোন: ${esc(c.zone)} · প্যাকেজ: ${esc(c.pkg)} · মেয়াদ: ${esc(c.expiry)}</div>
        <table><tbody>
          <tr><td>মোট বিল</td><td>${bdt(c.bill)}</td></tr>
          <tr><td>পরিশোধিত</td><td>${bdt(b.paid)}</td></tr>
          <tr><td>বকেয়া</td><td class="due">${bdt(b.due)}</td></tr>
          <tr><td>পেমেন্ট অপশন</td><td>${esc(b.payOpt)}</td></tr>
          <tr><td>কালেকশন</td><td>${esc(b.collector)}</td></tr>
          <tr><td>পরবর্তী বিলিং</td><td>${esc(b.nextBilling || "—")}</td></tr>
          ${b.tempExtendUntil ? `<tr><td>টেম্পোরারি বর্ধিত</td><td>${esc(b.tempExtendUntil)}</td></tr>` : ""}
        </tbody></table>
      </div>`;
    }).join("");
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>বিল প্রিন্ট</title>
      <style>body{font-family:system-ui,-apple-system,sans-serif;padding:20px;color:#111}
      h2{margin:0 0 16px}
      .bill{border:1px solid #ddd;border-radius:10px;padding:14px;margin-bottom:14px;page-break-inside:avoid}
      .hd{font-size:15px;margin-bottom:4px}.mob{float:right;color:#555;font-weight:500}
      .sub{color:#555;font-size:12px;margin-bottom:8px}
      table{width:100%;border-collapse:collapse}
      td{border-bottom:1px dashed #eee;padding:6px 8px;font-size:13px}
      td:last-child{text-align:right;font-weight:600}
      td.due{color:#dc2626}
      @media print{@page{margin:14mm}}
      </style></head><body>
      <h2>গ্রাহক বিল (${rows.length})</h2>${items}
      <script>window.onload=()=>setTimeout(()=>window.print(),300);</script>
      </body></html>`;
    const w = window.open("", "_blank", "width=900,height=1200");
    if (!w) return toast.error("পপ-আপ ব্লক করা আছে");
    w.document.open(); w.document.write(html); w.document.close();
  };
  const selectedList = useMemo(() => list.filter((c) => selected.has(c.id)), [list, selected]);
  const openPrintPreview = () => {
    if (selectedList.length === 0) return toast.error("কোনো গ্রাহক নির্বাচিত নেই");
    setPrintFrom(1);
    setPrintTo(selectedList.length);
    setPrintOpen(true);
  };
  const printRange = () => {
    const from = Math.max(1, Math.min(printFrom, selectedList.length));
    const to = Math.max(from, Math.min(printTo, selectedList.length));
    printBills(selectedList.slice(from - 1, to));
  };

  const exportPreviewPdf = async () => {
    const node = printPreviewRef.current;
    if (!node) return toast.error("প্রিভিউ পাওয়া যায়নি");
    toast.message("PDF তৈরি হচ্ছে...");
    try {
      const canvas = await html2canvas(node, { scale: 2, backgroundColor: "#ffffff", useCORS: true });
      const img = canvas.toDataURL("image/jpeg", 0.92);
      const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
      const pw = pdf.internal.pageSize.getWidth();
      const ph = pdf.internal.pageSize.getHeight();
      const imgH = (canvas.height * pw) / canvas.width;
      let pos = 0;
      let remaining = imgH;
      while (remaining > 0) {
        pdf.addImage(img, "JPEG", 0, pos === 0 ? 0 : -pos, pw, imgH);
        remaining -= ph;
        if (remaining > 0) { pdf.addPage(); pos += ph; }
      }
      pdf.save(`bills-${new Date().toISOString().slice(0, 10)}.pdf`);
      toast.success("PDF এক্সপোর্ট হয়েছে");
    } catch (e) {
      console.error(e);
      toast.error("PDF এক্সপোর্ট ব্যর্থ");
    }
  };

  const saveRange = () => {
    const name = window.prompt("রেঞ্জ নাম দিন", `রেঞ্জ ${savedRanges.length + 1}`);
    if (!name) return;
    const next = [...savedRanges, { name, from: printFrom, to: printTo, perPage: printPerPage }];
    setSavedRanges(next);
    try { localStorage.setItem("app.print-ranges.v1", JSON.stringify(next)); } catch {}
    toast.success(`"${name}" সেভ হয়েছে`);
  };
  const applyRange = (r: { from: number; to: number; perPage: number }) => {
    setPrintFrom(r.from); setPrintTo(r.to); setPrintPerPage(r.perPage);
  };
  const removeRange = (i: number) => {
    const next = savedRanges.filter((_, idx) => idx !== i);
    setSavedRanges(next);
    try { localStorage.setItem("app.print-ranges.v1", JSON.stringify(next)); } catch {}
  };

  const toggleAutoCollection = () => {
    const next = !autoCollection;
    setAutoCollection(next);
    try { localStorage.setItem("app.auto-collection.v1", next ? "1" : "0"); } catch {}
    if (next) {
      // Auto-pick the collector with the most due bills
      const dueBy: Record<string, number> = {};
      customers.forEach((c) => {
        const b = billInfo(c);
        if (b.due > 0) dueBy[b.collector] = (dueBy[b.collector] || 0) + 1;
      });
      const top = Object.entries(dueBy).sort((a, b) => b[1] - a[1])[0];
      if (top) { setCollectorFilter(top[0]); toast.success(`অটো ফিল্টার: ${top[0]} (${top[1]} বকেয়া)`); }
    } else {
      setCollectorFilter("all");
      toast.message("অটো কালেকশন ফিল্টার বন্ধ");
    }
  };

  // শুধু বৈধ কর্মী (employees ড্রপডাউন বা FALLBACK)
  const validCollectors = useMemo(() => new Set(COLLECTORS), [COLLECTORS]);

  const collectionReport = useMemo(() => {
    const map: Record<string, { collector: string; count: number; total: number; paid: number; due: number }> = {};
    customers.forEach((c) => {
      const b = billInfo(c);
      const k = b.collector;
      if (!validCollectors.has(k)) return;
      const r = map[k] || { collector: k, count: 0, total: 0, paid: 0, due: 0 };
      r.count += 1; r.total += c.bill; r.paid += b.paid; r.due += b.due;
      map[k] = r;
    });
    return Object.values(map).sort((a, b) => b.total - a.total);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customers, meta, validCollectors]);

  // তারিখ-ভিত্তিক ট্রান্সাকশন (lastPaidDate থাকা গ্রাহক)
  const transactions = useMemo(() => {
    const list: { id: string; name: string; mobile: string; zone: string; pkg: string; amount: number; date: string; collector: string; payOpt: string }[] = [];
    customers.forEach((c) => {
      const m = meta[c.id];
      if (!m?.lastPaid || !m?.lastPaidDate) return;
      if (dateFrom && m.lastPaidDate < dateFrom) return;
      if (dateTo && m.lastPaidDate > dateTo) return;
      const b = billInfo(c);
      if (!validCollectors.has(b.collector)) return;
      list.push({
        id: c.id, name: c.name, mobile: c.mobile, zone: c.zone, pkg: c.pkg,
        amount: m.lastPaid, date: m.lastPaidDate,
        collector: b.collector, payOpt: b.payOpt,
      });
    });
    return list.sort((a, b) => b.date.localeCompare(a.date));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customers, meta, dateFrom, dateTo, validCollectors]);

  // তারিখ ফিল্টার সক্রিয় হলে কালেকশন রিপোর্ট তার উপর হবে
  const collectorStats = useMemo(() => {
    if (!dateFrom && !dateTo) return collectionReport;
    const map: Record<string, { collector: string; count: number; total: number; paid: number; due: number }> = {};
    transactions.forEach((t) => {
      const r = map[t.collector] || { collector: t.collector, count: 0, total: 0, paid: 0, due: 0 };
      r.count += 1; r.paid += t.amount; r.total += t.amount;
      map[t.collector] = r;
    });
    return Object.values(map).sort((a, b) => b.paid - a.paid);
  }, [collectionReport, transactions, dateFrom, dateTo]);

  // একজন কর্মীর অধীনের গ্রাহক লিস্ট (Dialog এর জন্য)
  const [collectorClientsName, setCollectorClientsName] = useState<string | null>(null);
  const collectorClients = useMemo(() => {
    if (!collectorClientsName) return [] as { c: Customer; paid: number; due: number; status: string; lastDate?: string }[];
    return customers
      .filter((c) => billInfo(c).collector === collectorClientsName)
      .map((c) => {
        const b = billInfo(c);
        return { c, paid: b.paid, due: b.due, status: b.paymentStatus, lastDate: meta[c.id]?.lastPaidDate };
      })
      .sort((a, b) => b.due - a.due);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collectorClientsName, customers, meta]);




  const openPayment = (c: Customer) => {
    const b = billInfo(c);
    setPaying(c);
    setPayAmount(String(b.due > 0 ? b.due : c.bill));
    setPayOpt(b.payOpt);
    setPayCollector(b.collector);
    setPayDate(new Date().toISOString().slice(0, 10));
    setPayNextBilling(addDays(new Date().toISOString().slice(0, 10), 30));
  };
  const validatePayment = (): string | null => {
    if (!paying) return "গ্রাহক নেই";
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) return "পরিমাণ ০ এর বেশি হতে হবে";
    if (amt > paying.bill * 2) return `পরিমাণ অস্বাভাবিক বেশি (সর্বোচ্চ ৳${paying.bill * 2})`;
    if (!payOpt) return "পেমেন্ট অপশন নির্বাচন করুন";
    if (!payCollector) return "কালেকশন (কর্মী) নির্বাচন করুন";
    if (!payDate) return "পেমেন্ট তারিখ আবশ্যক";
    if (!payNextBilling) return "পরবর্তী বিলিং তারিখ আবশ্যক";
    if (new Date(payNextBilling) <= new Date(payDate)) return "পরবর্তী বিলিং তারিখ পেমেন্ট তারিখের পরে হতে হবে";
    return null;
  };
  const paymentError = paying ? validatePayment() : null;
  const savePayment = () => {
    if (!paying) return;
    const err = validatePayment();
    if (err) return toast.error(err);
    const amt = Number(payAmount);
    const status: "paid" | "partial" = amt >= paying.bill ? "paid" : "partial";
    setClientMeta(paying.id, {
      lastPaid: amt,
      lastPaidDate: payDate,
      lastPayOpt: payOpt,
      lastCollector: payCollector,
      nextBilling: payNextBilling,
      paymentStatus: status,
    });
    toast.success(`${paying.name} — ${bdt(amt)} পেমেন্ট রেকর্ড হয়েছে`);
    setPaying(null);
  };

  const openExtend = (c: Customer) => {
    setExtending(c);
    setExtendDays("3");
  };
  const saveExtend = () => {
    if (!extending) return;
    const days = Number(extendDays) || 0;
    if (days <= 0) return toast.error("দিনের সংখ্যা আবশ্যক");
    const until = addDays(new Date().toISOString().slice(0, 10), days);
    setClientMeta(extending.id, { tempExtendUntil: until });
    toast.success(`${extending.name} — ${days} দিনের জন্য টেম্পোরারি বর্ধিত (${until})`);
    setExtending(null);
  };


  const deleteSelected = () => {
    const ids = [...selected];
    if (ids.length === 0) return;
    if (!window.confirm(`${ids.length}টি গ্রাহক ডিলেট করবেন?`)) return;
    try { ids.forEach((id) => deleteClient(id)); setSelected(new Set()); toast.success(`${ids.length}টি গ্রাহক ডিলেট হয়েছে`); }
    catch { toast.error("ডিলেট ব্যর্থ"); }
  };


  return (
    <div className="space-y-6">
      <PageHeader title="গ্রাহক ব্যবস্থাপনা" subtitle="সব গ্রাহকের সম্পূর্ণ তথ্য এক জায়গায়।"
        actions={<>
          <Button variant="outline" onClick={() => setReportOpen(true)}><BarChart3 className="mr-1 h-4 w-4" /> কালেকশন রিপোর্ট</Button>
          <Button variant={autoCollection ? "default" : "outline"} onClick={toggleAutoCollection} title="অটো কালেকশন ফিল্টার">
            <Sparkles className="mr-1 h-4 w-4" /> অটো ফিল্টার {autoCollection ? "চালু" : ""}
          </Button>
          <Button variant="outline" onClick={exportCsv}><Download className="mr-1 h-4 w-4" /> এক্সপোর্ট</Button>
          <Button className="gradient-brand text-white" onClick={openCreate}><Plus className="mr-1 h-4 w-4" /> নতুন গ্রাহক</Button>
        </>}
      />

      {/* Collection / Due / Pending Summary + Graph */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm lg:col-span-1">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <div className="text-sm font-bold">কালেকশন সামারি</div>
              <div className="text-[11px] text-muted-foreground">ফিল্টার অনুযায়ী হিসাব</div>
            </div>
            <div className="rounded-lg bg-emerald-500/15 px-2 py-1 text-xs font-bold text-emerald-600">{finance.rate.toLocaleString("bn-BD")}%</div>
          </div>
          <div className="space-y-2">
            <SumRow label="মোট বিল" value={bdt(finance.billed)} tone="violet" />
            <SumRow label="আদায়কৃত (কালেকশন)" value={bdt(finance.paid)} tone="emerald" sub={`${finance.paidCount.toLocaleString("bn-BD")} জন পরিশোধিত`} />
            <SumRow label="বকেয়া (ডিউ)" value={bdt(finance.due)} tone="rose" sub={`${finance.dueCount.toLocaleString("bn-BD")} জন বাকি`} />
            <SumRow label="পেন্ডিং গ্রাহক" value={counts.pending.toLocaleString("bn-BD")} tone="amber" sub="অপেক্ষমাণ অ্যাক্টিভেশন" />
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-accent">
            <div className="h-full bg-gradient-to-r from-emerald-500 to-teal-500" style={{ width: `${finance.rate}%` }} />
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm lg:col-span-2">
          <div className="mb-2 flex items-center justify-between">
            <div>
              <div className="text-sm font-bold">জোন-ভিত্তিক কালেকশন বনাম বকেয়া</div>
              <div className="text-[11px] text-muted-foreground">সবুজ = আদায়, লাল = বকেয়া</div>
            </div>
            <div className="flex gap-3 text-[11px]">
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" /> কালেকশন</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-500" /> বকেয়া</span>
            </div>
          </div>
          <CollectionDueBarChart data={financeChart} />

        </div>
      </div>

      {/* কর্মী অনুযায়ী কালেকশন সামারি */}
      <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-sm font-bold">কর্মী অনুযায়ী কালেকশন সামারি</div>
            <div className="text-[11px] text-muted-foreground">
              {dateFrom || dateTo
                ? `${dateFrom || "শুরু"} → ${dateTo || "আজ"} এর কালেকশন (${transactions.length} ট্রান্সাকশন)`
                : "প্রত্যেক কর্মী কত টাকা আদায় করেছেন"}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-border bg-background px-2 py-1">
              <CalendarClock className="h-3.5 w-3.5 text-muted-foreground" />
              <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="bg-transparent text-xs outline-none" aria-label="শুরু তারিখ" />
              <span className="text-xs text-muted-foreground">→</span>
              <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="bg-transparent text-xs outline-none" aria-label="শেষ তারিখ" />
              {(dateFrom || dateTo) && (
                <button onClick={() => { setDateFrom(""); setDateTo(""); }} className="text-xs text-rose-600 hover:underline" title="ফিল্টার রিসেট">×</button>
              )}
            </div>
            <Button size="sm" variant="outline" onClick={() => setTxOpen(true)}>
              <FileDown className="mr-1 h-4 w-4" /> ট্রান্সাকশন
            </Button>
            <Button size="sm" variant="outline" onClick={() => setPerfOpen(true)}>
              <BarChart3 className="mr-1 h-4 w-4" /> পারফরম্যান্স চার্ট
            </Button>
            <Button size="sm" variant="outline" onClick={() => setReportOpen(true)}>
              বিস্তারিত
            </Button>
            <Button size="sm" className="gradient-brand text-white" onClick={() => {
              if (collectorStats.length === 0) return toast.error("তথ্য নেই");
              const esc = (s: string) => String(s).replace(/[&<>]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[m]!));
              const tot = collectorStats.reduce((a, r) => ({ count: a.count + r.count, total: a.total + r.total, paid: a.paid + r.paid, due: a.due + r.due }), { count: 0, total: 0, paid: 0, due: 0 });
              const rows = collectorStats.map((r, i) => {
                const pct = r.total > 0 ? Math.round((r.paid / r.total) * 100) : 0;
                return `<tr><td>${i + 1}</td><td>${esc(r.collector)}</td><td class="r">${r.count}</td><td class="r">${r.total.toLocaleString("bn-BD")}</td><td class="r p">${r.paid.toLocaleString("bn-BD")}</td><td class="r d">${r.due.toLocaleString("bn-BD")}</td><td class="r">${pct}%</td></tr>`;
              }).join("");
              const dateLabel = (dateFrom || dateTo) ? `${dateFrom || "—"} হতে ${dateTo || "আজ"}` : "সকল সময়";
              const html = `<!doctype html><html><head><meta charset="utf-8"><title>কর্মী রিপোর্ট</title>
                <style>body{font-family:'Noto Sans Bengali',system-ui,sans-serif;padding:18px;color:#0f172a}
                h2{margin:0 0 4px}.sub{color:#64748b;font-size:12px;margin-bottom:12px}
                table{width:100%;border-collapse:collapse;font-size:13px}
                th,td{border:1px solid #e2e8f0;padding:6px 8px;text-align:left}
                th{background:#f1f5f9}.r{text-align:right}.p{color:#059669;font-weight:600}.d{color:#dc2626;font-weight:600}
                tfoot td{background:#f8fafc;font-weight:700}
                @media print{@page{margin:14mm}}</style></head><body>
                <h2>কর্মী অনুযায়ী কালেকশন সামারি</h2>
                <div class="sub">সময়: ${esc(dateLabel)} | প্রিন্ট: ${new Date().toLocaleString("bn-BD")} | কর্মী: ${collectorStats.length}</div>
                <table><thead><tr><th>#</th><th>কর্মী</th><th class="r">গ্রাহক</th><th class="r">মোট</th><th class="r">আদায়</th><th class="r">বকেয়া</th><th class="r">কালেকশন %</th></tr></thead>
                <tbody>${rows}</tbody>
                <tfoot><tr><td colspan="2">সর্বমোট</td><td class="r">${tot.count}</td><td class="r">${tot.total.toLocaleString("bn-BD")}</td><td class="r p">${tot.paid.toLocaleString("bn-BD")}</td><td class="r d">${tot.due.toLocaleString("bn-BD")}</td><td class="r">${tot.total > 0 ? Math.round((tot.paid / tot.total) * 100) : 0}%</td></tr></tfoot>
                </table>
                <script>window.onload=()=>setTimeout(()=>window.print(),300);</script>
                </body></html>`;
              const w = window.open("", "_blank", "width=900,height=1200");
              if (!w) return toast.error("পপ-আপ ব্লক করা আছে");
              w.document.open(); w.document.write(html); w.document.close();
            }}>
              <Printer className="mr-1 h-4 w-4" /> প্রিন্ট
            </Button>
          </div>
        </div>
        {collectorStats.length === 0 ? (
          <div className="py-6 text-center text-sm text-muted-foreground">তথ্য নেই</div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {collectorStats.map((r) => {
              const pct = r.total > 0 ? Math.round((r.paid / r.total) * 100) : 0;
              const tone = pct >= 80 ? "from-emerald-500 to-teal-600" : pct >= 50 ? "from-amber-500 to-orange-600" : "from-rose-500 to-pink-600";
              return (
                <div
                  key={r.collector}
                  className="group rounded-xl border border-border bg-background p-3 shadow-sm transition hover:shadow-md hover:border-primary/40"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold">{r.collector}</div>
                      <div className="text-[11px] text-muted-foreground">{r.count.toLocaleString("bn-BD")} জন গ্রাহক</div>
                    </div>
                    <div className={`rounded-lg bg-gradient-to-br ${tone} px-2 py-1 text-[11px] font-bold text-white`}>{pct}%</div>
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between"><span className="text-muted-foreground">মোট</span><span className="font-semibold">{bdt(r.total)}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">আদায়</span><span className="font-semibold text-emerald-600">{bdt(r.paid)}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">বকেয়া</span><span className="font-semibold text-rose-600">{bdt(r.due)}</span></div>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-accent">
                    <div className={`h-full bg-gradient-to-r ${tone}`} style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-3 flex gap-1.5">
                    <Button size="sm" variant="outline" className="h-7 flex-1 text-[11px]" onClick={() => setCollectorClientsName(r.collector)}>
                      <Users className="mr-1 h-3 w-3" /> গ্রাহক লিস্ট
                    </Button>
                    <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={() => setCollectorFilter(r.collector)} title="টেবিল ফিল্টার">
                      ফিল্টার
                    </Button>
                  </div>
                </div>
              );

            })}
          </div>
        )}
      </div>




      <div className="grid gap-4 sm:grid-cols-4">

        {[
          { l: "মোট গ্রাহক", v: counts.total, c: "from-fuchsia-500 to-purple-600" },
          { l: "সক্রিয়", v: counts.active, c: "from-emerald-500 to-teal-600" },
          { l: "পেন্ডিং", v: counts.pending, c: "from-amber-500 to-orange-600" },
          { l: "সাসপেন্ড", v: counts.suspended, c: "from-rose-500 to-pink-600" },
        ].map((s) => (
          <div key={s.l} className={`rounded-2xl bg-gradient-to-br ${s.c} p-4 text-white shadow`}>
            <div className="text-xs opacity-90">{s.l}</div>
            <div className="text-2xl font-extrabold">{s.v.toLocaleString("bn-BD")}</div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="খুঁজুন: নাম / আইডি / মোবাইল"
              className="h-11 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring" />
          </div>
          <FilterSelect icon value={zone} onChange={setZone}>
            <option value="all">সব জোন</option>
            {zones.map((z) => <option key={z} value={z}>{z}</option>)}
          </FilterSelect>
          <FilterSelect value={pkgFilter} onChange={setPkgFilter}>
            <option value="all">সব প্যাকেজ</option>
            {packages.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
          </FilterSelect>
          <FilterSelect value={statusFilter} onChange={setStatusFilter}>
            <option value="all">সব স্ট্যাটাস</option>
            <option value="active">সক্রিয়</option>
            <option value="pending">পেন্ডিং</option>
            <option value="suspended">সাসপেন্ড</option>
            <option value="expired">মেয়াদ শেষ</option>
          </FilterSelect>
          <FilterSelect value={collectorFilter} onChange={setCollectorFilter}>
            <option value="all">সব কালেকশন</option>
            {COLLECTORS.map((c) => <option key={c} value={c}>{c}</option>)}
          </FilterSelect>
        </div>
        {selected.size > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2">
            <div className="text-sm font-medium">{selected.size.toLocaleString("bn-BD")} জন নির্বাচিত</div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setSelected(new Set())}>বাতিল</Button>
              <Button size="sm" variant="outline" onClick={openPrintPreview}><Printer className="mr-1 h-4 w-4" /> মাল্টি প্রিন্ট</Button>

              <Button size="sm" variant="destructive" onClick={deleteSelected}><Trash2 className="mr-1 h-4 w-4" /> মাল্টি ডিলেট</Button>
            </div>
          </div>
        )}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr className="border-b border-border">
                <th className="py-3 pl-2 w-8">
                  <Checkbox checked={allSelected ? true : someSelected ? "indeterminate" : false} onCheckedChange={toggleAll} aria-label="সব সিলেক্ট" />
                </th>
                <th>গ্রাহক</th><th>মোবাইল</th><th>জোন</th><th>প্যাকেজ</th>
                <th>পেমেন্ট বিল</th><th>বকেয়া বিল</th><th>পেমেন্ট অপশন</th><th>কালেকশন</th>
                <th>মেয়াদ</th><th>পরবর্তী বিলিং</th><th>স্ট্যাটাস</th><th className="text-right pr-2">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody>
              {paged.length === 0 ? (
                <tr><td colSpan={13} className="py-10 text-center text-muted-foreground">কোনো গ্রাহক পাওয়া যায়নি</td></tr>
              ) : paged.map((c) => {
                const b = billInfo(c);
                return (
                <tr key={c.id} className={`border-b border-border hover:bg-accent/30 ${selected.has(c.id) ? "bg-primary/5" : ""}`}>
                  <td className="pl-2">
                    <Checkbox checked={selected.has(c.id)} onCheckedChange={() => toggleOne(c.id)} aria-label={`সিলেক্ট ${c.name}`} />
                  </td>
                  <td className="py-3">
                    <div className="flex items-center gap-3">
                      {c.profilePic ? (
                        <img src={c.profilePic} alt={c.name} className="h-9 w-9 rounded-lg object-cover" />
                      ) : (
                        <div className="grid h-9 w-9 place-items-center rounded-lg gradient-brand text-xs font-bold text-white">{c.name[0]}</div>
                      )}
                      <div>
                        <div className="font-semibold">{c.name}</div>
                        <div className="text-xs text-muted-foreground">{c.id} · {c.pppoe || c.username || "—"}</div>
                      </div>
                    </div>
                  </td>
                  <td>{c.mobile}</td>
                  <td>{c.zone}</td>
                  <td>{c.pkg}</td>
                  <td className="font-semibold text-emerald-600">{bdt(b.paid)}</td>
                  <td className={`font-semibold ${b.due > 0 ? "text-rose-600" : "text-muted-foreground"}`}>{bdt(b.due)}</td>
                  <td><Badge variant="outline" className="font-normal">{b.payOpt}</Badge></td>
                  <td className="text-xs">{b.collector}</td>
                  <td className="text-muted-foreground">{c.expiry}</td>
                  <td className="text-xs">
                    <div className="font-medium">{b.nextBilling || "—"}</div>
                    {b.tempExtendUntil && <div className="text-amber-600">টেম্প: {b.tempExtendUntil}</div>}
                  </td>
                  <td><Badge className={`${statusMap[c.status].c} border-0`}>{statusMap[c.status].t}</Badge></td>
                  <td className="pr-2 text-right whitespace-nowrap">
                    <Button variant="ghost" size="icon" title="পেমেন্ট" onClick={() => openPayment(c)}><Wallet className="h-4 w-4 text-emerald-600" /></Button>
                    <Button variant="ghost" size="icon" title="টেম্পোরারি বর্ধিত" onClick={() => openExtend(c)}><Timer className="h-4 w-4 text-amber-600" /></Button>
                    <Button variant="ghost" size="icon" title="প্রিন্ট" onClick={() => printBills([c])}><Printer className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" title="দেখুন" onClick={() => setViewing(c)}><Eye className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" title="এডিট" onClick={() => openEdit(c)}><Edit className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" title="ডিলেট" onClick={() => setDeleting(c)}><Trash2 className="h-4 w-4 text-rose-500" /></Button>
                  </td>
                </tr>
              );})}

            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3 text-sm">
          <div className="text-muted-foreground">
            দেখানো হচ্ছে <span className="font-semibold text-foreground">{list.length === 0 ? 0 : pageStart + 1}-{pageEnd}</span> / মোট <span className="font-semibold text-foreground">{list.length}</span> গ্রাহক
          </div>
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">প্রতি পেজে</span>
            <Select value={String(pageSize)} onValueChange={(v) => setPageSize(v === "all" ? Math.max(list.length, 1) : Number(v))}>
              <SelectTrigger className="h-8 w-[110px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="50">৫০</SelectItem>
                <SelectItem value="100">১০০</SelectItem>
                <SelectItem value="200">২০০</SelectItem>
                <SelectItem value="500">৫০০</SelectItem>
                <SelectItem value="1000">১০০০</SelectItem>
                <SelectItem value="all">সব</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(1)}>«</Button>
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>‹ আগের</Button>
              <span className="px-2 text-xs">পেজ <span className="font-bold text-foreground">{page}</span> / {totalPages}</span>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>পরের ›</Button>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(totalPages)}>»</Button>
            </div>
          </div>
        </div>
      </div>


      {/* Add / Edit Dialog with sectioned tabs */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-5xl max-h-[90vh] flex flex-col p-0 gap-0">
          <DialogHeader className="p-5 border-b">
            <DialogTitle className="flex items-center gap-2">
              <UserIcon className="h-5 w-5 text-primary" />
              {editing ? `গ্রাহক এডিট — ${editing.id}` : "নতুন গ্রাহক যোগ করুন"}
            </DialogTitle>
            <DialogDescription>সব প্রয়োজনীয় ফিল্ড পূরণ করুন। <span className="text-destructive">*</span> চিহ্নিত ফিল্ড আবশ্যক।</DialogDescription>
          </DialogHeader>

          <Tabs value={tab} onValueChange={setTab} className="flex-1 flex flex-col min-h-0">
            <TabsList className="mx-5 mt-4 grid grid-cols-4 w-auto">
              <TabsTrigger value="personal" className="gap-1.5"><UserIcon className="h-3.5 w-3.5" /> ব্যক্তিগত</TabsTrigger>
              <TabsTrigger value="contact" className="gap-1.5"><MapPin className="h-3.5 w-3.5" /> যোগাযোগ</TabsTrigger>
              <TabsTrigger value="network" className="gap-1.5"><Wifi className="h-3.5 w-3.5" /> নেটওয়ার্ক</TabsTrigger>
              <TabsTrigger value="service" className="gap-1.5"><Briefcase className="h-3.5 w-3.5" /> সার্ভিস</TabsTrigger>
            </TabsList>

            <div className="flex-1 overflow-y-auto p-5">
              {/* Personal */}
              <TabsContent value="personal" className="mt-0 space-y-5">
                <SectionHeader icon={<UserIcon className="h-4 w-4" />} title="ব্যক্তিগত তথ্য" />
                <div className="flex gap-5 flex-wrap">
                  <div className="flex flex-col items-center gap-2">
                    <Label className="text-xs text-muted-foreground">প্রোফাইল ছবি</Label>
                    <button type="button" onClick={() => profileFileRef.current?.click()}
                      className="relative h-28 w-28 rounded-full border-2 border-dashed border-border bg-muted/30 grid place-items-center overflow-hidden hover:bg-muted/50">
                      {form.profilePic ? (
                        <img src={form.profilePic} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <ImageIcon className="h-8 w-8 text-muted-foreground" />
                      )}
                    </button>
                    <input ref={profileFileRef} type="file" accept="image/*" className="hidden"
                      onChange={(e) => onProfilePic(e.target.files?.[0] ?? null)} />
                  </div>
                  <div className="grid flex-1 gap-4 sm:grid-cols-2 min-w-[280px]">
                    <Field label="গ্রাহকের নাম *">
                      <Input value={form.name} onChange={(e) => setF("name", e.target.value)} placeholder="পূর্ণ নাম" />
                    </Field>
                    <Field label="পেশা">
                      <Input value={form.occupation || ""} onChange={(e) => setF("occupation", e.target.value)} />
                    </Field>
                    <Field label="মন্তব্য / বিশেষ নোট" full>
                      <Textarea rows={3} value={form.remarks || ""} onChange={(e) => setF("remarks", e.target.value)} />
                    </Field>
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-4">
                  <Field label="NID / জন্ম সনদ নং">
                    <Input value={form.nidNo || ""} onChange={(e) => setF("nidNo", e.target.value)} />
                  </Field>
                  <Field label="রেজিস্ট্রেশন ফর্ম নং">
                    <Input value={form.regFormNo || ""} onChange={(e) => setF("regFormNo", e.target.value)} />
                  </Field>
                  <Field label="লিঙ্গ">
                    <Select value={form.gender || ""} onValueChange={(v) => setF("gender", v as FormState["gender"])}>
                      <SelectTrigger><SelectValue placeholder="সিলেক্ট" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="male">পুরুষ</SelectItem>
                        <SelectItem value="female">মহিলা</SelectItem>
                        <SelectItem value="other">অন্যান্য</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label="জন্ম তারিখ">
                    <Input type="date" value={form.dob || ""} onChange={(e) => setF("dob", e.target.value)} />
                  </Field>
                  <Field label="পিতার নাম">
                    <Input value={form.fatherName || ""} onChange={(e) => setF("fatherName", e.target.value)} />
                  </Field>
                  <Field label="মাতার নাম">
                    <Input value={form.motherName || ""} onChange={(e) => setF("motherName", e.target.value)} />
                  </Field>
                </div>
              </TabsContent>

              {/* Contact */}
              <TabsContent value="contact" className="mt-0 space-y-5">
                <SectionHeader icon={<MapPin className="h-4 w-4" />} title="যোগাযোগের তথ্য" />
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Field label="মোবাইল নম্বর *">
                    <Input value={form.mobile} onChange={(e) => setF("mobile", e.target.value)} placeholder="০১৭xxxxxxxx" />
                  </Field>
                  <Field label="অন্য ফোন">
                    <Input value={form.phone2 || ""} onChange={(e) => setF("phone2", e.target.value)} />
                  </Field>
                  <Field label="ইমেইল">
                    <Input type="email" value={form.email || ""} onChange={(e) => setF("email", e.target.value)} />
                  </Field>
                  <Field label="জেলা">
                    <Select value={form.district || ""} onValueChange={(v) => setF("district", v)}>
                      <SelectTrigger><SelectValue placeholder="সিলেক্ট" /></SelectTrigger>
                      <SelectContent>{districts.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
                    </Select>
                  </Field>
                  <Field label="উপজেলা / থানা">
                    <Select value={form.upazila || ""} onValueChange={(v) => setF("upazila", v)}>
                      <SelectTrigger><SelectValue placeholder="সিলেক্ট" /></SelectTrigger>
                      <SelectContent>{upazilas.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
                    </Select>
                  </Field>
                  <Field label="জোন">
                    <Select value={form.zone} onValueChange={(v) => setF("zone", v)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{zones.map((z) => <SelectItem key={z} value={z}>{z}</SelectItem>)}</SelectContent>
                    </Select>
                  </Field>
                  <Field label="রোড নম্বর">
                    <Input value={form.roadNo || ""} onChange={(e) => setF("roadNo", e.target.value)} />
                  </Field>
                  <Field label="বাসা নম্বর">
                    <Input value={form.houseNo || ""} onChange={(e) => setF("houseNo", e.target.value)} />
                  </Field>
                  <Field label="ম্যাপ অক্ষাংশ (Lat)">
                    <Input value={form.mapLat || ""} onChange={(e) => setF("mapLat", e.target.value)} placeholder="23.7806" />
                  </Field>
                  <Field label="ম্যাপ দ্রাঘিমাংশ (Lng)">
                    <Input value={form.mapLng || ""} onChange={(e) => setF("mapLng", e.target.value)} placeholder="90.4193" />
                  </Field>
                  <Field label="Facebook URL">
                    <Input value={form.facebookUrl || ""} onChange={(e) => setF("facebookUrl", e.target.value)} />
                  </Field>
                  <Field label="LinkedIn URL">
                    <Input value={form.linkedinUrl || ""} onChange={(e) => setF("linkedinUrl", e.target.value)} />
                  </Field>
                  <Field label="বর্তমান ঠিকানা" full>
                    <Textarea rows={2} value={form.presentAddress || ""} onChange={(e) => setF("presentAddress", e.target.value)} />
                  </Field>
                  <Field label="স্থায়ী ঠিকানা" full>
                    <Textarea rows={2} value={form.permanentAddress || ""} onChange={(e) => setF("permanentAddress", e.target.value)} />
                  </Field>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox checked={form.presentAddress === form.permanentAddress && !!form.presentAddress}
                    onCheckedChange={(c) => c && setF("permanentAddress", form.presentAddress || "")} />
                  বর্তমান ঠিকানার মতই
                </label>
              </TabsContent>

              {/* Network & Product */}
              <TabsContent value="network" className="mt-0 space-y-5">
                <SectionHeader icon={<Wifi className="h-4 w-4" />} title="নেটওয়ার্ক ও প্রোডাক্ট" />
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Field label="সার্ভার *">
                    <Select value={form.server || ""} onValueChange={(v) => setF("server", v)}>
                      <SelectTrigger><SelectValue placeholder="সিলেক্ট" /></SelectTrigger>
                      <SelectContent>{servers.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                    </Select>
                  </Field>
                  <Field label="প্রোটোকল টাইপ *">
                    <Select value={form.protocolType || ""} onValueChange={(v) => setF("protocolType", v)}>
                      <SelectTrigger><SelectValue placeholder="সিলেক্ট" /></SelectTrigger>
                      <SelectContent>{protocols.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
                    </Select>
                  </Field>
                  <Field label="কানেকশন টাইপ *">
                    <Select value={form.connectionType || ""} onValueChange={(v) => setF("connectionType", v)}>
                      <SelectTrigger><SelectValue placeholder="সিলেক্ট" /></SelectTrigger>
                      <SelectContent>{connectionTypes.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                    </Select>
                  </Field>
                  <Field label="সাব জোন">
                    <Input list="dd-subZones" value={form.subZone || ""} onChange={(e) => setF("subZone", e.target.value)} />
                  </Field>
                  <Field label="বক্স">
                    <Input list="dd-boxes" value={form.box || ""} onChange={(e) => setF("box", e.target.value)} />
                  </Field>
                  <Field label="কেবল (মিটার)">
                    <Input type="number" value={form.cableMeter ?? ""} onChange={(e) => setF("cableMeter", Number(e.target.value) || 0)} placeholder="100" />
                  </Field>
                  <Field label="ফাইবার কোড">
                    <Input list="dd-fiberCodes" value={form.fiberCode || ""} onChange={(e) => setF("fiberCode", e.target.value)} placeholder="121" />
                  </Field>
                  <Field label="কোর সংখ্যা">
                    <Input type="number" value={form.numberOfCore ?? ""} onChange={(e) => setF("numberOfCore", Number(e.target.value) || 0)} placeholder="2" />
                  </Field>
                  <Field label="কোর কালার">
                    <Input list="dd-coreColors" value={form.coreColor || ""} onChange={(e) => setF("coreColor", e.target.value)} placeholder="লাল" />
                  </Field>
                  <Field label="ডিভাইস">
                    <Select value={form.device || ""} onValueChange={(v) => setF("device", v)}>
                      <SelectTrigger><SelectValue placeholder="সিলেক্ট" /></SelectTrigger>
                      <SelectContent>{devices.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
                    </Select>
                  </Field>
                  <Field label="ডিভাইস MAC / সিরিয়াল">
                    <Input value={form.deviceMac || ""} onChange={(e) => setF("deviceMac", e.target.value)} />
                  </Field>
                  <Field label="ভেন্ডর">
                    <Select value={form.vendor || ""} onValueChange={(v) => setF("vendor", v)}>
                      <SelectTrigger><SelectValue placeholder="সিলেক্ট" /></SelectTrigger>
                      <SelectContent>{vendors.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent>
                    </Select>
                  </Field>
                  <Field label="ক্রয়ের তারিখ">
                    <Input type="date" value={form.purchaseDate || ""} onChange={(e) => setF("purchaseDate", e.target.value)} />
                  </Field>
                  <Field label="ONU সিরিয়াল">
                    <Input value={form.onuSerial} onChange={(e) => setF("onuSerial", e.target.value)} />
                  </Field>
                  <Field label="IP ঠিকানা">
                    <Input value={form.ip} onChange={(e) => setF("ip", e.target.value)} />
                  </Field>
                </div>
              </TabsContent>

              {/* Service */}
              <TabsContent value="service" className="mt-0 space-y-5">
                <SectionHeader icon={<Briefcase className="h-4 w-4" />} title="সার্ভিস তথ্য" />
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Field label="প্যাকেজ *">
                    <Select value={form.pkg} onValueChange={onPackageChange}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{packages.map((p) => <SelectItem key={p.id} value={p.name}>{p.name} — ৳{p.price}</SelectItem>)}</SelectContent>
                    </Select>
                  </Field>
                  <Field label="প্রোফাইল">
                    <Select value={form.profile || ""} onValueChange={(v) => setF("profile", v)}>
                      <SelectTrigger><SelectValue placeholder="সিলেক্ট" /></SelectTrigger>
                      <SelectContent>{profilesList.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
                    </Select>
                  </Field>
                  <Field label="ক্লায়েন্ট টাইপ">
                    <Select value={form.clientType || ""} onValueChange={(v) => setF("clientType", v)}>
                      <SelectTrigger><SelectValue placeholder="সিলেক্ট" /></SelectTrigger>
                      <SelectContent>{clientTypes.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                    </Select>
                  </Field>
                  <Field label="স্ট্যাটাস *">
                    <Select value={form.status} onValueChange={(v) => setF("status", v as Customer["status"])}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="active">সক্রিয়</SelectItem>
                        <SelectItem value="pending">পেন্ডিং</SelectItem>
                        <SelectItem value="suspended">সাসপেন্ড</SelectItem>
                        <SelectItem value="expired">মেয়াদ শেষ</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label="ইউজারনেম / IP *">
                    <Input value={form.username || form.pppoe} onChange={(e) => { setF("username", e.target.value); setF("pppoe", e.target.value); }} />
                  </Field>
                  <Field label="রিমোট অ্যাড্রেস">
                    <Input value={form.remoteAddress || ""} onChange={(e) => setF("remoteAddress", e.target.value)} />
                  </Field>
                  <Field label="পাসওয়ার্ড">
                    <Input type="password" value={form.password || ""} onChange={(e) => setF("password", e.target.value)} />
                  </Field>
                  <Field label="জয়েনিং তারিখ">
                    <Input type="date" value={form.joiningDate || ""} onChange={(e) => setF("joiningDate", e.target.value)} />
                  </Field>
                  <Field label="মাসিক বিল (৳) *">
                    <Input type="number" value={form.bill} onChange={(e) => setF("bill", Number(e.target.value) || 0)} />
                  </Field>
                  <Field label="বিলিং শুরুর মাস">
                    <Input type="month" value={form.billingStartMonth || ""} onChange={(e) => setF("billingStartMonth", e.target.value)} />
                  </Field>
                  <Field label="মেয়াদ শেষ">
                    <Input value={form.expiry} onChange={(e) => setF("expiry", e.target.value)} placeholder="১৫/১২/২০২৬" />
                  </Field>
                  <Field label="রেফারেন্স">
                    <Input list="dd-references" value={form.referenceBy || ""} onChange={(e) => setF("referenceBy", e.target.value)} />
                  </Field>
                  <Field label="কানেক্টেড বাই">
                    <Input list="dd-employees" value={form.connectedBy || ""} onChange={(e) => setF("connectedBy", e.target.value)} placeholder="কর্মীর নাম" />
                  </Field>
                  <Field label="অ্যাসাইন টু">
                    <Input list="dd-employees" value={form.assignTo || ""} onChange={(e) => setF("assignTo", e.target.value)} placeholder="কর্মীর নাম" />
                  </Field>
                  <Field label="অ্যাফিলিয়েটর">
                    <Input list="dd-affiliators" value={form.affiliator || ""} onChange={(e) => setF("affiliator", e.target.value)} />
                  </Field>
                </div>
                <div className="flex flex-wrap gap-5 pt-2">
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox checked={!!form.isVip} onCheckedChange={(c) => setF("isVip", !!c)} />
                    🌟 VIP ক্লায়েন্ট
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox checked={!!form.sendSmsToEmployee} onCheckedChange={(c) => setF("sendSmsToEmployee", !!c)} />
                    কর্মীকে SMS পাঠান
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox checked={!!form.sendGreetingsSms} onCheckedChange={(c) => setF("sendGreetingsSms", !!c)} />
                    শুভেচ্ছা SMS পাঠান
                  </label>
                </div>
              </TabsContent>
            </div>
          </Tabs>

          <DialogFooter className="p-4 border-t bg-muted/30">
            <Button variant="outline" onClick={() => setFormOpen(false)}>বাতিল</Button>
            <Button onClick={save} className="gap-1.5 gradient-brand text-white">
              <Save className="h-4 w-4" />{editing ? "আপডেট" : "সংরক্ষণ"}
            </Button>
          </DialogFooter>
          <datalist id="dd-subZones">{dd.subZones.map((x) => <option key={x} value={x} />)}</datalist>
          <datalist id="dd-boxes">{dd.boxes.map((x) => <option key={x} value={x} />)}</datalist>
          <datalist id="dd-fiberCodes">{dd.fiberCodes.map((x) => <option key={x} value={x} />)}</datalist>
          <datalist id="dd-coreColors">{dd.coreColors.map((x) => <option key={x} value={x} />)}</datalist>
          <datalist id="dd-references">{dd.references.map((x) => <option key={x} value={x} />)}</datalist>
          <datalist id="dd-employees">{dd.employees.map((x) => <option key={x} value={x} />)}</datalist>
          <datalist id="dd-affiliators">{dd.affiliators.map((x) => <option key={x} value={x} />)}</datalist>
        </DialogContent>
      </Dialog>

      {/* View Profile Dialog */}
      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="max-w-7xl w-[96vw] max-h-[95vh] flex flex-col p-0 gap-0 overflow-hidden">
          <DialogTitle className="sr-only">গ্রাহক প্রোফাইল</DialogTitle>
          {viewing && (
            <ClientProfileView
              c={viewing}
              onEdit={() => { openEdit(viewing); setViewing(null); }}
              onDelete={() => { setDeleting(viewing); setViewing(null); }}
              onClose={() => setViewing(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" /> গ্রাহক ডিলেট করবেন?
            </AlertDialogTitle>
            <AlertDialogDescription>
              "{deleting?.name}" ({deleting?.id}) স্থায়ীভাবে মুছে ফেলা হবে।
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>বাতিল</AlertDialogCancel>
            <AlertDialogAction onClick={(e) => { e.preventDefault(); doDelete(); }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              <Trash2 className="h-4 w-4 mr-1.5" /> ডিলেট
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Payment Dialog */}
      <Dialog open={!!paying} onOpenChange={(o) => !o && setPaying(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Wallet className="h-5 w-5 text-emerald-600" /> পেমেন্ট রেকর্ড</DialogTitle>
            <DialogDescription>{paying?.name} ({paying?.id}) — মাসিক বিল {paying && bdt(paying.bill)}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <Field label="পরিমাণ (৳)">
              <Input type="number" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
            </Field>
            <Field label="পেমেন্ট অপশন">
              <Select value={payOpt} onValueChange={setPayOpt}>
                <SelectTrigger><SelectValue placeholder="সিলেক্ট" /></SelectTrigger>
                <SelectContent>{PAY_OPTS.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="কালেকশন (কর্মী)">
              <Select value={payCollector} onValueChange={setPayCollector}>
                <SelectTrigger><SelectValue placeholder="সিলেক্ট" /></SelectTrigger>
                <SelectContent>{COLLECTORS.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="পেমেন্ট তারিখ">
                <Input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} />
              </Field>
              <Field label="পরবর্তী বিলিং তারিখ">
                <Input type="date" value={payNextBilling} onChange={(e) => setPayNextBilling(e.target.value)} />
              </Field>
            </div>
          </div>
          {paymentError && (
            <div className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-700">
              <ShieldCheck className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{paymentError}</span>
            </div>
          )}
          {!paymentError && paying && (
            <div className="flex items-start gap-2 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700">
              <ShieldCheck className="h-4 w-4 mt-0.5 shrink-0" />
              <span>ভ্যালিডেশন পাশ — পেমেন্ট স্ট্যাটাস: <b>{Number(payAmount) >= paying.bill ? "পরিশোধিত" : "আংশিক"}</b></span>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPaying(null)}>বাতিল</Button>
            <Button onClick={savePayment} disabled={!!paymentError} className="gradient-brand text-white"><Save className="mr-1 h-4 w-4" /> সংরক্ষণ</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>


      {/* Temporary Extend Dialog */}
      <Dialog open={!!extending} onOpenChange={(o) => !o && setExtending(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Timer className="h-5 w-5 text-amber-600" /> টেম্পোরারি টাইম বাড়ানো</DialogTitle>
            <DialogDescription>{extending?.name} ({extending?.id})</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <Field label="দিনের সংখ্যা">
              <Input type="number" min="1" value={extendDays} onChange={(e) => setExtendDays(e.target.value)} />
            </Field>
            <div className="flex flex-wrap gap-2">
              {[1, 2, 3, 5, 7, 15].map((d) => (
                <Button key={d} type="button" size="sm" variant="outline" onClick={() => setExtendDays(String(d))}>{d} দিন</Button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">পরবর্তী টেম্পোরারি মেয়াদ: {addDays(new Date().toISOString().slice(0, 10), Number(extendDays) || 0)}</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setExtending(null)}>বাতিল</Button>
            <Button onClick={saveExtend} className="gradient-brand text-white"><Save className="mr-1 h-4 w-4" /> সংরক্ষণ</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Multi-Print Preview Dialog */}
      <Dialog open={printOpen} onOpenChange={setPrintOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col p-0 gap-0">
          <DialogHeader className="p-5 border-b">
            <DialogTitle className="flex items-center gap-2"><Printer className="h-5 w-5 text-primary" /> মাল্টি প্রিন্ট প্রিভিউ</DialogTitle>
            <DialogDescription>মোট {selectedList.length} জন নির্বাচিত। প্রিন্টের জন্য রেঞ্জ নির্ধারণ করুন।</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 px-5 pt-4">
            <Field label="শুরু">
              <Input type="number" min="1" max={selectedList.length} value={printFrom} onChange={(e) => setPrintFrom(Number(e.target.value) || 1)} />
            </Field>
            <Field label="শেষ">
              <Input type="number" min="1" max={selectedList.length} value={printTo} onChange={(e) => setPrintTo(Number(e.target.value) || 1)} />
            </Field>
            <Field label="প্রতি পেজে">
              <Input type="number" min="1" max="20" value={printPerPage} onChange={(e) => setPrintPerPage(Number(e.target.value) || 1)} />
            </Field>
            <div className="flex items-end">
              <Button size="sm" variant="outline" onClick={() => { setPrintFrom(1); setPrintTo(selectedList.length); }} className="w-full">সব</Button>
            </div>
          </div>
          {savedRanges.length > 0 && (
            <div className="px-5 pt-3 flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground"><Bookmark className="inline h-3.5 w-3.5" /> সেভড রেঞ্জ:</span>
              {savedRanges.map((r, i) => (
                <span key={i} className="inline-flex items-center gap-1 rounded-full border bg-card pl-2 pr-1 py-0.5 text-xs">
                  <button type="button" className="hover:underline" onClick={() => applyRange(r)}>
                    {r.name} ({r.from}-{r.to}, {r.perPage}/পেজ)
                  </button>
                  <button type="button" onClick={() => removeRange(i)} className="rounded-full hover:bg-destructive/10 text-destructive px-1" aria-label="ডিলেট">×</button>
                </span>
              ))}
            </div>
          )}
          <div className="flex-1 overflow-y-auto p-5 bg-muted/30" ref={printPreviewRef}>
            {selectedList.slice(Math.max(0, printFrom - 1), Math.max(printFrom - 1, printTo)).map((c, idx) => {
              const b = billInfo(c);
              const pageBreak = (idx + 1) % printPerPage === 0;
              return (
                <div key={c.id}>
                  <div className="rounded-lg border bg-card p-4 mb-3 text-sm">
                    <div className="flex justify-between font-semibold mb-1">
                      <span>{c.id} · {c.name}</span><span className="text-muted-foreground">{c.mobile}</span>
                    </div>
                    <div className="text-xs text-muted-foreground mb-2">জোন: {c.zone} · প্যাকেজ: {c.pkg} · মেয়াদ: {c.expiry}</div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                      <div className="flex justify-between"><span>মোট বিল</span><span className="font-semibold">{bdt(c.bill)}</span></div>
                      <div className="flex justify-between"><span>পরিশোধিত</span><span className="font-semibold text-emerald-600">{bdt(b.paid)}</span></div>
                      <div className="flex justify-between"><span>বকেয়া</span><span className="font-semibold text-rose-600">{bdt(b.due)}</span></div>
                      <div className="flex justify-between"><span>পেমেন্ট অপশন</span><span>{b.payOpt}</span></div>
                      <div className="flex justify-between"><span>কালেকশন</span><span>{b.collector}</span></div>
                      <div className="flex justify-between"><span>পরবর্তী বিলিং</span><span>{b.nextBilling || "—"}</span></div>
                    </div>
                  </div>
                  {pageBreak && idx < (printTo - printFrom) && (
                    <div className="my-3 border-t-2 border-dashed border-primary/40 text-center text-[10px] uppercase text-primary">— পেজ ব্রেক —</div>
                  )}
                </div>
              );
            })}
          </div>
          <DialogFooter className="p-4 border-t flex-wrap">
            <Button variant="outline" onClick={saveRange}><Bookmark className="mr-1 h-4 w-4" /> রেঞ্জ সেভ</Button>
            <Button variant="outline" onClick={exportPreviewPdf}><FileText className="mr-1 h-4 w-4" /> PDF এক্সপোর্ট</Button>
            <Button variant="outline" onClick={() => setPrintOpen(false)}>বাতিল</Button>
            <Button onClick={() => { setPrintOpen(false); printRange(); }} className="gradient-brand text-white">
              <Printer className="mr-1 h-4 w-4" /> প্রিন্ট ({Math.max(0, printTo - printFrom + 1)})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Collector Clients Dialog (per-employee client list) */}
      <Dialog open={!!collectorClientsName} onOpenChange={(o) => !o && setCollectorClientsName(null)}>
        <DialogContent className="max-w-4xl max-h-[88vh] flex flex-col p-0 gap-0">
          <DialogHeader className="p-5 border-b">
            <DialogTitle className="flex items-center gap-2"><Users className="h-5 w-5 text-primary" /> {collectorClientsName} — গ্রাহক লিস্ট</DialogTitle>
            <DialogDescription>
              মোট {collectorClients.length} জন গ্রাহক | আদায় {bdt(collectorClients.reduce((s, x) => s + x.paid, 0))} | বকেয়া {bdt(collectorClients.reduce((s, x) => s + x.due, 0))}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap items-center gap-2 border-b p-3">
            <Button size="sm" variant="outline" onClick={() => {
              const header = ["ID", "নাম", "মোবাইল", "জোন", "প্যাকেজ", "মাসিক বিল", "আদায়", "বকেয়া", "শেষ পেমেন্ট"];
              const rows = collectorClients.map((x) => [x.c.id, x.c.name, x.c.mobile, x.c.zone, x.c.pkg, String(x.c.bill), String(x.paid), String(x.due), x.lastDate || "—"]);
              const csv = [header, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
              const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a"); a.href = url; a.download = `${collectorClientsName}-clients.csv`; a.click();
              URL.revokeObjectURL(url);
            }}><Download className="mr-1 h-4 w-4" /> CSV</Button>
            {(() => {
              const buildHtml = (autoPrint: boolean) => {
                const esc = (s: string) => String(s).replace(/[&<>]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[m]!));
                const tot = collectorClients.reduce((a, x) => ({ bill: a.bill + x.c.bill, paid: a.paid + x.paid, due: a.due + x.due }), { bill: 0, paid: 0, due: 0 });
                const rows = collectorClients.map((x, i) => `<tr><td>${i + 1}</td><td>${esc(x.c.id)}</td><td>${esc(x.c.name)}</td><td>${esc(x.c.mobile)}</td><td>${esc(x.c.zone)}</td><td>${esc(x.c.pkg)}</td><td class="r">${x.c.bill.toLocaleString("bn-BD")}</td><td class="r p">${x.paid.toLocaleString("bn-BD")}</td><td class="r d">${x.due.toLocaleString("bn-BD")}</td><td>${esc(x.lastDate || "—")}</td></tr>`).join("");
                return `<!doctype html><html lang="bn"><head><meta charset="utf-8"><title>${esc(collectorClientsName || "")} — গ্রাহক লিস্ট</title>
                  <link rel="preconnect" href="https://fonts.googleapis.com">
                  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
                  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;500;600;700&family=Hind+Siliguri:wght@400;500;600;700&display=swap" rel="stylesheet">
                  <style>
                  @page { size: A4; margin: 12mm 10mm 16mm 10mm; }
                  *, *::before, *::after { box-sizing: border-box; }
                  html, body { margin: 0; padding: 0; color: #0f172a; }
                  body {
                    font-family: 'Noto Sans Bengali', 'Hind Siliguri', 'SolaimanLipi', system-ui, sans-serif;
                    font-feature-settings: "kern" 1, "liga" 1;
                    font-size: 11px;
                    line-height: 1.35;
                    -webkit-font-smoothing: antialiased;
                  }
                  h2 { margin: 0 0 2px; font-size: 16px; font-weight: 700; }
                  .sub { color: #475569; font-size: 10.5px; }
                  .hdr {
                    display: flex; justify-content: space-between; align-items: flex-end;
                    border-bottom: 2px solid #0f172a; padding-bottom: 6px; margin-bottom: 8px;
                  }
                  .hdr-right { text-align: right; font-size: 10px; color: #475569; }
                  table {
                    width: 100%; border-collapse: collapse; table-layout: fixed;
                    font-size: 10.5px; word-break: keep-all; overflow-wrap: anywhere;
                  }
                  col.c-sl { width: 4%; }
                  col.c-id { width: 9%; }
                  col.c-name { width: 16%; }
                  col.c-mob { width: 11%; }
                  col.c-zone { width: 8%; }
                  col.c-pkg { width: 11%; }
                  col.c-bill { width: 9%; }
                  col.c-paid { width: 9%; }
                  col.c-due { width: 9%; }
                  col.c-date { width: 11%; }
                  thead { display: table-header-group; }
                  tfoot { display: table-footer-group; }
                  tr { page-break-inside: avoid; break-inside: avoid; }
                  th, td {
                    border: 1px solid #cbd5e1; padding: 4px 5px; text-align: left;
                    vertical-align: middle; white-space: normal;
                  }
                  th { background: #e2e8f0; font-weight: 700; font-size: 10.5px; }
                  td.r, th.r { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
                  td.nw { white-space: nowrap; }
                  .p { color: #047857; font-weight: 600; }
                  .d { color: #b91c1c; font-weight: 600; }
                  tfoot td { background: #f1f5f9; font-weight: 700; }
                  .pg-foot {
                    position: fixed; left: 10mm; right: 10mm; bottom: 6mm;
                    display: flex; justify-content: space-between;
                    font-size: 9.5px; color: #64748b; border-top: 1px solid #cbd5e1; padding-top: 4px;
                  }
                  .pg-foot .pn::after { content: "পৃষ্ঠা " counter(page) " / " counter(pages); }
                  .sign { margin-top: 14px; display: flex; justify-content: space-between; font-size: 10.5px; color: #334155; }
                  .sign .box { border-top: 1px solid #94a3b8; padding-top: 2px; min-width: 38%; text-align: center; }
                  </style></head><body>
                  <div class="hdr">
                    <div>
                      <h2>কর্মী অনুযায়ী গ্রাহক লিস্ট</h2>
                      <div class="sub">কর্মী: <b>${esc(collectorClientsName || "")}</b> &nbsp;|&nbsp; মোট গ্রাহক: ${collectorClients.length.toLocaleString("bn-BD")}</div>
                    </div>
                    <div class="hdr-right">
                      প্রিন্ট: ${new Date().toLocaleString("bn-BD")}<br/>সাইজ: A4
                    </div>
                  </div>
                  <table>
                    <colgroup>
                      <col class="c-sl"/><col class="c-id"/><col class="c-name"/><col class="c-mob"/><col class="c-zone"/>
                      <col class="c-pkg"/><col class="c-bill"/><col class="c-paid"/><col class="c-due"/><col class="c-date"/>
                    </colgroup>
                    <thead><tr>
                      <th>#</th><th>ID</th><th>নাম</th><th>মোবাইল</th><th>জোন</th>
                      <th>প্যাকেজ</th><th class="r">বিল</th><th class="r">আদায়</th><th class="r">বকেয়া</th><th>শেষ পেমেন্ট</th>
                    </tr></thead>
                    <tbody>${rows}</tbody>
                    <tfoot><tr>
                      <td colspan="6">সর্বমোট</td>
                      <td class="r">${tot.bill.toLocaleString("bn-BD")}</td>
                      <td class="r p">${tot.paid.toLocaleString("bn-BD")}</td>
                      <td class="r d">${tot.due.toLocaleString("bn-BD")}</td>
                      <td></td>
                    </tr></tfoot>
                  </table>
                  <div class="sign">
                    <div class="box">কর্মীর স্বাক্ষর</div>
                    <div class="box">অনুমোদন</div>
                  </div>
                  <div class="pg-foot">
                    <div>${esc(collectorClientsName || "")} — গ্রাহক লিস্ট</div>
                    <div class="pn"></div>
                  </div>
                  ${autoPrint ? '<script>window.addEventListener("load",()=>{if(document.fonts&&document.fonts.ready){document.fonts.ready.then(()=>setTimeout(()=>window.print(),200));}else{setTimeout(()=>window.print(),500);}});</script>' : ''}
                  </body></html>`;
              };
              return (
                <>
                  <Button size="sm" className="gradient-brand text-white" onClick={() => {
                    if (collectorClients.length === 0) return toast.error("তথ্য নেই");
                    const w = window.open("", "_blank", "width=1000,height=1300");
                    if (!w) return toast.error("পপ-আপ ব্লক করা আছে");
                    w.document.open(); w.document.write(buildHtml(true)); w.document.close();
                  }}><Printer className="mr-1 h-4 w-4" /> A4 প্রিন্ট</Button>
                  <Button size="sm" variant="outline" onClick={() => {
                    if (collectorClients.length === 0) return toast.error("তথ্য নেই");
                    const w = window.open("", "_blank", "width=1000,height=1300");
                    if (!w) return toast.error("পপ-আপ ব্লক করা আছে");
                    w.document.open(); w.document.write(buildHtml(true)); w.document.close();
                    toast.message("প্রিন্ট ডায়ালগে 'Save as PDF' সিলেক্ট করুন");
                  }}><FileDown className="mr-1 h-4 w-4" /> PDF</Button>
                </>
              );
            })()}
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            {collectorClients.length === 0 ? (
              <div className="py-10 text-center text-muted-foreground">এই কর্মীর কোনো গ্রাহক নেই</div>
            ) : (
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr className="border-b">
                    <th className="py-2">#</th><th>গ্রাহক</th><th>জোন</th><th>প্যাকেজ</th>
                    <th className="text-right">বিল</th><th className="text-right">আদায়</th><th className="text-right pr-1">বকেয়া</th>
                  </tr>
                </thead>
                <tbody>
                  {collectorClients.map((x, i) => (
                    <tr key={x.c.id} className="border-b hover:bg-accent/30">
                      <td className="py-2 text-xs text-muted-foreground">{i + 1}</td>
                      <td><div className="font-medium">{x.c.name}</div><div className="text-[11px] text-muted-foreground">{x.c.id} • {x.c.mobile}</div></td>
                      <td className="text-xs">{x.c.zone}</td>
                      <td className="text-xs">{x.c.pkg}</td>
                      <td className="text-right text-xs">{bdt(x.c.bill)}</td>
                      <td className="text-right text-xs font-semibold text-emerald-600">{bdt(x.paid)}</td>
                      <td className="text-right pr-1 text-xs font-semibold text-rose-600">{bdt(x.due)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="text-sm font-semibold">
                  <tr className="border-t-2">
                    <td colSpan={4} className="py-2">সর্বমোট ({collectorClients.length})</td>
                    <td className="text-right">{bdt(collectorClients.reduce((s, x) => s + x.c.bill, 0))}</td>
                    <td className="text-right text-emerald-600">{bdt(collectorClients.reduce((s, x) => s + x.paid, 0))}</td>
                    <td className="text-right pr-1 text-rose-600">{bdt(collectorClients.reduce((s, x) => s + x.due, 0))}</td>
                  </tr>
                </tfoot>
              </table>
            )}
          </div>
          <DialogFooter className="p-4 border-t">
            <Button variant="outline" onClick={() => setCollectorClientsName(null)}>বন্ধ</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Collection Transactions Dialog */}
      <Dialog open={txOpen} onOpenChange={setTxOpen}>
        <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col p-0 gap-0">
          <DialogHeader className="p-5 border-b">
            <DialogTitle className="flex items-center gap-2"><FileDown className="h-5 w-5 text-primary" /> কালেকশন ট্রান্সাকশন লিস্ট</DialogTitle>
            <DialogDescription>
              {dateFrom || dateTo ? `${dateFrom || "শুরু"} → ${dateTo || "আজ"}` : "সকল সময়"} | মোট {transactions.length} টি লেনদেন | আদায় {bdt(transactions.reduce((s, t) => s + t.amount, 0))}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap items-center gap-2 border-b p-3">
            <div className="flex items-center gap-1 rounded-lg border border-border bg-background px-2 py-1">
              <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="bg-transparent text-xs outline-none" />
              <span className="text-xs text-muted-foreground">→</span>
              <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="bg-transparent text-xs outline-none" />
              {(dateFrom || dateTo) && <button onClick={() => { setDateFrom(""); setDateTo(""); }} className="text-xs text-rose-600">×</button>}
            </div>
            <Button size="sm" variant="outline" onClick={() => {
              const header = ["তারিখ", "গ্রাহক ID", "নাম", "মোবাইল", "জোন", "প্যাকেজ", "পরিমাণ", "পেমেন্ট", "কর্মী"];
              const rows = transactions.map((t) => [t.date, t.id, t.name, t.mobile, t.zone, t.pkg, String(t.amount), t.payOpt, t.collector]);
              const csv = [header, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
              const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a"); a.href = url; a.download = `transactions-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
              URL.revokeObjectURL(url);
            }}><Download className="mr-1 h-4 w-4" /> CSV</Button>
            <Button size="sm" className="gradient-brand text-white" onClick={() => {
              if (transactions.length === 0) return toast.error("তথ্য নেই");
              const esc = (s: string) => String(s).replace(/[&<>]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[m]!));
              const rows = transactions.map((t, i) => `<tr><td>${i + 1}</td><td>${esc(t.date)}</td><td>${esc(t.id)}</td><td>${esc(t.name)}</td><td>${esc(t.mobile)}</td><td>${esc(t.zone)}</td><td>${esc(t.pkg)}</td><td>${esc(t.collector)}</td><td>${esc(t.payOpt)}</td><td class="r">${t.amount.toLocaleString("bn-BD")}</td></tr>`).join("");
              const tot = transactions.reduce((s, t) => s + t.amount, 0);
              const html = `<!doctype html><html><head><meta charset="utf-8"><title>ট্রান্সাকশন</title>
                <style>body{font-family:'Noto Sans Bengali',system-ui,sans-serif;padding:18px;color:#0f172a}
                table{width:100%;border-collapse:collapse;font-size:12px}
                th,td{border:1px solid #e2e8f0;padding:5px 6px;text-align:left}
                th{background:#f1f5f9}.r{text-align:right;font-weight:600}
                tfoot td{background:#f8fafc;font-weight:700}
                @media print{@page{margin:12mm}}</style></head><body>
                <h2>কালেকশন ট্রান্সাকশন</h2>
                <div style="color:#64748b;font-size:12px;margin-bottom:10px">${esc((dateFrom || dateTo) ? `${dateFrom || "—"} হতে ${dateTo || "আজ"}` : "সকল সময়")} | মোট ${transactions.length} টি</div>
                <table><thead><tr><th>#</th><th>তারিখ</th><th>ID</th><th>নাম</th><th>মোবাইল</th><th>জোন</th><th>প্যাকেজ</th><th>কর্মী</th><th>পেমেন্ট</th><th class="r">পরিমাণ</th></tr></thead>
                <tbody>${rows}</tbody>
                <tfoot><tr><td colspan="9">সর্বমোট</td><td class="r">${tot.toLocaleString("bn-BD")}</td></tr></tfoot>
                </table>
                <script>window.onload=()=>setTimeout(()=>window.print(),300);</script>
                </body></html>`;
              const w = window.open("", "_blank", "width=900,height=1200");
              if (!w) return toast.error("পপ-আপ ব্লক করা আছে");
              w.document.open(); w.document.write(html); w.document.close();
            }}><Printer className="mr-1 h-4 w-4" /> প্রিন্ট</Button>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            {transactions.length === 0 ? (
              <div className="py-10 text-center text-muted-foreground">এই সময়ে কোনো লেনদেন নেই</div>
            ) : (
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr className="border-b">
                    <th className="py-2">তারিখ</th><th>গ্রাহক</th><th>জোন</th><th>কর্মী</th><th>পেমেন্ট</th><th className="text-right pr-1">পরিমাণ</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((t, i) => (
                    <tr key={`${t.id}-${i}`} className="border-b hover:bg-accent/30">
                      <td className="py-2 text-xs">{t.date}</td>
                      <td><div className="font-medium">{t.name}</div><div className="text-[11px] text-muted-foreground">{t.id} • {t.mobile}</div></td>
                      <td className="text-xs">{t.zone}</td>
                      <td className="text-xs">{t.collector}</td>
                      <td className="text-xs">{t.payOpt}</td>
                      <td className="text-right pr-1 font-semibold text-emerald-600">{bdt(t.amount)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="text-sm font-semibold">
                  <tr className="border-t-2">
                    <td colSpan={5} className="py-2">সর্বমোট</td>
                    <td className="text-right pr-1 text-emerald-600">{bdt(transactions.reduce((s, t) => s + t.amount, 0))}</td>
                  </tr>
                </tfoot>
              </table>
            )}
          </div>
          <DialogFooter className="p-4 border-t">
            <Button variant="outline" onClick={() => setTxOpen(false)}>বন্ধ</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Collector Performance Chart Dialog */}
      <Dialog open={perfOpen} onOpenChange={setPerfOpen}>
        <DialogContent className="max-w-3xl p-0 gap-0">
          <DialogHeader className="p-5 border-b">
            <DialogTitle className="flex items-center gap-2"><BarChart3 className="h-5 w-5 text-primary" /> কর্মী পারফরম্যান্স চার্ট</DialogTitle>
            <DialogDescription>সবুজ = কালেকশন, লাল = বকেয়া</DialogDescription>
          </DialogHeader>
          <div className="p-5">
            <CollectorPerformanceChart
              data={collectorStats.slice(0, 12).map((r) => ({ name: r.collector, paid: r.paid, due: r.due, count: r.count }))}
              height={Math.max(280, Math.min(12, collectorStats.length) * 36)}
            />
          </div>
          <DialogFooter className="p-4 border-t">
            <Button variant="outline" onClick={() => setPerfOpen(false)}>বন্ধ</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Collection Report Dialog */}
      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col p-0 gap-0">
          <DialogHeader className="p-5 border-b">
            <DialogTitle className="flex items-center gap-2"><BarChart3 className="h-5 w-5 text-primary" /> কালেকশন রিপোর্ট</DialogTitle>
            <DialogDescription>কর্মী অনুযায়ী মোট বিল, পরিশোধিত ও বকেয়া।</DialogDescription>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto p-5">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr className="border-b">
                  <th className="py-2">কর্মী</th><th>গ্রাহক</th><th className="text-right">মোট</th>
                  <th className="text-right">পরিশোধিত</th><th className="text-right">বকেয়া</th><th className="text-right pr-1">কালেকশন %</th>
                </tr>
              </thead>
              <tbody>
                {collectionReport.length === 0 ? (
                  <tr><td colSpan={6} className="py-10 text-center text-muted-foreground">তথ্য নেই</td></tr>
                ) : collectionReport.map((r) => {
                  const pct = r.total > 0 ? Math.round((r.paid / r.total) * 100) : 0;
                  return (
                    <tr key={r.collector} className="border-b hover:bg-accent/30">
                      <td className="py-2 font-medium">{r.collector}</td>
                      <td>{r.count.toLocaleString("bn-BD")}</td>
                      <td className="text-right font-semibold">{bdt(r.total)}</td>
                      <td className="text-right text-emerald-600">{bdt(r.paid)}</td>
                      <td className="text-right text-rose-600">{bdt(r.due)}</td>
                      <td className="text-right pr-1">
                        <Badge className={`border-0 ${pct >= 80 ? "bg-emerald-500/15 text-emerald-600" : pct >= 50 ? "bg-amber-500/15 text-amber-600" : "bg-rose-500/15 text-rose-600"}`}>{pct}%</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              {collectionReport.length > 0 && (
                <tfoot className="text-sm font-semibold">
                  <tr className="border-t-2">
                    <td className="py-2">মোট</td>
                    <td>{collectionReport.reduce((s, r) => s + r.count, 0).toLocaleString("bn-BD")}</td>
                    <td className="text-right">{bdt(collectionReport.reduce((s, r) => s + r.total, 0))}</td>
                    <td className="text-right text-emerald-600">{bdt(collectionReport.reduce((s, r) => s + r.paid, 0))}</td>
                    <td className="text-right text-rose-600">{bdt(collectionReport.reduce((s, r) => s + r.due, 0))}</td>
                    <td></td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          <DialogFooter className="p-4 border-t">
            <Button variant="outline" onClick={() => setReportOpen(false)}>বন্ধ</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>

  );
}


function Field({ label, children, full }: { label: string; children: React.ReactNode; full?: boolean }) {
  return (
    <div className={`grid gap-1.5 ${full ? "sm:col-span-2 lg:col-span-4" : ""}`}>
      <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function DetailRow({ l, v, mono }: { l: string; v: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-border/60 py-1.5">
      <span className="text-muted-foreground">{l}</span>
      <span className={`text-right ${mono ? "font-mono text-xs" : "font-medium"}`}>{v || "—"}</span>
    </div>
  );
}

function SectionHeader({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <div className="flex items-center gap-2 rounded-md bg-slate-800 text-white px-3 py-2">
      {icon}
      <div className="text-sm font-semibold">{title}</div>
      <span className="ml-auto text-[11px] opacity-75">* চিহ্নিত ফিল্ড আবশ্যক</span>
    </div>
  );
}

function FilterSelect({ value, onChange, children, icon }: {
  value: string; onChange: (v: string) => void; children: React.ReactNode; icon?: boolean;
}) {
  return (
    <div className="relative">
      {icon && <Filter className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground pointer-events-none" />}
      <select value={value} onChange={(e) => onChange(e.target.value)}
        className={`h-11 rounded-xl border border-input bg-background ${icon ? "pl-9" : "pl-3"} pr-8 text-sm outline-none focus:ring-2 focus:ring-ring min-w-[150px]`}>
        {children}
      </select>
    </div>
  );
}

// ============== Client Profile View ==============
const PROFILE_TABS = [
  { id: "monitor", label: "Live Monitor" },
  { id: "service", label: "Service Information" },
  { id: "network", label: "Network & Product Information" },
  { id: "personal", label: "Personal Information" },
  { id: "bills", label: "Generated & Updated Bill/Invoices" },
  { id: "received", label: "Received Bill History" },
  { id: "complain", label: "Complain History" },
  { id: "remarks", label: "Remarks History" },
  { id: "messages", label: "Message History" },
  { id: "changelog", label: "Customer Change Log" },
  { id: "enablelog", label: "Customer Enable/Disable Log" },
  { id: "sales", label: "Product & Service Sales Invoices" },
];

function ClientProfileView({
  c, onEdit, onDelete, onClose,
}: { c: Customer; onEdit: () => void; onDelete: () => void; onClose: () => void }) {
  const companyInfo = useCompany();
  const [active, setActive] = useState("monitor");
  const [schedOpen, setSchedOpen] = useState<null | "status" | "package">(null);
  const [schedDate, setSchedDate] = useState("");
  const [schedValue, setSchedValue] = useState("");
  const [msgOpen, setMsgOpen] = useState(false);
  const [msgChannel, setMsgChannel] = useState<"sms" | "email">("sms");
  const [msgText, setMsgText] = useState("");
  const [printOpen, setPrintOpen] = useState(false);
  const [printSections, setPrintSections] = useState<string[]>(["personal", "contact", "network", "service"]);
  const [printPaper, setPrintPaper] = useState<"A4" | "Letter">("A4");
  const [printOrient, setPrintOrient] = useState<"portrait" | "landscape">("portrait");

  const logAction = (action: string, detail?: string) =>
    pushDebug({ level: "info", source: "client-profile", message: `${action} · ${c.id} · ${c.name}${detail ? " · " + detail : ""}` });

  const downloadInfo = () => {
    try {
      const rows = [
        ["Section", "Field", "Value"],
        ["Personal", "Client Code", c.id],
        ["Personal", "Name", c.name],
        ["Personal", "Mobile", c.mobile],
        ["Personal", "Email", c.email || ""],
        ["Personal", "Gender", c.gender || ""],
        ["Personal", "Date of Birth", c.dob || ""],
        ["Personal", "Father's Name", c.fatherName || ""],
        ["Personal", "Mother's Name", c.motherName || ""],
        ["Personal", "NID No", c.nidNo || ""],
        ["Personal", "Occupation", c.occupation || ""],
        ["Address", "District", c.district || ""],
        ["Address", "Upazila", c.upazila || ""],
        ["Address", "Present Address", c.presentAddress || ""],
        ["Address", "Permanent Address", c.permanentAddress || ""],
        ["Service", "Package", c.pkg],
        ["Service", "Profile", c.profile || ""],
        ["Service", "Client Type", c.clientType || ""],
        ["Service", "Monthly Bill", c.bill],
        ["Service", "Status", statusMap[c.status].t],
        ["Service", "Joining Date", c.joiningDate || ""],
        ["Service", "Billing Start Month", c.billingStartMonth || ""],
        ["Service", "Expire Date", c.expiry || ""],
        ["Service", "Reference By", c.referenceBy || ""],
        ["Service", "Assigned To", c.assignTo || ""],
        ["Network", "Server", c.server || ""],
        ["Network", "Protocol", c.protocolType || ""],
        ["Network", "Connection Type", c.connectionType || ""],
        ["Network", "Device", c.device || ""],
        ["Network", "Vendor", c.vendor || ""],
        ["Network", "ONU Serial", c.onuSerial || ""],
        ["Network", "IP Address", c.ip || ""],
        ["Network", "MAC Address", c.deviceMac || ""],
        ["Network", "Username / PPPoE", c.username || c.pppoe || ""],
      ];
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(rows);
      ws["!cols"] = [{ wch: 14 }, { wch: 24 }, { wch: 40 }];
      XLSX.utils.book_append_sheet(wb, ws, "Client Info");
      XLSX.writeFile(wb, `client-${c.id}-${c.name}.xlsx`);
      logAction("download-xlsx");
      toast.success(`"${c.name}" এর Excel ডাউনলোড হয়েছে`);
    } catch (e) {
      pushDebug({ level: "error", source: "client-profile", message: `download failed: ${String(e)}` });
      toast.error("ডাউনলোড ব্যর্থ হয়েছে");
    }
  };
  const buildPrintHtml = (opts: { sections: string[]; paperSize: "A4" | "Letter"; orientation: "portrait" | "landscape"; title: string }) => {
    const esc = (v: unknown) => String(v ?? "—").replace(/[&<>]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[m]!));
    const section = (title: string, rows: [string, unknown, string, unknown][]) => `
      <section class="block">
        <h3>${esc(title)}</h3>
        <table>${rows.map(([l1, v1, l2, v2]) => `
          <tr>
            <th>${esc(l1)}</th><td>${esc(v1)}</td>
            <th>${esc(l2)}</th><td>${esc(v2)}</td>
          </tr>`).join("")}
        </table>
      </section>`;
    const yn = (v: unknown) => (v ? "হ্যাঁ" : "না");
    const all: Record<string, string> = {
      personal: section("ব্যক্তিগত তথ্য", [
        ["গ্রাহকের নাম", c.name, "পেশা", c.occupation || ""],
        ["NID / জন্ম সনদ নং", c.nidNo || "", "রেজিস্ট্রেশন ফর্ম নং", c.regFormNo || ""],
        ["লিঙ্গ", c.gender || "", "জন্ম তারিখ", c.dob || ""],
        ["পিতার নাম", c.fatherName || "", "মাতার নাম", c.motherName || ""],
        ["মন্তব্য / বিশেষ নোট", c.remarks || "", "VIP", yn(c.isVip)],
      ]),
      contact: section("যোগাযোগের তথ্য", [
        ["মোবাইল নম্বর", c.mobile, "অন্য ফোন", c.phone2 || ""],
        ["ইমেইল", c.email || "", "জেলা", c.district || ""],
        ["উপজেলা / থানা", c.upazila || "", "জোন", c.zone || ""],
        ["রোড নম্বর", c.roadNo || "", "বাসা নম্বর", c.houseNo || ""],
        ["ম্যাপ Lat", c.mapLat || "", "ম্যাপ Lng", c.mapLng || ""],
        ["Facebook URL", c.facebookUrl || "", "LinkedIn URL", c.linkedinUrl || ""],
        ["বর্তমান ঠিকানা", c.presentAddress || "", "স্থায়ী ঠিকানা", c.permanentAddress || ""],
      ]),
      network: section("নেটওয়ার্ক ও প্রোডাক্ট", [
        ["সার্ভার", c.server || "", "প্রোটোকল টাইপ", c.protocolType || ""],
        ["কানেকশন টাইপ", c.connectionType || "", "সাব জোন", c.subZone || ""],
        ["বক্স", c.box || "", "কেবল (মিটার)", c.cableMeter ?? ""],
        ["ফাইবার কোড", c.fiberCode || "", "কোর সংখ্যা", c.numberOfCore ?? ""],
        ["কোর কালার", c.coreColor || "", "ডিভাইস", c.device || ""],
        ["ডিভাইস MAC / সিরিয়াল", c.deviceMac || "", "ভেন্ডর", c.vendor || ""],
        ["ক্রয়ের তারিখ", c.purchaseDate || "", "ONU সিরিয়াল", c.onuSerial || ""],
        ["IP ঠিকানা", c.ip || "", "PPPoE", c.pppoe || ""],
      ]),
      service: section("সার্ভিস তথ্য", [
        ["প্যাকেজ", c.pkg, "প্রোফাইল", c.profile || ""],
        ["ক্লায়েন্ট টাইপ", c.clientType || "", "স্ট্যাটাস", statusMap[c.status].t],
        ["ইউজারনেম / IP", c.username || c.pppoe || "", "রিমোট অ্যাড্রেস", c.remoteAddress || ""],
        ["জয়েনিং তারিখ", c.joiningDate || "", "মাসিক বিল", "৳" + c.bill],
        ["বিলিং শুরুর মাস", c.billingStartMonth || "", "মেয়াদ শেষ", c.expiry || ""],
        ["রেফারেন্স", c.referenceBy || "", "কানেক্টেড বাই", c.connectedBy || ""],
        ["অ্যাসাইন টু", c.assignTo || "", "অ্যাফিলিয়েটর", c.affiliator || ""],
        ["কর্মীকে SMS", yn(c.sendSmsToEmployee), "শুভেচ্ছা SMS", yn(c.sendGreetingsSms)],
      ]),
    };
    const body = opts.sections.map((k) => all[k] || "").join("");
    const n = opts.sections.length;
    // Auto-fit scale: tighter when more sections are selected
    const fs = n >= 4 ? 9.5 : n === 3 ? 10.5 : n === 2 ? 11.5 : 12;
    const cellPad = n >= 4 ? "2.5px 5px" : n === 3 ? "3.5px 6px" : "4.5px 7px";
    const blockMb = n >= 4 ? 4 : n === 3 ? 6 : 8;
    const h3Pad = n >= 4 ? "3px 8px" : "5px 9px";
    const h3Fs = n >= 4 ? 10.5 : 11.5;
    const profSize = n >= 4 ? 54 : 64;
    const company = {
      name: companyInfo.name,
      address: companyInfo.address,
      phone: companyInfo.phone,
      email: companyInfo.email,
    };
    const developer = "Developed by Lovable — © " + new Date().getFullYear();
    return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(opts.title)}</title>
      <style>
        @page { size: ${opts.paperSize} ${opts.orientation}; margin: 22mm 12mm 18mm; }
        * { box-sizing: border-box; }
        html, body { margin: 0; padding: 0; }
        body { font-family: Arial, "Noto Sans Bengali", sans-serif; color: #0f172a; font-size: ${fs}px; line-height: 1.35; }

        /* Running header (company) / footer (developer + page no) on every printed page */
        .page-header { position: fixed; top: -18mm; left: 0; right: 0; height: 16mm;
          border-bottom: 1.5px solid #1e293b; padding-bottom: 3px;
          display: flex; justify-content: space-between; align-items: flex-start; color: #0f172a; }
        .page-header .co-name { font-size: 14px; font-weight: 700; letter-spacing: .2px; }
        .page-header .co-addr { font-size: 9px; color: #475569; margin-top: 1px; }
        .page-header .co-meta { font-size: 9px; color: #475569; text-align: right; }
        .page-footer { position: fixed; bottom: -14mm; left: 0; right: 0; height: 11mm;
          border-top: 1px solid #cbd5e1; padding-top: 3px;
          display: flex; justify-content: space-between; align-items: center; font-size: 9px; color: #64748b; }
        .page-footer .pnum::after { content: "Page " counter(page) " of " counter(pages); }

        .profile { display: flex; align-items: center; gap: 12px; padding: 0 0 6px;
          border-bottom: 1.5px solid #1e293b; margin-bottom: 8px; }
        .profile img, .profile .ph { width: ${profSize}px; height: ${profSize}px; border-radius: 50%; object-fit: cover; border: 1px solid #cbd5e1; }
        .profile .ph { background: #e2e8f0; display: flex; align-items: center; justify-content: center; font-size: ${profSize / 3}px; color: #64748b; }
        .profile h1 { margin: 0 0 1px; font-size: 15px; }
        .profile .meta div { color: #475569; font-size: ${fs - 0.5}px; }

        .block { page-break-inside: avoid; break-inside: avoid; margin-bottom: ${blockMb}px; }
        h3 { background: #1e293b; color: #fff; padding: ${h3Pad}; margin: ${blockMb}px 0 4px;
          font-size: ${h3Fs}px; border-radius: 3px; letter-spacing: .2px; }
        table { width: 100%; border-collapse: collapse; table-layout: fixed; }
        th, td { border: 1px solid #cbd5e1; padding: ${cellPad}; text-align: left;
          font-size: ${fs}px; vertical-align: top; word-wrap: break-word; overflow-wrap: anywhere; }
        th { background: #f1f5f9; width: 18%; font-weight: 600; color: #334155; }
        td { width: 32%; }
        thead { display: table-header-group; }
        tr { page-break-inside: avoid; break-inside: avoid; }

        @media print { .no-print { display: none !important; } }
      </style></head><body>
      <div class="page-header">
        <div>
          <div class="co-name">${esc(company.name)}</div>
          <div class="co-addr">${esc(company.address)}</div>
        </div>
        <div class="co-meta">
          <div>${esc(company.phone)}</div>
          <div>${esc(company.email)}</div>
        </div>
      </div>
      <div class="page-footer">
        <span>${esc(developer)}</span>
        <span>Printed: ${new Date().toLocaleString()}</span>
        <span class="pnum"></span>
      </div>

      <div class="profile">
        ${c.profilePic ? `<img src="${esc(c.profilePic)}" />` : `<div class="ph">${esc(c.name[0])}</div>`}
        <div class="meta">
          <h1>${esc(c.name)} ${c.isVip ? "🌟" : ""}</h1>
          <div>${esc(c.id)} · ${esc(c.clientType || "Residential")} · ${esc(statusMap[c.status].t)}</div>
          <div>${esc(c.mobile)}${c.email ? " · " + esc(c.email) : ""}</div>
        </div>
      </div>
      ${body}
      <script>window.onload=()=>{setTimeout(()=>{window.print();},300);};</script>
      </body></html>`;
  };

  const doPrint = (opts: { sections: string[]; paperSize: "A4" | "Letter"; orientation: "portrait" | "landscape"; mode: "print" | "pdf" }) => {
    try {
      if (opts.sections.length === 0) return toast.error("কমপক্ষে একটি সেকশন নির্বাচন করুন");
      const html = buildPrintHtml({ ...opts, title: opts.mode === "pdf" ? "Save as PDF" : "Print Profile" });
      const w = window.open("", "_blank", "width=900,height=1200");
      if (!w) { toast.error("পপ-আপ ব্লক করা আছে"); return; }
      w.document.open(); w.document.write(html); w.document.close();
      logAction(opts.mode === "pdf" ? "save-pdf" : "print", opts.sections.join(","));
      if (opts.mode === "pdf") {
        toast.message("প্রিন্ট ডায়ালগে \"Save as PDF\" সিলেক্ট করুন");
      }
      setPrintOpen(false);
    } catch (e) {
      pushDebug({ level: "error", source: "client-profile", message: `print failed: ${String(e)}` });
      toast.error("প্রিন্ট ব্যর্থ");
    }
  };
  const openSched = (kind: "status" | "package") => {
    setSchedDate(""); setSchedValue(kind === "status" ? c.status : c.pkg);
    setSchedOpen(kind);
    logAction(`open-${kind}-scheduler`);
  };
  const saveSched = () => {
    if (!schedDate) return toast.error("তারিখ নির্বাচন করুন");
    try {
      const key = `app.client-sched.${c.id}`;
      const prev = JSON.parse(localStorage.getItem(key) || "[]");
      prev.push({ kind: schedOpen, value: schedValue, date: schedDate, at: new Date().toISOString() });
      localStorage.setItem(key, JSON.stringify(prev));
      logAction(`save-${schedOpen}-scheduler`, `${schedValue} @ ${schedDate}`);
      toast.success(`${schedOpen === "status" ? "স্ট্যাটাস" : "প্যাকেজ"} সিডিউল সংরক্ষিত (${schedDate})`);
      setSchedOpen(null);
    } catch (e) {
      pushDebug({ level: "error", source: "client-profile", message: `scheduler save failed: ${String(e)}` });
      toast.error("সিডিউল সংরক্ষণ ব্যর্থ");
    }
  };
  const sendMsg = () => {
    if (!msgText.trim()) return toast.error("মেসেজ লিখুন");
    if (msgChannel === "email" && !c.email) return toast.error("ইমেইল ঠিকানা নেই");
    try {
      const key = `app.client-msgs.${c.id}`;
      const prev = JSON.parse(localStorage.getItem(key) || "[]");
      prev.push({ channel: msgChannel, text: msgText, at: new Date().toISOString() });
      localStorage.setItem(key, JSON.stringify(prev));
      logAction(`send-${msgChannel}`, msgText.slice(0, 60));
      toast.success(`${msgChannel === "sms" ? "SMS" : "Email"} পাঠানো হয়েছে — ${c.name}`);
      setMsgOpen(false); setMsgText("");
    } catch (e) {
      pushDebug({ level: "error", source: "client-profile", message: `send failed: ${String(e)}` });
      toast.error("মেসেজ পাঠানো ব্যর্থ");
    }
  };
  return (
    <div className="flex h-full max-h-[95vh] flex-col bg-muted/30">
      <div className="flex items-center justify-between border-b bg-card px-5 py-3">
        <div className="flex items-center gap-2">
          <UserIcon className="h-5 w-5 text-muted-foreground" />
          <div className="text-base font-semibold">Profile</div>
          <div className="text-xs text-muted-foreground">Client Profile</div>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span>Client</span><ChevronRight className="h-3 w-3" />
          <span>Client list</span><ChevronRight className="h-3 w-3" />
          <span className="text-foreground font-medium">Profile</span>
        </div>
      </div>

      <div className="grid flex-1 gap-4 overflow-y-auto p-4 lg:grid-cols-[300px_1fr]">
        <div className="space-y-3">
          <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
            <div className="h-20 bg-slate-800" />
            <div className="-mt-12 flex flex-col items-center px-4 pb-5">
              <div className="grid h-24 w-24 place-items-center overflow-hidden rounded-full border-4 border-card bg-muted">
                {c.profilePic ? (
                  <img src={c.profilePic} alt={c.name} className="h-full w-full object-cover" />
                ) : (
                  <UserIcon className="h-12 w-12 text-muted-foreground" />
                )}
              </div>
              <div className="mt-3 text-lg font-semibold">{c.name}</div>
              <div className="text-xs text-muted-foreground">{c.clientType || "Residential"}</div>
              {c.email && <div className="text-xs text-muted-foreground mt-0.5">{c.email}</div>}
            </div>
            <div className="border-t text-sm">
              <InfoRow label="Client Code" value={c.id} />
              <InfoRow label="Client ID/IP" value={c.username || c.pppoe || "—"} />
              <InfoRow label="Billing Status" value={statusMap[c.status].t} />
              <InfoRow label="Mikrotik Status" value={
                <span className={`inline-flex h-5 w-9 items-center rounded-full p-0.5 ${c.status === "active" ? "bg-emerald-500" : "bg-muted-foreground/30"}`}>
                  <span className={`h-4 w-4 rounded-full bg-white transition ${c.status === "active" ? "translate-x-4" : ""}`} />
                </span>
              } />
              <InfoRow label="Creation Date" value={c.joiningDate || "—"} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <ProfileBtn icon={<Edit className="h-3.5 w-3.5" />} label="Update Information" onClick={onEdit} />
            <ProfileBtn icon={<CalendarClock className="h-3.5 w-3.5" />} label="Status Scheduler" onClick={() => openSched("status")} />
            <ProfileBtn icon={<Mail className="h-3.5 w-3.5" />} label="Send Email/Message" onClick={() => setMsgOpen(true)} />
            <ProfileBtn icon={<PackageIcon className="h-3.5 w-3.5" />} label="Package Scheduler" onClick={() => openSched("package")} />
          </div>
          <ProfileBtn icon={<FileDown className="h-3.5 w-3.5" />} label="Download Information" full onClick={downloadInfo} />
          <ProfileBtn icon={<Printer className="h-3.5 w-3.5" />} label="Print / PDF" full onClick={() => setPrintOpen(true)} />
          <ProfileBtn icon={<ArrowLeft className="h-3.5 w-3.5" />} label="Go To Client List" full onClick={onClose} />
          <ProfileBtn icon={<Power className="h-3.5 w-3.5" />} label="Delete Client" full danger onClick={onDelete} />
        </div>

        <div className="rounded-xl border bg-card shadow-sm">
          <div className="flex flex-wrap gap-x-5 gap-y-1 border-b px-4 pt-3">
            {PROFILE_TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setActive(t.id)}
                className={`pb-2 text-sm transition-colors ${active === t.id
                  ? "border-b-2 border-primary font-semibold text-foreground"
                  : "text-muted-foreground hover:text-foreground"}`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="space-y-4 p-4">
            {active === "monitor" && (
              <ClientLiveMonitor client={c} />
            )}

            {active === "service" && <>
              <PanelHeader title="Internet Service Information" />
              <DataGrid rows={[
                ["Package", c.pkg, "Joining Date", c.joiningDate || "—"],
                ["Profile", c.profile || "—", "Client Type", c.clientType || "—"],
                ["Billing Start Month", c.billingStartMonth || "—", "Username/IP", c.username || c.pppoe || "—"],
                ["Expire Date", c.expiry || "—", "Password", c.password ? "••••••" : "—"],
                ["Monthly Bill", bdt(c.bill), "Balance Due", bdt(0)],
                ["Reference By", c.referenceBy || "—", "Connection Setup By", c.connectedBy || "—"],
                ["Assigned To Employees", c.assignTo || "—", "Last Log Out", "—"],
              ]} />
              <PanelHeader title="Installation Charge Information" />
              <DataGrid rows={[
                ["Charge Created On", c.joiningDate || "—", "Installation Fee", bdt(0)],
                ["Paid Amount", bdt(0), "Due Amount", bdt(0)],
                ["Payment Method", "—", "Payment Date", "—"],
                ["Received By", "—", "", ""],
              ]} />
            </>}

            {active === "network" && <>
              <PanelHeader title="Network & Product Information" />
              <DataGrid rows={[
                ["Server", c.server || "—", "Protocol", c.protocolType || "—"],
                ["Connection Type", c.connectionType || "—", "Device", c.device || "—"],
                ["Vendor", c.vendor || "—", "ONU Serial", c.onuSerial || "—"],
                ["IP Address", c.ip || "—", "MAC Address", c.deviceMac || "—"],
                ["Remote Address", c.remoteAddress || "—", "PPPoE", c.pppoe || "—"],
              ]} />
            </>}

            {active === "personal" && <>
              <PanelHeader title="Personal Information" />
              <DataGrid rows={[
                ["Name", c.name, "Mobile", c.mobile],
                ["Email", c.email || "—", "Gender", c.gender || "—"],
                ["Date of Birth", c.dob || "—", "Occupation", c.occupation || "—"],
                ["Father's Name", c.fatherName || "—", "Mother's Name", c.motherName || "—"],
                ["NID No", c.nidNo || "—", "Reg. Form No", c.regFormNo || "—"],
                ["District", c.district || "—", "Upazila", c.upazila || "—"],
                ["Present Address", c.presentAddress || "—", "Permanent Address", c.permanentAddress || "—"],
              ]} />
            </>}

            {active !== "monitor" && active !== "service" && active !== "network" && active !== "personal" && (
              <div className="grid place-items-center py-16 text-sm text-muted-foreground">
                কোনো রেকর্ড পাওয়া যায়নি
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Scheduler Dialog */}
      <Dialog open={!!schedOpen} onOpenChange={(o) => !o && setSchedOpen(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarClock className="h-5 w-5 text-primary" />
              {schedOpen === "status" ? "স্ট্যাটাস সিডিউল" : "প্যাকেজ সিডিউল"}
            </DialogTitle>
            <DialogDescription>{c.name} ({c.id}) এর জন্য পরিবর্তন সিডিউল করুন।</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Field label={schedOpen === "status" ? "নতুন স্ট্যাটাস" : "নতুন প্যাকেজ"}>
              {schedOpen === "status" ? (
                <Select value={schedValue} onValueChange={setSchedValue}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">সক্রিয়</SelectItem>
                    <SelectItem value="pending">পেন্ডিং</SelectItem>
                    <SelectItem value="suspended">সাসপেন্ড</SelectItem>
                    <SelectItem value="expired">মেয়াদ শেষ</SelectItem>
                  </SelectContent>
                </Select>
              ) : (
                <Select value={schedValue} onValueChange={setSchedValue}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{packages.map((p) => <SelectItem key={p.id} value={p.name}>{p.name}</SelectItem>)}</SelectContent>
                </Select>
              )}
            </Field>
            <Field label="কার্যকর হওয়ার তারিখ *">
              <Input type="date" value={schedDate} onChange={(e) => setSchedDate(e.target.value)} />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSchedOpen(null)}>বাতিল</Button>
            <Button onClick={saveSched} className="gradient-brand text-white"><Save className="h-4 w-4 mr-1.5" /> সংরক্ষণ</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Send Message Dialog */}
      <Dialog open={msgOpen} onOpenChange={setMsgOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Mail className="h-5 w-5 text-primary" /> মেসেজ পাঠান</DialogTitle>
            <DialogDescription>প্রাপক: {c.name} — {msgChannel === "sms" ? c.mobile : (c.email || "ইমেইল নেই")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="flex gap-2">
              <Button size="sm" variant={msgChannel === "sms" ? "default" : "outline"} onClick={() => setMsgChannel("sms")}>SMS</Button>
              <Button size="sm" variant={msgChannel === "email" ? "default" : "outline"} onClick={() => setMsgChannel("email")} disabled={!c.email}>Email</Button>
            </div>
            <Field label="মেসেজ">
              <Textarea rows={5} value={msgText} onChange={(e) => setMsgText(e.target.value)} placeholder="আপনার মেসেজ লিখুন..." />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMsgOpen(false)}>বাতিল</Button>
            <Button onClick={sendMsg} className="gradient-brand text-white"><Mail className="h-4 w-4 mr-1.5" /> পাঠান</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Print / PDF Options Dialog */}
      <Dialog open={printOpen} onOpenChange={setPrintOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Printer className="h-5 w-5 text-primary" /> প্রিন্ট অপশন</DialogTitle>
            <DialogDescription>সেকশন, পেজ সাইজ ও অরিয়েন্টেশন বেছে নিন।</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label className="text-xs uppercase text-muted-foreground">সেকশন সিলেক্ট</Label>
              <div className="mt-2 grid grid-cols-1 gap-1.5">
                {[
                  { id: "personal", label: "ব্যক্তিগত তথ্য" },
                  { id: "contact", label: "যোগাযোগের তথ্য" },
                  { id: "network", label: "নেটওয়ার্ক ও প্রোডাক্ট" },
                  { id: "service", label: "সার্ভিস তথ্য" },
                ].map((s) => {
                  const checked = printSections.includes(s.id);
                  return (
                    <label key={s.id} className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm cursor-pointer hover:bg-accent/40">
                      <Checkbox checked={checked} onCheckedChange={(v) => setPrintSections((p) =>
                        v ? [...new Set([...p, s.id])] : p.filter((x) => x !== s.id))} />
                      {s.label}
                    </label>
                  );
                })}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="পেপার সাইজ">
                <Select value={printPaper} onValueChange={(v) => setPrintPaper(v as "A4" | "Letter")}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="A4">A4</SelectItem>
                    <SelectItem value="Letter">Letter</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="অরিয়েন্টেশন">
                <Select value={printOrient} onValueChange={(v) => setPrintOrient(v as "portrait" | "landscape")}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="portrait">Portrait</SelectItem>
                    <SelectItem value="landscape">Landscape</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <div className="rounded-md border bg-muted/40 px-3 py-2 text-[11px] text-muted-foreground">
              হেডার-ফুটারে নাম, ক্লায়েন্ট আইডি, তারিখ ও <b>Page X of Y</b> অটো বসবে।
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setPrintOpen(false)}>বাতিল</Button>
            <Button variant="secondary" className="gap-1.5" onClick={() => doPrint({ sections: printSections, paperSize: printPaper, orientation: printOrient, mode: "pdf" })}>
              <FileDown className="h-4 w-4" /> PDF সেভ
            </Button>
            <Button className="gap-1.5 gradient-brand text-white" onClick={() => doPrint({ sections: printSections, paperSize: printPaper, orientation: printOrient, mode: "print" })}>
              <Printer className="h-4 w-4" /> প্রিন্ট
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between border-b px-4 py-2 last:border-b-0">
      <span className="text-xs text-muted-foreground">{label}:</span>
      <span className="text-sm font-medium">{value}</span>
    </div>
  );
}

function ProfileBtn({ icon, label, onClick, full, danger }: {
  icon: React.ReactNode; label: string; onClick?: () => void; full?: boolean; danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium shadow-sm transition-colors
        ${danger ? "border-destructive/40 bg-destructive text-destructive-foreground hover:bg-destructive/90"
          : "border-slate-700 bg-slate-800 text-white hover:bg-slate-700"}
        ${full ? "w-full" : ""}`}
    >
      {icon}{label}
    </button>
  );
}

function PanelHeader({ title }: { title: string }) {
  return (
    <div className="rounded-md bg-slate-800 px-3 py-2 text-sm font-semibold text-white">{title}</div>
  );
}

function DataGrid({ rows }: { rows: [string, React.ReactNode, string, React.ReactNode][] }) {
  return (
    <div className="overflow-hidden rounded-md border">
      {rows.map(([l1, v1, l2, v2], i) => (
        <div key={i} className={`grid grid-cols-1 md:grid-cols-2 ${i % 2 ? "bg-muted/40" : "bg-card"}`}>
          <Cell label={l1} value={v1} />
          {l2 ? <Cell label={l2} value={v2} /> : <div />}
        </div>
      ))}
    </div>
  );
}

function Cell({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[1fr_12px_1fr] items-center gap-2 px-4 py-2.5 text-sm md:border-r last:md:border-r-0">
      <span className="text-right text-muted-foreground">{label}</span>
      <span className="text-muted-foreground">:</span>
      <span className="font-medium">{value || "—"}</span>
    </div>
  );
}

function SumRow({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone: "violet" | "emerald" | "rose" | "amber" }) {
  const toneMap: Record<string, string> = {
    violet: "bg-violet-500/15 text-violet-600",
    emerald: "bg-emerald-500/15 text-emerald-600",
    rose: "bg-rose-500/15 text-rose-600",
    amber: "bg-amber-500/15 text-amber-600",
  };
  return (
    <div className="flex items-center justify-between rounded-xl border border-border bg-accent/20 px-3 py-2">
      <div>
        <div className="text-xs text-muted-foreground">{label}</div>
        {sub && <div className="text-[10px] text-muted-foreground/80">{sub}</div>}
      </div>
      <span className={`rounded-lg px-2.5 py-1 text-sm font-bold ${toneMap[tone]}`}>{value}</span>
    </div>
  );
}
