import { useSyncExternalStore } from "react";
import { logUserAction } from "./use-user-logs";

export type AppUser = {
  id: number;
  name: string;
  username: string;
  email: string;
  phone: string;
  roleId: number;
  isReseller: boolean;
  status: "active" | "inactive";
  createdAt: string;
};

const KEY = "app.users.v1";
const EVT = "users:change";

const DEFAULTS: AppUser[] = [
  { id: 1, name: "Admin User", username: "admin", email: "admin@mysoftbd.net", phone: "01717-366366", roleId: 1, isReseller: false, status: "active", createdAt: "2024-01-01" },
  { id: 2, name: "Rahim Accountant", username: "rahim", email: "rahim@mysoftbd.net", phone: "01711-111111", roleId: 2, isReseller: false, status: "active", createdAt: "2024-02-10" },
  { id: 3, name: "Karim Support", username: "karim", email: "karim@mysoftbd.net", phone: "01722-222222", roleId: 3, isReseller: false, status: "active", createdAt: "2024-03-05" },
  { id: 4, name: "Jamil Tech", username: "jamil", email: "jamil@mysoftbd.net", phone: "01733-333333", roleId: 4, isReseller: false, status: "active", createdAt: "2024-04-12" },
  { id: 5, name: "Hasan Reseller", username: "hasan", email: "hasan@reseller.com", phone: "01744-444444", roleId: 6, isReseller: true, status: "active", createdAt: "2024-05-20" },
  { id: 6, name: "Bashir Reseller", username: "bashir", email: "bashir@reseller.com", phone: "01755-555555", roleId: 6, isReseller: true, status: "active", createdAt: "2024-06-01" },
];

let cache: { raw: string | null; value: AppUser[] } = { raw: "__init__", value: DEFAULTS };
function read(): AppUser[] {
  if (typeof window === "undefined") return DEFAULTS;
  const raw = window.localStorage.getItem(KEY);
  if (raw === cache.raw) return cache.value;
  let value: AppUser[] = DEFAULTS;
  if (raw) {
    try { value = JSON.parse(raw) as AppUser[]; } catch { value = DEFAULTS; }
  }
  cache = { raw, value };
  return value;
}
function write(v: AppUser[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, JSON.stringify(v));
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

export function useUsers(): AppUser[] {
  return useSyncExternalStore(subscribe, read, () => DEFAULTS);
}
export function setUsers(v: AppUser[]) {
  write(v);
}
export function addUser(u: Omit<AppUser, "id" | "createdAt">) {
  const all = read();
  const id = (all.reduce((m, x) => Math.max(m, x.id), 0) || 0) + 1;
  const created: AppUser = { ...u, id, createdAt: new Date().toISOString().slice(0, 10) };
  write([...all, created]);
  logUserAction({ userId: id, userName: created.name, action: "create", detail: `@${created.username}` });
}
export function updateUser(id: number, patch: Partial<AppUser>) {
  const all = read();
  const prev = all.find((u) => u.id === id);
  if (!prev) return;
  const next = { ...prev, ...patch };
  write(all.map((u) => (u.id === id ? next : u)));
  if (patch.status && patch.status !== prev.status && Object.keys(patch).length === 1) {
    logUserAction({
      userId: id, userName: next.name,
      action: patch.status === "active" ? "activate" : "deactivate",
    });
    return;
  }
  const changed: string[] = [];
  (Object.keys(patch) as (keyof AppUser)[]).forEach((k) => {
    if ((prev as any)[k] !== (next as any)[k]) changed.push(String(k));
  });
  logUserAction({
    userId: id, userName: next.name, action: "update",
    detail: changed.length ? `${changed.join(", ")}` : undefined,
  });
}
export function deleteUser(id: number, deletedBy?: string) {
  const all = read();
  const prev = all.find((u) => u.id === id);
  write(all.filter((u) => u.id !== id));
  if (prev) logUserAction({ userId: id, userName: prev.name, action: "delete", by: deletedBy ?? "admin", detail: `@${prev.username}` });
}
