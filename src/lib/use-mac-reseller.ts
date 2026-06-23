import { useSyncExternalStore } from "react";

// ───── Types ─────────────────────────────────────────────────────────────────

export type MacBinding = {
  id: string;
  mac: string;
  clientName: string;
  resellerId: number;
  zone: string;
  pkg: string;
  bandwidthDown: number;
  bandwidthUp: number;
  status: "active" | "suspended" | "expired";
  createdAt: string;
  // Extended billing fields
  mobile?: string;
  paymentBill?: number;
  overdueBill?: number;
  paymentOption?: string;
  collectionAgent?: string;
  expiry?: string;
  nextBilling?: string;
};

export type Recharge = {
  id: string;
  resellerId: number;
  amount: number;
  month: string;
  paidAt: string;
  note: string;
  status: "paid" | "due" | "partial";
};

export type CommissionConfig = {
  resellerId: number;
  rate: number;
};

// ───── Seed Data ──────────────────────────────────────────────────────────────

const RESELLER_NAMES: Record<number, string> = { 5: "Hasan Reseller", 6: "Bashir Reseller" };

const MAC_SEED: MacBinding[] = [
  {
    id: "MB-001", mac: "AA:BB:CC:11:22:33", clientName: "আব্দুর রহিম",
    resellerId: 5, zone: "মিরপুর", pkg: "স্টার্টার ৫", bandwidthDown: 5, bandwidthUp: 5,
    status: "active", createdAt: "2025-01-10",
    mobile: "01710000000", paymentBill: 0, overdueBill: 400,
    paymentOption: "রেকর্ড", collectionAgent: "জামাল উদ্দিন",
    expiry: "2026-12-05", nextBilling: "2026-12-05",
  },
  {
    id: "MB-002", mac: "AA:BB:CC:44:55:66", clientName: "মোঃ করিম উদ্দিন",
    resellerId: 5, zone: "ধানমন্ডি", pkg: "হোম ১০", bandwidthDown: 10, bandwidthUp: 10,
    status: "active", createdAt: "2025-02-01",
    mobile: "01810000013", paymentBill: 360, overdueBill: 240,
    paymentOption: "নগদ", collectionAgent: "করিম শেখ",
    expiry: "2026-12-06", nextBilling: "2026-12-06",
  },
  {
    id: "MB-003", mac: "11:22:33:AA:BB:CC", clientName: "ফারজানা আক্তার",
    resellerId: 5, zone: "মোহাম্মদপুর", pkg: "প্রো ৫০", bandwidthDown: 50, bandwidthUp: 50,
    status: "active", createdAt: "2025-03-20",
    mobile: "01910000026", paymentBill: 900, overdueBill: 0,
    paymentOption: "ব্যাংক", collectionAgent: "সোহেল রানা",
    expiry: "2026-12-07", nextBilling: "2026-12-07",
  },
  {
    id: "MB-004", mac: "11:22:33:DD:EE:FF", clientName: "তানভীর হোসেন",
    resellerId: 5, zone: "গুলশান", pkg: "হোম ১০", bandwidthDown: 10, bandwidthUp: 10,
    status: "expired", createdAt: "2025-04-01",
    mobile: "01611000039", paymentBill: 0, overdueBill: 600,
    paymentOption: "রেকর্ড", collectionAgent: "জামাল উদ্দিন",
    expiry: "2026-11-01", nextBilling: "2026-12-01",
  },
  {
    id: "MB-005", mac: "BB:22:CC:33:DD:44", clientName: "রাশেদুল ইসলাম",
    resellerId: 5, zone: "উত্তরা", pkg: "স্টার্টার ৫", bandwidthDown: 5, bandwidthUp: 5,
    status: "active", createdAt: "2025-05-11",
    mobile: "01712000052", paymentBill: 400, overdueBill: 0,
    paymentOption: "বিকাশ", collectionAgent: "করিম শেখ",
    expiry: "2026-12-10", nextBilling: "2026-12-10",
  },
  {
    id: "MB-006", mac: "DD:EE:FF:11:22:33", clientName: "নাফিসা ইসলাম",
    resellerId: 6, zone: "ধানমন্ডি", pkg: "ফ্যামিলি ২০", bandwidthDown: 20, bandwidthUp: 20,
    status: "active", createdAt: "2025-02-14",
    mobile: "01813000065", paymentBill: 900, overdueBill: 0,
    paymentOption: "ব্যাংক", collectionAgent: "সোহেল রানা",
    expiry: "2026-12-08", nextBilling: "2026-12-08",
  },
  {
    id: "MB-007", mac: "DD:EE:FF:44:55:66", clientName: "রিয়াদ হাসান",
    resellerId: 6, zone: "বনানী", pkg: "হোম ১০", bandwidthDown: 10, bandwidthUp: 10,
    status: "suspended", createdAt: "2025-03-05",
    mobile: "01914000078", paymentBill: 0, overdueBill: 600,
    paymentOption: "রেকর্ড", collectionAgent: "জামাল উদ্দিন",
    expiry: "2026-11-05", nextBilling: "2026-12-05",
  },
  {
    id: "MB-008", mac: "FF:44:EE:55:DD:66", clientName: "মাহমুদা খাতুন",
    resellerId: 6, zone: "উত্তরা", pkg: "বিজনেস ১০০", bandwidthDown: 100, bandwidthUp: 100,
    status: "active", createdAt: "2025-05-02",
    mobile: "01615000091", paymentBill: 3000, overdueBill: 0,
    paymentOption: "ব্যাংক", collectionAgent: "করিম শেখ",
    expiry: "2026-12-15", nextBilling: "2026-12-15",
  },
  {
    id: "MB-009", mac: "AA:11:BB:22:CC:33", clientName: "শাহরিয়ার কবির",
    resellerId: 6, zone: "মিরপুর", pkg: "স্টার্টার ৫", bandwidthDown: 5, bandwidthUp: 5,
    status: "active", createdAt: "2025-04-15",
    mobile: "01716000104", paymentBill: 400, overdueBill: 0,
    paymentOption: "নগদ", collectionAgent: "সোহেল রানা",
    expiry: "2026-12-12", nextBilling: "2026-12-12",
  },
  {
    id: "MB-010", mac: "CC:33:AA:11:BB:22", clientName: "সাবিনা ইয়াসমিন",
    resellerId: 5, zone: "মিরপুর", pkg: "হোম ১০", bandwidthDown: 10, bandwidthUp: 10,
    status: "active", createdAt: "2025-06-01",
    mobile: "01817000117", paymentBill: 600, overdueBill: 0,
    paymentOption: "বিকাশ", collectionAgent: "জামাল উদ্দিন",
    expiry: "2026-12-20", nextBilling: "2026-12-20",
  },
];

