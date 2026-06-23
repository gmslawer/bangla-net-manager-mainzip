import { useEffect, useState } from "react";

export function useBrandAsset(key: "company_logo" | "company_favicon") {
  const [url, setUrl] = useState<string>("");
  useEffect(() => {
    const read = () => setUrl(localStorage.getItem(key) || "");
    read();
    const handler = (e: StorageEvent) => { if (e.key === key) read(); };
    const custom = () => read();
    window.addEventListener("storage", handler);
    window.addEventListener("brand-asset-updated", custom);
    return () => {
      window.removeEventListener("storage", handler);
      window.removeEventListener("brand-asset-updated", custom);
    };
  }, [key]);
  return url;
}

export function emitBrandUpdate() {
  window.dispatchEvent(new Event("brand-asset-updated"));
}
