import { useEffect, useState } from "react";
import { emitBrandUpdate } from "@/lib/use-brand-asset";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { RotateCcw } from "lucide-react";
import { useLang } from "@/lib/i18n";

export type LogoSettings = {
  height: number;     // px, banner height
  scale: number;      // 50-200 %
  posX: number;       // 0-100
  posY: number;       // 0-100
  fit: "contain" | "cover" | "fill";
  bg: "white" | "transparent" | "sidebar";
};

export const defaultLogoSettings: LogoSettings = {
  height: 72, scale: 100, posX: 50, posY: 50, fit: "contain", bg: "transparent",
};

const KEY = "company_logo_settings";

export function loadLogoSettings(): LogoSettings {
  if (typeof window === "undefined") return defaultLogoSettings;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultLogoSettings;
    return { ...defaultLogoSettings, ...JSON.parse(raw) };
  } catch {
    return defaultLogoSettings;
  }
}

export function useLogoSettings(): LogoSettings {
  const [s, setS] = useState<LogoSettings>(defaultLogoSettings);
  useEffect(() => {
    const read = () => setS(loadLogoSettings());
    read();
    const handler = () => read();
    window.addEventListener("brand-asset-updated", handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener("brand-asset-updated", handler);
      window.removeEventListener("storage", handler);
    };
  }, []);
  return s;
}

export function LogoCropControls({ logo }: { logo: string }) {
  const { t } = useLang();
  const [s, setS] = useState<LogoSettings>(loadLogoSettings);

  const update = (patch: Partial<LogoSettings>) => {
    const next = { ...s, ...patch };
    setS(next);
    localStorage.setItem(KEY, JSON.stringify(next));
    emitBrandUpdate();
  };
  const reset = () => {
    setS(defaultLogoSettings);
    localStorage.setItem(KEY, JSON.stringify(defaultLogoSettings));
    emitBrandUpdate();
  };

  const bgClass =
    s.bg === "white" ? "bg-white" : s.bg === "sidebar" ? "bg-sidebar" : "bg-[repeating-conic-gradient(#e5e7eb_0_25%,_transparent_0_50%)] bg-[length:16px_16px]";

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <Label className="text-sm font-semibold">{t("সাইডবার ব্যানার প্রিভিউ ও কন্ট্রোল", "Sidebar banner preview & controls")}</Label>
        <Button variant="ghost" size="sm" className="gap-1.5" onClick={reset}>
          <RotateCcw className="h-3.5 w-3.5" />{t("রিসেট", "Reset")}
        </Button>
      </div>

      {/* preview — fixed 240px wide like sidebar */}
      <div className="mb-4 flex justify-center">
        <div className="w-[240px] rounded-xl border border-border p-2" style={{ background: "hsl(var(--sidebar-background, 0 0% 100%))" }}>
          <div
            className={`flex w-full items-center justify-center overflow-hidden rounded-lg ${bgClass}`}
            style={{ height: `${s.height}px` }}
          >
            {logo ? (
              <img
                src={logo}
                alt="preview"
                style={{
                  height: "100%",
                  width: "100%",
                  objectFit: s.fit,
                  objectPosition: `${s.posX}% ${s.posY}%`,
                  transform: `scale(${s.scale / 100})`,
                  transformOrigin: `${s.posX}% ${s.posY}%`,
                }}
              />
            ) : (
              <span className="text-xs text-muted-foreground">{t("লোগো আপলোড করুন", "Upload a logo")}</span>
            )}
          </div>
          <div className="mt-1.5 text-center text-[10px] text-muted-foreground">MYSOFTBD NET</div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label className="text-xs">{t("ব্যানার উচ্চতা", "Banner height")} <span className="text-muted-foreground">({s.height}px)</span></Label>
          <Slider min={40} max={140} step={2} value={[s.height]} onValueChange={([v]) => update({ height: v })} className="mt-2" />
        </div>
        <div>
          <Label className="text-xs">{t("জুম / স্কেল", "Zoom / Scale")} <span className="text-muted-foreground">({s.scale}%)</span></Label>
          <Slider min={50} max={200} step={5} value={[s.scale]} onValueChange={([v]) => update({ scale: v })} className="mt-2" />
        </div>
        <div>
          <Label className="text-xs">{t("আনুভূমিক অবস্থান (X)", "Horizontal (X)")} <span className="text-muted-foreground">({s.posX}%)</span></Label>
          <Slider min={0} max={100} step={1} value={[s.posX]} onValueChange={([v]) => update({ posX: v })} className="mt-2" />
        </div>
        <div>
          <Label className="text-xs">{t("উলম্ব অবস্থান (Y)", "Vertical (Y)")} <span className="text-muted-foreground">({s.posY}%)</span></Label>
          <Slider min={0} max={100} step={1} value={[s.posY]} onValueChange={([v]) => update({ posY: v })} className="mt-2" />
        </div>
        <div>
          <Label className="text-xs">{t("ফিট মোড", "Fit mode")}</Label>
          <Select value={s.fit} onValueChange={(v) => update({ fit: v as LogoSettings["fit"] })}>
            <SelectTrigger className="mt-1.5 h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="contain">{t("কনটেইন (পুরো লোগো দেখাবে)", "Contain (fit whole logo)")}</SelectItem>
              <SelectItem value="cover">{t("কভার (ব্যানার পূর্ণ করবে, ক্রপ হবে)", "Cover (fill banner, may crop)")}</SelectItem>
              <SelectItem value="fill">{t("ফিল (টানটান করে ভরাবে)", "Fill (stretch)")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-xs">{t("ব্যাকগ্রাউন্ড", "Background")}</Label>
          <Select value={s.bg} onValueChange={(v) => update({ bg: v as LogoSettings["bg"] })}>
            <SelectTrigger className="mt-1.5 h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="white">{t("সাদা", "White")}</SelectItem>
              <SelectItem value="sidebar">{t("সাইডবার কালার", "Sidebar color")}</SelectItem>
              <SelectItem value="transparent">{t("স্বচ্ছ", "Transparent")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}
