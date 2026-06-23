import { useSyncExternalStore } from "react";

export type DebugLevel = "error" | "warn" | "info" | "network";
export type DebugEntry = {
  id: number;
  level: DebugLevel;
  at: number;
  source: string;
  message: string;
  detail?: string;
};

const MAX = 200;
let entries: DebugEntry[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
let installed = false;

function emit() { listeners.forEach((l) => l()); }

export function pushDebug(e: Omit<DebugEntry, "id" | "at">) {
  entries = [{ ...e, id: nextId++, at: Date.now() }, ...entries].slice(0, MAX);
  emit();
}
export function clearDebug() { entries = []; emit(); }
function subscribe(cb: () => void) { listeners.add(cb); return () => { listeners.delete(cb); }; }
function getSnapshot() { return entries; }
const EMPTY: DebugEntry[] = [];
export function useDebugEntries() {
  return useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
}

function fmt(args: unknown[]): string {
  return args.map((a) => {
    if (a instanceof Error) return `${a.name}: ${a.message}`;
    if (typeof a === "string") return a;
    try { return JSON.stringify(a); } catch { return String(a); }
  }).join(" ");
}

export function installDebugCapture() {
  if (installed || typeof window === "undefined") return;
  installed = true;

  // ---- Infinite render-loop detector (rate-limit console.error) ----
  let errorBurstCount = 0;
  let errorBurstStart = Date.now();
  let loopWarned = false;

  const origErr = console.error.bind(console);
  const origWarn = console.warn.bind(console);
  console.error = (...args: unknown[]) => {
    const now = Date.now();
    if (now - errorBurstStart > 1000) {
      errorBurstStart = now;
      errorBurstCount = 0;
      loopWarned = false;
    }
    errorBurstCount++;
    if (errorBurstCount > 50) {
      if (!loopWarned) {
        loopWarned = true;
        pushDebug({
          level: "error",
          source: "loop-detector",
          message: "Possible infinite render loop detected (>50 console.error/sec). Suppressing further logs.",
        });
      }
      return; // drop to prevent runaway
    }
    pushDebug({ level: "error", source: "console.error", message: fmt(args).slice(0, 400) });
    origErr(...args);
  };
  console.warn = (...args: unknown[]) => {
    pushDebug({ level: "warn", source: "console.warn", message: fmt(args).slice(0, 400) });
    origWarn(...args);
  };

  window.addEventListener("error", (e) => {
    pushDebug({
      level: "error",
      source: "window.error",
      message: e.message || "Uncaught error",
      detail: e.filename ? `${e.filename}:${e.lineno}:${e.colno}` : undefined,
    });
  });
  window.addEventListener("unhandledrejection", (e) => {
    const r = (e as PromiseRejectionEvent).reason;
    const msg = r instanceof Error ? `${r.name}: ${r.message}` : typeof r === "string" ? r : JSON.stringify(r);
    pushDebug({ level: "error", source: "unhandledrejection", message: msg.slice(0, 400) });
  });

  // ---- Network capture via fetch wrapper ----
  const origFetch = window.fetch.bind(window);
  window.fetch = async (...args: Parameters<typeof fetch>) => {
    const start = Date.now();
    const url = typeof args[0] === "string" ? args[0] : (args[0] as Request).url;
    const method = ((args[1] as RequestInit | undefined)?.method ?? (args[0] as Request).method ?? "GET").toUpperCase();
    try {
      const res = await origFetch(...args);
      const ms = Date.now() - start;
      if (!res.ok) {
        pushDebug({
          level: "network",
          source: `${method} ${res.status}`,
          message: url,
          detail: `${res.statusText} · ${ms}ms`,
        });
      } else if (ms > 2000) {
        pushDebug({
          level: "warn",
          source: `${method} slow`,
          message: url,
          detail: `${ms}ms`,
        });
      }
      return res;
    } catch (err) {
      pushDebug({
        level: "network",
        source: `${method} FAIL`,
        message: url,
        detail: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  };

  // ---- Performance monitoring: long tasks (>100ms) ----
  if ("PerformanceObserver" in window) {
    try {
      const po = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.duration > 100) {
            pushDebug({
              level: "warn",
              source: "long-task",
              message: `${Math.round(entry.duration)}ms task blocked the main thread`,
              detail: entry.name,
            });
          }
        }
      });
      po.observe({ type: "longtask", buffered: true });
    } catch {
      // longtask not supported in this browser
    }
  }

  // ---- Cross-tab cache invalidation marker ----
  window.addEventListener("storage", (e) => {
    if (e.key && e.key.startsWith("app.")) {
      pushDebug({
        level: "info",
        source: "storage-sync",
        message: `Cross-tab update: ${e.key}`,
      });
    }
  });
}
