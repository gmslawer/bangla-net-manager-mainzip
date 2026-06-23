import { useSyncExternalStore } from "react";

// ───── Types ──────────────────────────────────────────────────────────────────

export type Provider = {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  bandwidth: number;
  unit: "Mbps" | "Gbps";
  status: "active" | "inactive";
  joinedAt: string;
};

export type Contract = {
  id: string;
  providerId: string;
  title: string;
  bandwidth: number;
  unit: "Mbps" | "Gbps";
  monthlyRate: number;
  startDate: string;
  endDate: string;
  autoRenew: boolean;
  status: "active" | "expired" | "cancelled";
  notes: string;
};

export type MonthlyExpense = {
  id: string;
  contractId: string;
  providerId: string;
  month: string;
  amount: number;
  paidAt: string;
  status: "paid" | "due" | "partial";
  invoice: string;
  note: string;
};

export type Invoice = {
  id: string;
  providerId: string;
  contractId: string;
  month: string;
  amount: number;
  tax: number;
  total: number;
  issuedAt: string;
  dueDate: string;
  status: "paid" | "unpaid" | "overdue";
};

export type UsageRecord = {
  month: string;
  avgDown: number;
  avgUp: number;
  peakDown: number;
  peakUp: number;
  providerId: string;
};

// ───── Seed Data ──────────────────────────────────────────────────────────────

const PROVIDER_SEED: Provider[] = [
  { id: "PV-001", name: "Summit Communications Ltd.", contactPerson: "আহমেদ ফারুক", phone: "01700-111222", email: "faruk@summit.com.bd", address: "মতিঝিল, ঢাকা", bandwidth: 1, unit: "Gbps", status: "active", joinedAt: "2023-01-15" },
  { id: "PV-002", name: "Fiber At Home Ltd.", contactPerson: "তানজিলা বেগম", phone: "01800-333444", email: "tanzila@fah.com.bd", address: "গুলশান, ঢাকা", bandwidth: 500, unit: "Mbps", status: "active", joinedAt: "2023-06-01" },
  { id: "PV-003", name: "Ranks Telecom", contactPerson: "রকিবুল হাসান", phone: "01900-555666", email: "rakibul@ranks.bd", address: "বনানী, ঢাকা", bandwidth: 200, unit: "Mbps", status: "inactive", joinedAt: "2022-11-10" },
];

const CONTRACT_SEED: Contract[] = [
  { id: "CT-001", providerId: "PV-001", title: "১ Gbps ডেডিকেটেড লাইন", bandwidth: 1, unit: "Gbps", monthlyRate: 85000, startDate: "2024-01-01", endDate: "2024-12-31", autoRenew: true, status: "active", notes: "বার্ষিক চুক্তি, ১০% ছাড়" },
  { id: "CT-002", providerId: "PV-002", title: "৫০০ Mbps শেয়ার্ড", bandwidth: 500, unit: "Mbps", monthlyRate: 42000, startDate: "2024-06-01", endDate: "2025-05-31", autoRenew: false, status: "active", notes: "ব্যাকআপ লিংক" },
  { id: "CT-003", providerId: "PV-003", title: "২০০ Mbps ব্যাকআপ", bandwidth: 200, unit: "Mbps", monthlyRate: 18000, startDate: "2023-01-01", endDate: "2023-12-31", autoRenew: false, status: "expired", notes: "মেয়াদ শেষ" },
];

