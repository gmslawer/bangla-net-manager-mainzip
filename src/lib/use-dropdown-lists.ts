import { useEffect, useState } from "react";

export type ListKey =
  | "districts"
  | "upazilas"
  | "zones"
  | "subZones"
  | "servers"
  | "protocols"
  | "connectionTypes"
  | "devices"
  | "vendors"
  | "clientTypes"
  | "profiles"
  | "boxes"
  | "fiberCodes"
  | "coreColors"
  | "references"
  | "employees"
  | "affiliators";

export const listMeta: { key: ListKey; bn: string; en: string; clientField: string | string[] }[] = [
  { key: "districts", bn: "জেলা", en: "Districts", clientField: "district" },
  { key: "upazilas", bn: "উপজেলা", en: "Upazilas", clientField: "upazila" },
  { key: "zones", bn: "জোন", en: "Zones", clientField: "zone" },
  { key: "subZones", bn: "সাব-জোন", en: "Sub Zones", clientField: "subZone" },
  { key: "servers", bn: "সার্ভার", en: "Servers", clientField: "server" },
  { key: "protocols", bn: "প্রোটোকল", en: "Protocols", clientField: "protocolType" },
  { key: "connectionTypes", bn: "কানেকশন টাইপ", en: "Connection Types", clientField: "connectionType" },
  { key: "devices", bn: "ডিভাইস", en: "Devices", clientField: "device" },
  { key: "vendors", bn: "ভেন্ডর", en: "Vendors", clientField: "vendor" },
  { key: "clientTypes", bn: "ক্লায়েন্ট টাইপ", en: "Client Types", clientField: "clientType" },
  { key: "profiles", bn: "প্রোফাইল", en: "Profiles", clientField: "profile" },
  { key: "boxes", bn: "বক্স", en: "Boxes", clientField: "box" },
  { key: "fiberCodes", bn: "ফাইবার কোড", en: "Fiber Codes", clientField: "fiberCode" },
  { key: "coreColors", bn: "কোর কালার", en: "Core Colors", clientField: "coreColor" },
  { key: "references", bn: "রেফারেন্স", en: "References", clientField: "referenceBy" },
  { key: "employees", bn: "কর্মী", en: "Employees", clientField: ["connectedBy", "assignTo"] },
  { key: "affiliators", bn: "অ্যাফিলিয়েটর", en: "Affiliators", clientField: "affiliator" },
];

export const defaultLists: Record<ListKey, string[]> = {
  districts: ["ঢাকা", "চট্টগ্রাম", "রাজশাহী", "খুলনা", "বরিশাল", "সিলেট", "রংপুর", "ময়মনসিংহ"],
  upazilas: ["মিরপুর", "ধানমন্ডি", "উত্তরা", "বনানী", "গুলশান", "মোহাম্মদপুর", "যাত্রাবাড়ী", "তেজগাঁও"],
  zones: ["মিরপুর", "ধানমন্ডি", "উত্তরা", "মোহাম্মদপুর", "বনানী", "গুলশান", "যাত্রাবাড়ী"],
  subZones: ["সেকশন-১", "সেকশন-২", "সেকশন-৩"],
  servers: ["MikroTik Core-01", "MikroTik Edge-02", "MikroTik Edge-03"],
  protocols: ["PPPoE", "Static IP", "DHCP", "Hotspot"],
  connectionTypes: ["Fiber", "Copper", "Wireless"],
  devices: ["ONU VSOL", "ONU HSGQ", "ONU BDCOM", "Router TP-Link", "Router MikroTik"],
  vendors: ["VSOL", "HSGQ", "BDCOM", "Huawei", "TP-Link"],
  clientTypes: ["Residential", "Corporate", "Hotspot", "Reseller"],
  profiles: ["5M", "10M", "20M", "50M", "100M"],
  boxes: ["Box-A1", "Box-A2", "Box-B1"],
  fiberCodes: ["FC-001", "FC-002", "FC-003"],
  coreColors: ["নীল", "কমলা", "সবুজ", "বাদামী", "ধূসর", "সাদা", "লাল", "কালো", "হলুদ", "বেগুনী", "গোলাপী", "আকাশী"],
  references: [],
  employees: [],
  affiliators: [],
};

const STORAGE_KEY = "dropdown-lists-v1";
const HISTORY_KEY = "dropdown-lists-history-v1";
const EVENT = "dropdown-lists-updated";
const HISTORY_EVENT = "dropdown-lists-history-updated";
const MAX_HISTORY = 200;

