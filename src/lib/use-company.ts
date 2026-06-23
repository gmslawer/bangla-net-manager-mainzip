import { useEffect, useState } from "react";
import { emitBrandUpdate } from "@/lib/use-brand-asset";

export type CompanyInfo = {
  name: string;
  tagline: string;
  license: string;
  phone: string;
  email: string;
  website: string;
  bin: string;
  address: string;
};

const KEY = "company_info";

export const defaultCompany: CompanyInfo = {
  name: "MYSOFTBD NET",
  tagline: "ISP অটোমেশন স্যুট",
  license: "TRAD/DSCC/12345",
  phone: "01717-366366",
  email: "info@mysoftbd.com",
  website: "https://www.mysoftbd.com",
  bin: "000123456-0202",
  address: "বাড়ি ১২, রোড ৭, মিরপুর-১০, ঢাকা ১২১৬",
};

export function loadCompany(): CompanyInfo {
  if (typeof window === "undefined") return defaultCompany;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultCompany;
    return { ...defaultCompany, ...JSON.parse(raw) };
  } catch {
    return defaultCompany;
  }
}

export function saveCompany(patch: Partial<CompanyInfo>) {
  if (typeof window === "undefined") {
    throw new Error("ব্রাউজার পরিবেশ পাওয়া যায়নি / Browser environment unavailable");
  }
  const next = { ...loadCompany(), ...patch };
  if (patch.name !== undefined && !patch.name.trim()) {
    throw new Error("কোম্পানির নাম খালি রাখা যাবে না / Company name cannot be empty");
  }
  if (patch.tagline !== undefined && !patch.tagline.trim()) {
    throw new Error("ট্যাগলাইন খালি রাখা যাবে না / Tagline cannot be empty");
  }
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new Error(`লোকাল স্টোরেজে সংরক্ষণ ব্যর্থ / Failed to write localStorage: ${reason}`);
  }
  emitBrandUpdate();
  return next;
}

export function useCompany(): CompanyInfo {
  const [c, setC] = useState<CompanyInfo>(defaultCompany);
  useEffect(() => {
    const read = () => setC(loadCompany());
    read();
    const h = () => read();
    window.addEventListener("brand-asset-updated", h);
    window.addEventListener("storage", h);
    return () => {
      window.removeEventListener("brand-asset-updated", h);
      window.removeEventListener("storage", h);
    };
  }, []);
  return c;
}