const EXPENSE_SEED: MonthlyExpense[] = [
  { id: "EX-001", contractId: "CT-001", providerId: "PV-001", month: "2025-03", amount: 85000, paidAt: "2025-03-03", status: "paid", invoice: "INV-2025-031", note: "মার্চ পেমেন্ট" },
  { id: "EX-002", contractId: "CT-002", providerId: "PV-002", month: "2025-03", amount: 42000, paidAt: "2025-03-05", status: "paid", invoice: "INV-2025-032", note: "" },
  { id: "EX-003", contractId: "CT-001", providerId: "PV-001", month: "2025-04", amount: 85000, paidAt: "2025-04-02", status: "paid", invoice: "INV-2025-041", note: "এপ্রিল পেমেন্ট" },
  { id: "EX-004", contractId: "CT-002", providerId: "PV-002", month: "2025-04", amount: 42000, paidAt: "2025-04-04", status: "paid", invoice: "INV-2025-042", note: "" },
  { id: "EX-005", contractId: "CT-001", providerId: "PV-001", month: "2025-05", amount: 85000, paidAt: "2025-05-01", status: "paid", invoice: "INV-2025-051", note: "" },
  { id: "EX-006", contractId: "CT-002", providerId: "PV-002", month: "2025-05", amount: 42000, paidAt: "", status: "due", invoice: "INV-2025-052", note: "বকেয়া" },
  { id: "EX-007", contractId: "CT-001", providerId: "PV-001", month: "2025-06", amount: 85000, paidAt: "2025-06-02", status: "paid", invoice: "INV-2025-061", note: "" },
  { id: "EX-008", contractId: "CT-002", providerId: "PV-002", month: "2025-06", amount: 42000, paidAt: "", status: "due", invoice: "INV-2025-062", note: "" },
];

const INVOICE_SEED: Invoice[] = [
  { id: "INV-2025-031", providerId: "PV-001", contractId: "CT-001", month: "2025-03", amount: 85000, tax: 12750, total: 97750, issuedAt: "2025-03-01", dueDate: "2025-03-10", status: "paid" },
  { id: "INV-2025-032", providerId: "PV-002", contractId: "CT-002", month: "2025-03", amount: 42000, tax: 6300, total: 48300, issuedAt: "2025-03-01", dueDate: "2025-03-10", status: "paid" },
  { id: "INV-2025-041", providerId: "PV-001", contractId: "CT-001", month: "2025-04", amount: 85000, tax: 12750, total: 97750, issuedAt: "2025-04-01", dueDate: "2025-04-10", status: "paid" },
  { id: "INV-2025-042", providerId: "PV-002", contractId: "CT-002", month: "2025-04", amount: 42000, tax: 6300, total: 48300, issuedAt: "2025-04-01", dueDate: "2025-04-10", status: "paid" },
  { id: "INV-2025-051", providerId: "PV-001", contractId: "CT-001", month: "2025-05", amount: 85000, tax: 12750, total: 97750, issuedAt: "2025-05-01", dueDate: "2025-05-10", status: "paid" },
  { id: "INV-2025-052", providerId: "PV-002", contractId: "CT-002", month: "2025-05", amount: 42000, tax: 6300, total: 48300, issuedAt: "2025-05-01", dueDate: "2025-05-10", status: "unpaid" },
  { id: "INV-2025-061", providerId: "PV-001", contractId: "CT-001", month: "2025-06", amount: 85000, tax: 12750, total: 97750, issuedAt: "2025-06-01", dueDate: "2025-06-10", status: "paid" },
  { id: "INV-2025-062", providerId: "PV-002", contractId: "CT-002", month: "2025-06", amount: 42000, tax: 6300, total: 48300, issuedAt: "2025-06-01", dueDate: "2025-06-10", status: "overdue" },
];

const USAGE_SEED: UsageRecord[] = [
  { month: "2025-01", avgDown: 620, avgUp: 540, peakDown: 980, peakUp: 860, providerId: "PV-001" },
  { month: "2025-02", avgDown: 680, avgUp: 590, peakDown: 1010, peakUp: 900, providerId: "PV-001" },
  { month: "2025-03", avgDown: 720, avgUp: 640, peakDown: 1024, peakUp: 940, providerId: "PV-001" },
  { month: "2025-04", avgDown: 750, avgUp: 660, peakDown: 1024, peakUp: 960, providerId: "PV-001" },
  { month: "2025-05", avgDown: 800, avgUp: 700, peakDown: 1024, peakUp: 1000, providerId: "PV-001" },
  { month: "2025-06", avgDown: 850, avgUp: 740, peakDown: 1024, peakUp: 1024, providerId: "PV-001" },
];