export type HistoryAction = "add" | "remove" | "update" | "reset" | "import";
export type HistoryEntry = {
  ts: number;
  key: ListKey;
  action: HistoryAction;
  before?: string;
  after?: string;
  count?: number;
  /** Snapshot of the list BEFORE this action — enables revert. */
  snapshot?: string[];
};

function loadAll(): Record<ListKey, string[]> {
  if (typeof window === "undefined") return { ...defaultLists };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...defaultLists };
    const parsed = JSON.parse(raw) as Partial<Record<ListKey, string[]>>;
    const out = { ...defaultLists };
    for (const k of Object.keys(defaultLists) as ListKey[]) {
      if (Array.isArray(parsed[k])) out[k] = parsed[k] as string[];
    }
    return out;
  } catch {
    return { ...defaultLists };
  }
}

function saveAll(data: Record<ListKey, string[]>) {
  if (typeof window === "undefined") return;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch {}
  window.dispatchEvent(new Event(EVENT));
}

function loadHistory(): HistoryEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? (JSON.parse(raw) as HistoryEntry[]) : [];
  } catch {
    return [];
  }
}

function logHistory(entry: HistoryEntry) {
  if (typeof window === "undefined") return;
  const h = loadHistory();
  h.unshift(entry);
  const trimmed = h.slice(0, MAX_HISTORY);
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed)); } catch {}
  window.dispatchEvent(new Event(HISTORY_EVENT));
}

function removeHistoryAt(ts: number) {
  if (typeof window === "undefined") return;
  const h = loadHistory().filter((e) => e.ts !== ts);
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(h)); } catch {}
  window.dispatchEvent(new Event(HISTORY_EVENT));
}

export function clearHistory() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(HISTORY_KEY);
  window.dispatchEvent(new Event(HISTORY_EVENT));
}

export function useDropdownLists(): Record<ListKey, string[]> {
  const [data, setData] = useState<Record<ListKey, string[]>>(() => ({ ...defaultLists }));
  useEffect(() => {
    setData(loadAll());
    const refresh = () => setData(loadAll());
    window.addEventListener(EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  return data;
}

export function useHydrated(): boolean {
  const [h, setH] = useState(false);
  useEffect(() => { setH(true); }, []);
  return h;
}

export function useDropdownList(key: ListKey): string[] {
  const all = useDropdownLists();
  return all[key];
}

export function useHistory(): HistoryEntry[] {
  const [h, setH] = useState<HistoryEntry[]>([]);
  useEffect(() => {
    setH(loadHistory());
    const refresh = () => setH(loadHistory());
    window.addEventListener(HISTORY_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(HISTORY_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  return h;
}

export function addListItem(key: ListKey, value: string) {
  const v = value.trim();
  if (!v) return;
  const all = loadAll();
  if (all[key].includes(v)) return;
  all[key] = [...all[key], v];
  saveAll(all);
  logHistory({ ts: Date.now(), key, action: "add", after: v });
}

export function removeListItem(key: ListKey, value: string) {
  const all = loadAll();
  all[key] = all[key].filter((x) => x !== value);
  saveAll(all);
  logHistory({ ts: Date.now(), key, action: "remove", before: value });
}

export function updateListItem(key: ListKey, oldValue: string, newValue: string) {
  const v = newValue.trim();
  if (!v) return;
  const all = loadAll();
  all[key] = all[key].map((x) => (x === oldValue ? v : x));
  saveAll(all);
  logHistory({ ts: Date.now(), key, action: "update", before: oldValue, after: v });
}

export function resetList(key: ListKey) {
  const all = loadAll();
  all[key] = [...defaultLists[key]];
  saveAll(all);
  logHistory({ ts: Date.now(), key, action: "reset", count: all[key].length });
}

export function importListItems(key: ListKey, values: string[], replace = false) {
  const cleaned = Array.from(new Set(values.map((v) => v.trim()).filter(Boolean)));
  if (cleaned.length === 0) return 0;
  const all = loadAll();
  const snapshot = [...all[key]];
  const existing = replace ? [] : all[key];
  const merged = Array.from(new Set([...existing, ...cleaned]));
  const added = merged.length - existing.length;
  all[key] = merged;
  saveAll(all);
  logHistory({ ts: Date.now(), key, action: "import", count: added, snapshot });
  return added;
}

/** Revert an import by restoring the snapshot captured at import time. */
export function revertImport(entry: HistoryEntry): boolean {
  if (entry.action !== "import" || !entry.snapshot) return false;
  const all = loadAll();
  all[entry.key] = [...entry.snapshot];
  saveAll(all);
  removeHistoryAt(entry.ts);
  return true;
}
