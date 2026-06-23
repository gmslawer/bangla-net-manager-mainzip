---
name: useSyncExternalStore snapshot stability
description: React throws an Error (shown as {}) when getSnapshot returns different object references on consecutive calls within a render cycle.
---

## Rule
Every `useSyncExternalStore(subscribe, getSnapshot, serverSnapshot)` call must return the **same object reference** from `getSnapshot` when the underlying data has not changed.

**Why:** React 19 (and React 18 concurrent mode) calls `getSnapshot` multiple times per render using `Object.is` to detect changes. If `JSON.parse()` or `new Object()` is called on every invocation, each call returns a new reference — React detects this as a "snapshot changed between consecutive calls" and throws an Error. The Error shows as `{}` in console because Error properties (message, stack) are non-enumerable and `JSON.stringify(error) === "{}"`, while `error instanceof Error === true`.

**How to apply:** Cache the last `raw` string and `value` object. Return the cached value when `raw` hasn't changed:
```typescript
let cache = { raw: "__init__", value: defaultValue };
function getSnapshot() {
  const raw = localStorage.getItem(key);
  if (raw === cache.raw) return cache.value;  // same reference
  const value = raw ? JSON.parse(raw) : defaultValue;
  cache = { raw, value };
  return value;
}
```
This pattern is already in `makeStore` in `use-mac-reseller.ts`. It was missing in `readSession` in `use-reseller-auth.ts` — that was the root cause of the `{}` crash on the reseller dashboard.
