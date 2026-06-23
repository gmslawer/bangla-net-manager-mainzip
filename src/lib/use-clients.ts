import { useSyncExternalStore } from "react";
import { customers as SEED, type Customer } from "./isp-data";

const KEY = "app.clients.v1";
const EVT = "clients:change";

let cache: { raw: string | null; value: Customer[] } = { raw: "__init__", value: SEED };

function read(): Customer[] {
  if (typeof window === "undefined") return SEED;
  const raw = window.localStorage.getItem(KEY);
  if (raw === cache.raw) return cache.value;
  let value: Customer[] = SEED;
  if (raw) {
    try { value = JSON.parse(raw) as Customer[]; } catch { value = SEED; }
  }
  cache = { raw, value };
  return value;
}
function write(v: Customer[]) {
  if (typeof window === "undefined") return;
  const raw = JSON.stringify(v);
  window.localStorage.setItem(KEY, raw);
  cache = { raw, value: v };
  window.dispatchEvent(new Event(EVT));
}
function subscribe(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  const h = () => cb();
  window.addEventListener(EVT, h);
  window.addEventListener("storage", h);
  return () => {
    window.removeEventListener(EVT, h);
    window.removeEventListener("storage", h);
  };
}

export function useClients(): Customer[] {
  return useSyncExternalStore(subscribe, read, () => SEED);
}

function nextId(all: Customer[]): string {
  const max = all.reduce((m, c) => {
    const n = Number(c.id.replace(/[^0-9]/g, "")) || 0;
    return n > m ? n : m;
  }, 999);
  return `MS-${max + 1}`;
}

export function addClient(c: Omit<Customer, "id">): Customer {
  const all = read();
  const created: Customer = { ...c, id: nextId(all) };
  write([created, ...all]);
  return created;
}
export function updateClient(id: string, patch: Partial<Customer>) {
  const all = read();
  write(all.map((c) => (c.id === id ? { ...c, ...patch } : c)));
}
export function deleteClient(id: string) {
  write(read().filter((c) => c.id !== id));
}
export type { Customer };
