import { useSyncExternalStore } from "react";

export type AclRole = { id: number; name: string; users: number; perms: string[] };

const ROLES_KEY = "acl.roles.v1";
const CURRENT_KEY = "acl.currentRoleId.v1";
const EVT = "acl:change";

const DEFAULT_ROLES: AclRole[] = [
  { id: 1, name: "Super Admin", users: 1, perms: ["all"] },
  {
    id: 2, name: "Accountant", users: 3,
    perms: ["billing", "income", "expense", "daily-account", "accounting", "report"],
  },
  {
    id: 3, name: "Support", users: 5,
    perms: ["client", "support", "sms", "task"],
  },
  {
    id: 4, name: "Technician", users: 8,
    perms: ["mikrotik", "olt", "onu", "network", "task"],
  },
  {
    id: 5, name: "Collector", users: 6,
    perms: ["billing", "client"],
  },
  {
    id: 6, name: "Reseller", users: 4,
    perms: ["client", "packages", "billing", "report", "sales"],
  },
];

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new Event(EVT));
  } catch {
    // ignore
  }
}

// Cached snapshots — useSyncExternalStore requires referentially stable values
// between renders unless the underlying data actually changed.
let rolesCache: { raw: string | null; value: AclRole[] } = { raw: "__init__", value: DEFAULT_ROLES };
let currentIdCache: { raw: string | null; value: number } = { raw: "__init__", value: 1 };

export function getRoles(): AclRole[] {
  if (typeof window === "undefined") return DEFAULT_ROLES;
  const raw = window.localStorage.getItem(ROLES_KEY);
  if (raw === rolesCache.raw) return rolesCache.value;
  let value: AclRole[] = DEFAULT_ROLES;
  if (raw) {
    try { value = JSON.parse(raw) as AclRole[]; } catch { value = DEFAULT_ROLES; }
  }
  rolesCache = { raw, value };
  return value;
}
export function setRoles(roles: AclRole[]) {
  write(ROLES_KEY, roles);
}
export function getCurrentRoleId(): number {
  if (typeof window === "undefined") return 1;
  const raw = window.localStorage.getItem(CURRENT_KEY);
  if (raw === currentIdCache.raw) return currentIdCache.value;
  let value = 1;
  if (raw) {
    try { value = JSON.parse(raw) as number; } catch { value = 1; }
  }
  currentIdCache = { raw, value };
  return value;
}
export function setCurrentRoleId(id: number) {
  write(CURRENT_KEY, id);
}

function subscribe(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  const handler = () => cb();
  window.addEventListener(EVT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(EVT, handler);
    window.removeEventListener("storage", handler);
  };
}

export function useRoles(): AclRole[] {
  return useSyncExternalStore(subscribe, getRoles, () => DEFAULT_ROLES);
}
export function useCurrentRoleId(): number {
  return useSyncExternalStore(subscribe, getCurrentRoleId, () => 1);
}
export function useCurrentRole(): AclRole {
  const roles = useRoles();
  const id = useCurrentRoleId();
  return roles.find((r) => r.id === id) ?? roles[0] ?? DEFAULT_ROLES[0];
}
export function useHasPerm() {
  const role = useCurrentRole();
  return (perm?: string) => {
    if (!perm) return true;
    if (role.perms.includes("all")) return true;
    return role.perms.includes(perm);
  };
}