const RECHARGE_SEED: Recharge[] = [
  { id: "RC-001", resellerId: 5, amount: 12000, month: "2025-05", paidAt: "2025-05-02", note: "মে মাসের রিচার্জ", status: "paid" },
  { id: "RC-002", resellerId: 6, amount: 8500, month: "2025-05", paidAt: "2025-05-03", note: "মে মাসের রিচার্জ", status: "paid" },
  { id: "RC-003", resellerId: 5, amount: 13500, month: "2025-06", paidAt: "2025-06-01", note: "জুন মাসের রিচার্জ", status: "paid" },
  { id: "RC-004", resellerId: 6, amount: 9000, month: "2025-06", paidAt: "", note: "জুন মাসের রিচার্জ", status: "due" },
  { id: "RC-005", resellerId: 5, amount: 14000, month: "2025-07", paidAt: "2025-07-01", note: "জুলাই মাসের রিচার্জ", status: "partial" },
];

const COMMISSION_SEED: CommissionConfig[] = [
  { resellerId: 5, rate: 10 },
  { resellerId: 6, rate: 8 },
];

// ───── Store factory ──────────────────────────────────────────────────────────

function makeStore<T>(key: string, seed: T[], evt: string) {
  let cache: { raw: string | null; value: T[] } = { raw: "__init__", value: seed };

  function read(): T[] {
    if (typeof window === "undefined") return seed;
    const raw = window.localStorage.getItem(key);
    if (raw === cache.raw) return cache.value;
    let value: T[] = seed;
    if (raw) { try { value = JSON.parse(raw) as T[]; } catch { value = seed; } }
    cache = { raw, value };
    return value;
  }
  function write(v: T[]) {
    if (typeof window === "undefined") return;
    const raw = JSON.stringify(v);
    window.localStorage.setItem(key, raw);
    cache = { raw, value: v };
    window.dispatchEvent(new Event(evt));
  }
  function subscribe(cb: () => void) {
    if (typeof window === "undefined") return () => {};
    const h = () => cb();
    window.addEventListener(evt, h);
    window.addEventListener("storage", h);
    return () => { window.removeEventListener(evt, h); window.removeEventListener("storage", h); };
  }
  return { read, write, subscribe, seed };
}

