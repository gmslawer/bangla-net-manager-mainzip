import { useSyncExternalStore } from "react";

export type ClientMeta = {
  nextBilling?: string;
  tempExtendUntil?: string;
  lastPaid?: number;
  lastPaidDate?: string;
  lastCollector?: string;
  lastPayOpt?: string;
  paymentStatus?: "paid" | "due" | "partial";
};

const KEY = "app.client-meta.v1";
const EVT = "client-meta:change";

const EMPTY: Record<string, ClientMeta> = {};
let cache: Record<string, ClientMeta> | null = null;

function read(): Record<string, ClientMeta> {
  if (typeof window === "undefined") return EMPTY;
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    cache = raw ? (JSON.parse(raw) as Record<string, ClientMeta>) : {};
  } catch {
    cache = {};
  }
  return cache!;
}
function write(v: Record<string, ClientMeta>) {
  if (typeof window === "undefined") return;
  cache = v;
  try { window.localStorage.setItem(KEY, JSON.stringify(v)); } catch {}
  window.dispatchEvent(new Event(EVT));
}
function subscribe(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  const h = () => { cache = null; cb(); };
  window.addEventListener(EVT, h);
  window.addEventListener("storage", h);
  return () => {
    window.removeEventListener(EVT, h);
    window.removeEventListener("storage", h);
  };
}

export function useClientMeta(): Record<string, ClientMeta> {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function setClientMeta(id: string, patch: Partial<ClientMeta>) {
  const all = read();
  all[id] = { ...(all[id] ?? {}), ...patch };
  write(all);
}

export function clearClientMeta(id: string) {
  const all = read();
  delete all[id];
  write(all);
}
