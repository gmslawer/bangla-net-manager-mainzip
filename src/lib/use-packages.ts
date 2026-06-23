import { useSyncExternalStore } from "react";
import { packages as PKG_STATIC } from "@/lib/isp-data";

// ───── Types ──────────────────────────────────────────────────────────────────

export type Pkg = {
  id: string;
  name: string;
  down: number;
  up: number;
  price: number;
  setup: number;
  popular?: boolean;
  color: string;
};

/** Per-reseller: which packages are enabled + optional custom price overrides */
export type ResellerPkgConfig = {
  resellerId: number;
  /** empty = all packages allowed */
  pkgIds: string[];
  /** pkgId → custom price (overrides pkg.price for this reseller) */
  customPrices: Record<string, number>;
};

/** Admin records a commission payment to a reseller for a specific month */
export type CommissionPayment = {
  id: string;
  resellerId: number;
  /** "YYYY-MM" */
  month: string;
  amount: number;
  paidAt: string;
  note: string;
  status: "paid" | "due" | "partial";
};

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
  return { read, write, subscribe };
}

// ───── Packages store ─────────────────────────────────────────────────────────

const PKG_SEED: Pkg[] = PKG_STATIC.map((p) => ({
  id: p.id, name: p.name, down: p.down, up: p.up,
  price: p.price, setup: p.setup, popular: p.popular, color: p.color,
}));

const pkgStore = makeStore<Pkg>("app.packages.v1", PKG_SEED, "packages:change");

export function usePackages() {
  return useSyncExternalStore(pkgStore.subscribe, pkgStore.read, () => PKG_SEED);
}
function nextPkgId(all: Pkg[]) {
  const max = all.reduce((m, p) => Math.max(m, Number(p.id.replace(/\D/g, "")) || 0), 0);
  return `P-${String(max + 1).padStart(3, "0")}`;
}
export function addPkg(p: Omit<Pkg, "id">) {
  const all = pkgStore.read();
  pkgStore.write([...all, { ...p, id: nextPkgId(all) }]);
}
export function updatePkg(id: string, patch: Partial<Pkg>) {
  pkgStore.write(pkgStore.read().map((p) => (p.id === id ? { ...p, ...patch } : p)));
}
export function deletePkg(id: string) {
  pkgStore.write(pkgStore.read().filter((p) => p.id !== id));
}

// ───── Reseller package config store ─────────────────────────────────────────

const rpcStore = makeStore<ResellerPkgConfig>("app.reseller-pkg-config.v1", [], "reseller-pkg:change");

export function useResellerPkgConfigs() {
  return useSyncExternalStore(rpcStore.subscribe, rpcStore.read, () => [] as ResellerPkgConfig[]);
}
export function getResellerPkgConfig(resellerId: number): ResellerPkgConfig {
  return rpcStore.read().find((c) => c.resellerId === resellerId) ?? { resellerId, pkgIds: [], customPrices: {} };
}
export function upsertResellerPkgConfig(resellerId: number, patch: Partial<Omit<ResellerPkgConfig, "resellerId">>) {
  const all = rpcStore.read();
  const idx = all.findIndex((c) => c.resellerId === resellerId);
  if (idx >= 0) {
    const updated = [...all];
    updated[idx] = { ...updated[idx], ...patch };
    rpcStore.write(updated);
  } else {
    rpcStore.write([...all, { resellerId, pkgIds: [], customPrices: {}, ...patch }]);
  }
}

/** Returns packages visible to a reseller, with custom prices applied */
export function getEffectivePkgs(allPkgs: Pkg[], config: ResellerPkgConfig): Pkg[] {
  const base = config.pkgIds.length === 0 ? allPkgs : allPkgs.filter((p) => config.pkgIds.includes(p.id));
  return base.map((p) => ({ ...p, price: config.customPrices[p.id] ?? p.price }));
}

// ───── Commission payments store ──────────────────────────────────────────────

const cpStore = makeStore<CommissionPayment>("app.commission-payments.v1", [], "comm-pay:change");

export function useCommissionPayments() {
  return useSyncExternalStore(cpStore.subscribe, cpStore.read, () => [] as CommissionPayment[]);
}
function nextCpId(all: CommissionPayment[]) {
  const max = all.reduce((m, p) => Math.max(m, Number(p.id.replace(/\D/g, "")) || 0), 0);
  return `CP-${String(max + 1).padStart(3, "0")}`;
}
export function addCommissionPayment(p: Omit<CommissionPayment, "id">) {
  const all = cpStore.read();
  cpStore.write([...all, { ...p, id: nextCpId(all) }]);
}
export function updateCommissionPayment(id: string, patch: Partial<CommissionPayment>) {
  cpStore.write(cpStore.read().map((p) => (p.id === id ? { ...p, ...patch } : p)));
}
export function deleteCommissionPayment(id: string) {
  cpStore.write(cpStore.read().filter((p) => p.id !== id));
}