// ───── MAC Bindings store ─────────────────────────────────────────────────────

const macStore = makeStore<MacBinding>("app.mac-bindings.v2", MAC_SEED, "mac-bindings:change");

export function useMacBindings() {
  return useSyncExternalStore(macStore.subscribe, macStore.read, () => MAC_SEED);
}
function nextMacId(all: MacBinding[]) {
  const max = all.reduce((m, r) => Math.max(m, Number(r.id.replace(/\D/g, "")) || 0), 0);
  return `MB-${String(max + 1).padStart(3, "0")}`;
}
export function addMacBinding(b: Omit<MacBinding, "id" | "createdAt">) {
  const all = macStore.read();
  macStore.write([{ ...b, id: nextMacId(all), createdAt: new Date().toISOString().slice(0, 10) }, ...all]);
}
export function updateMacBinding(id: string, patch: Partial<MacBinding>) {
  macStore.write(macStore.read().map((b) => (b.id === id ? { ...b, ...patch } : b)));
}
export function deleteMacBinding(id: string) {
  macStore.write(macStore.read().filter((b) => b.id !== id));
}

// ───── Recharges store ────────────────────────────────────────────────────────

const rechargeStore = makeStore<Recharge>("app.recharges.v1", RECHARGE_SEED, "recharges:change");

export function useRecharges() {
  return useSyncExternalStore(rechargeStore.subscribe, rechargeStore.read, () => RECHARGE_SEED);
}
function nextRechargeId(all: Recharge[]) {
  const max = all.reduce((m, r) => Math.max(m, Number(r.id.replace(/\D/g, "")) || 0), 0);
  return `RC-${String(max + 1).padStart(3, "0")}`;
}
export function addRecharge(r: Omit<Recharge, "id">) {
  const all = rechargeStore.read();
  rechargeStore.write([{ ...r, id: nextRechargeId(all) }, ...all]);
}
export function updateRecharge(id: string, patch: Partial<Recharge>) {
  rechargeStore.write(rechargeStore.read().map((r) => (r.id === id ? { ...r, ...patch } : r)));
}
export function deleteRecharge(id: string) {
  rechargeStore.write(rechargeStore.read().filter((r) => r.id !== id));
}

// ───── Commission config store ────────────────────────────────────────────────

const commStore = makeStore<CommissionConfig>("app.commission-config.v1", COMMISSION_SEED, "commission:change");

export function useCommissionConfigs() {
  return useSyncExternalStore(commStore.subscribe, commStore.read, () => COMMISSION_SEED);
}
export function upsertCommissionConfig(resellerId: number, rate: number) {
  const all = commStore.read();
  const exists = all.find((c) => c.resellerId === resellerId);
  if (exists) commStore.write(all.map((c) => (c.resellerId === resellerId ? { ...c, rate } : c)));
  else commStore.write([...all, { resellerId, rate }]);
}

// ───── Helper ─────────────────────────────────────────────────────────────────

export { RESELLER_NAMES };
