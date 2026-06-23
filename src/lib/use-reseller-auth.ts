import { useSyncExternalStore } from "react";

// ── Session shape ─────────────────────────────────────────────────────────────
export type ResellerSession = {
  id: number;
  name: string;
  email: string;
  username: string;
  phone: string;
};

const SESSION_KEY = "reseller_session";
const PASS_KEY = "reseller_passwords";
const USERS_KEY = "app.users.v1";
export const DEFAULT_PASS = "password";

// ── Read users from localStorage (same key as use-users.ts) ──────────────────
type AppUser = { id: number; name: string; username: string; email: string; phone: string; isReseller: boolean; status: string };
const DEFAULTS: AppUser[] = [
  { id: 5, name: "Hasan Reseller", username: "hasan", email: "hasan@reseller.com", phone: "01744-444444", isReseller: true, status: "active" },
  { id: 6, name: "Bashir Reseller", username: "bashir", email: "bashir@reseller.com", phone: "01755-555555", isReseller: true, status: "active" },
];
function getUsers(): AppUser[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    return raw ? (JSON.parse(raw) as AppUser[]) : DEFAULTS;
  } catch { return DEFAULTS; }
}

// ── Password store ────────────────────────────────────────────────────────────
function getPasswords(): Record<number, string> {
  try {
    const raw = localStorage.getItem(PASS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}
export function getResellerPassword(id: number): string {
  return getPasswords()[id] ?? DEFAULT_PASS;
}
export function setResellerPassword(id: number, pass: string) {
  const map = getPasswords();
  map[id] = pass;
  localStorage.setItem(PASS_KEY, JSON.stringify(map));
}

// ── Session helpers ───────────────────────────────────────────────────────────
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());

let sessionCache: { raw: string | null; value: ResellerSession | null } = { raw: "__init__", value: null };

function readSession(): ResellerSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw === sessionCache.raw) return sessionCache.value;
    const value = raw ? (JSON.parse(raw) as ResellerSession) : null;
    sessionCache = { raw, value };
    return value;
  } catch { return null; }
}
function writeSession(s: ResellerSession | null) {
  if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
  else localStorage.removeItem(SESSION_KEY);
  notify();
}
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  window.addEventListener("storage", fn);
  return () => { listeners.delete(fn); window.removeEventListener("storage", fn); };
};

export function useResellerSession(): ResellerSession | null {
  return useSyncExternalStore(subscribe, readSession, () => null);
}

// ── Login / logout ────────────────────────────────────────────────────────────
export function resellerLogin(emailOrUsername: string, password: string): "ok" | "not_found" | "wrong_pass" | "inactive" {
  const user = getUsers().find(
    (u) => u.isReseller && (
      u.email.toLowerCase() === emailOrUsername.toLowerCase() ||
      u.username.toLowerCase() === emailOrUsername.toLowerCase()
    )
  );
  if (!user) return "not_found";
  if (user.status === "inactive") return "inactive";
  if (password !== getResellerPassword(user.id)) return "wrong_pass";
  writeSession({ id: user.id, name: user.name, email: user.email, username: user.username, phone: user.phone });
  return "ok";
}
export function resellerLogout() {
  writeSession(null);
}
