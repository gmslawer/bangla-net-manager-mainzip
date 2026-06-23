import { useEffect, useRef, useState } from "react";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Upload, Trash2, Image as ImageIcon } from "lucide-react";
import { toast } from "sonner";
import { emitBrandUpdate } from "@/lib/use-brand-asset";

type Props = {
  storageKey: string;
  label: string;
  hint?: string;
  maxKB?: number;
  shape?: "square" | "rect";
  applyToFavicon?: boolean;
  removeText: string;
  uploadText: string;
};

export function BrandUploader({
  storageKey, label, hint, maxKB = 512, shape = "square",
  applyToFavicon = false, removeText, uploadText,
}: Props) {
  const [dataUrl, setDataUrl] = useState<string>("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const saved = typeof window !== "undefined" ? localStorage.getItem(storageKey) : null;
    if (saved) {
      setDataUrl(saved);
      if (applyToFavicon) setFavicon(saved);
    }
  }, [storageKey, applyToFavicon]);

  const handleFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Only image files");
      return;
    }
    if (file.size > maxKB * 1024) {
      toast.error(`Max ${maxKB} KB`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result);
      setDataUrl(url);
      localStorage.setItem(storageKey, url);
      if (applyToFavicon) setFavicon(url);
      emitBrandUpdate();
      toast.success("Saved");
    };
    reader.readAsDataURL(file);
  };

  const clear = () => {
    setDataUrl("");
    localStorage.removeItem(storageKey);
    if (applyToFavicon) setFavicon("");
    emitBrandUpdate();
    toast.success("Removed");
  };

  const preview = shape === "square" ? "h-20 w-20" : "h-20 w-32";

  return (
    <div>
      <Label>{label}</Label>
      <div className="mt-1.5 flex items-center gap-3 rounded-lg border border-dashed border-border bg-muted/30 p-3">
        <div className={`${preview} grid shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-card`}>
          {dataUrl ? (
            <img src={dataUrl} alt={label} className="h-full w-full object-contain" />
          ) : (
            <ImageIcon className="h-6 w-6 text-muted-foreground" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
          <div className="mt-2 flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => inputRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" />{uploadText}
            </Button>
            {dataUrl && (
              <Button type="button" variant="ghost" size="sm" className="gap-1.5 text-destructive" onClick={clear}>
                <Trash2 className="h-3.5 w-3.5" />{removeText}
              </Button>
            )}
          </div>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
            e.target.value = "";
          }}
        />
      </div>
    </div>
  );
}

function setFavicon(url: string) {
  if (typeof document === "undefined") return;
  let link = document.querySelector<HTMLLinkElement>("link[rel~='icon']");
  if (!link) {
    link = document.createElement("link");
    link.rel = "icon";
    document.head.appendChild(link);
  }
  link.href = url || "/favicon.ico";
}
