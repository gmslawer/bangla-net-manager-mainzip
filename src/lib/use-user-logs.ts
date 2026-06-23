import { useMemo, useSyncExternalStore } from "react";

export type UserLogAction = "create" | "update" | "delete" | "activate" | "deactivate";

export type UserLog = {
  id: number;
  userId: number;
  userName: string;
  action: UserLogAction;
  detail?: string;
  by: string;
  at: string; // ISO
};

const KEY = "app.user-logs.v1";
const EVT = "user-logs:change";

const EMPTY: UserLog[] = [];
let cache: UserLog[] = EMPTY;
let cacheRaw: string | null = null;

function read(): UserLog[] {
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw === cacheRaw) return cache;
    cacheRaw = raw;
    cache = raw ? (JSON.parse(raw) as UserLog[]) : EMPTY;
    return cache;
  } catch { return EMPTY; }
}
function write(v: UserLog[]) {
  if (typeof window === "undefined") return;
  const raw = JSON.stringify(v);
  window.localStorage.setItem(KEY, raw);
  cacheRaw = raw;
  cache = v;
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

export function useUserLogs(userId?: number): UserLog[] {
  const all = useSyncExternalStore(subscribe, read, () => EMPTY);
  return useMemo(() => (userId == null ? all : all.filter((l) => l.userId === userId)), [all, userId]);
}

export function logUserAction(entry: Omit<UserLog, "id" | "at" | "by"> & { by?: string }) {
  const all = read();
  const id = (all.reduce((m, x) => Math.max(m, x.id), 0) || 0) + 1;
  const next: UserLog = {
    id,
    at: new Date().toISOString(),
    by: entry.by ?? "admin",
    userId: entry.userId,
    userName: entry.userName,
    action: entry.action,
    detail: entry.detail,
  };
  write([next, ...all].slice(0, 500));
}