// ───── Generic localStorage store factory ─────────────────────────────────────

function makeStore<T>(key: string, seed: T[]) {
  const getSnapshot = (): T[] => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return seed;
      return JSON.parse(raw) as T[];
    } catch { return seed; }
  };

  const listeners = new Set<() => void>();
  const subscribe = (fn: () => void) => { listeners.add(fn); return () => listeners.delete(fn); };
  const notify = () => listeners.forEach((fn) => fn());

  const set = (items: T[]) => {
    localStorage.setItem(key, JSON.stringify(items));
    notify();
  };

  return { subscribe, getSnapshot, set };
}

const providerStore = makeStore<Provider>("bwbuy_providers", PROVIDER_SEED);
const contractStore = makeStore<Contract>("bwbuy_contracts", CONTRACT_SEED);
const expenseStore = makeStore<MonthlyExpense>("bwbuy_expenses", EXPENSE_SEED);
const invoiceStore = makeStore<Invoice>("bwbuy_invoices", INVOICE_SEED);
const usageStore = makeStore<UsageRecord>("bwbuy_usage", USAGE_SEED);

// ───── Hooks ──────────────────────────────────────────────────────────────────

export const useProviders = () => useSyncExternalStore(providerStore.subscribe, providerStore.getSnapshot);
export const useContracts = () => useSyncExternalStore(contractStore.subscribe, contractStore.getSnapshot);
export const useExpenses = () => useSyncExternalStore(expenseStore.subscribe, expenseStore.getSnapshot);
export const useInvoices = () => useSyncExternalStore(invoiceStore.subscribe, invoiceStore.getSnapshot);
export const useUsageRecords = () => useSyncExternalStore(usageStore.subscribe, usageStore.getSnapshot);

// ───── Mutations ──────────────────────────────────────────────────────────────

const uid = (prefix: string) => `${prefix}-${Date.now().toString(36).toUpperCase()}`;

// Providers
export const addProvider = (p: Omit<Provider, "id">) => {
  const items = providerStore.getSnapshot();
  providerStore.set([...items, { ...p, id: uid("PV") }]);
};
export const updateProvider = (updated: Provider) => {
  providerStore.set(providerStore.getSnapshot().map((p) => p.id === updated.id ? updated : p));
};
export const deleteProvider = (id: string) => {
  providerStore.set(providerStore.getSnapshot().filter((p) => p.id !== id));
};

// Contracts
export const addContract = (c: Omit<Contract, "id">) => {
  contractStore.set([...contractStore.getSnapshot(), { ...c, id: uid("CT") }]);
};
export const updateContract = (updated: Contract) => {
  contractStore.set(contractStore.getSnapshot().map((c) => c.id === updated.id ? updated : c));
};
export const deleteContract = (id: string) => {
  contractStore.set(contractStore.getSnapshot().filter((c) => c.id !== id));
};

// Expenses
export const addExpense = (e: Omit<MonthlyExpense, "id">) => {
  expenseStore.set([...expenseStore.getSnapshot(), { ...e, id: uid("EX") }]);
};
export const updateExpense = (updated: MonthlyExpense) => {
  expenseStore.set(expenseStore.getSnapshot().map((e) => e.id === updated.id ? updated : e));
};
export const deleteExpense = (id: string) => {
  expenseStore.set(expenseStore.getSnapshot().filter((e) => e.id !== id));
};

// Invoices
export const updateInvoice = (updated: Invoice) => {
  invoiceStore.set(invoiceStore.getSnapshot().map((inv) => inv.id === updated.id ? updated : inv));
};

// Contract auto-renew toggle
export const toggleAutoRenew = (id: string) => {
  contractStore.set(contractStore.getSnapshot().map((c) => c.id === id ? { ...c, autoRenew: !c.autoRenew } : c));
};
