import { useEffect, useMemo, useState } from "react";
import { Bug, Trash2, X, AlertCircle, AlertTriangle, Wifi, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { useDebugEntries, clearDebug, installDebugCapture, type DebugLevel } from "@/lib/debug-log";

const COLORS: Record<DebugLevel, string> = {
  error: "text-destructive",
  warn: "text-amber-600",
  network: "text-blue-600",
  info: "text-muted-foreground",
};

function icon(l: DebugLevel) {
  const cls = "h-3.5 w-3.5";
  if (l === "error") return <AlertCircle className={cls} />;
  if (l === "warn") return <AlertTriangle className={cls} />;
  if (l === "network") return <Wifi className={cls} />;
  return <Info className={cls} />;
}

export function DebugPanel() {
  useEffect(() => { installDebugCapture(); }, []);
  const entries = useDebugEntries();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<DebugLevel | "all">("all");

  const counts = useMemo(() => {
    const c = { error: 0, warn: 0, network: 0, info: 0 } as Record<DebugLevel, number>;
    entries.forEach((e) => { c[e.level]++; });
    return c;
  }, [entries]);

  const filtered = filter === "all" ? entries : entries.filter((e) => e.level === filter);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-4 right-4 z-50 h-11 w-11 rounded-full bg-foreground text-background shadow-lg grid place-items-center hover:opacity-90"
        title="Debug log"
      >
        <Bug className="h-5 w-5" />
        {counts.error > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold grid place-items-center">
            {counts.error}
          </span>
        )}
      </button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="w-full sm:max-w-lg flex flex-col p-0">
          <SheetHeader className="p-4 border-b">
            <SheetTitle className="flex items-center gap-2">
              <Bug className="h-5 w-5" /> Debug Log
            </SheetTitle>
            <SheetDescription>
              রানটাইম এরর, ওয়ার্নিং ও ফেইল্ড নেটওয়ার্ক রিকোয়েস্টের লগ।
            </SheetDescription>
          </SheetHeader>

          <div className="flex items-center gap-2 p-3 border-b flex-wrap">
            {(["all", "error", "warn", "network"] as const).map((f) => {
              const n = f === "all" ? entries.length : counts[f as DebugLevel];
              return (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`text-xs px-2.5 py-1 rounded-md border ${filter === f ? "bg-primary text-primary-foreground border-primary" : "hover:bg-muted"}`}
                >
                  {f} <span className="opacity-70">({n})</span>
                </button>
              );
            })}
            <Button size="sm" variant="ghost" className="ml-auto gap-1" onClick={clearDebug}>
              <Trash2 className="h-3.5 w-3.5" /> Clear
            </Button>
          </div>

          <div className="flex-1 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="text-center text-sm text-muted-foreground py-10">কোনো লগ নেই</div>
            ) : (
              <ul className="divide-y">
                {filtered.map((e) => (
                  <li key={e.id} className="p-3 text-xs">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className={COLORS[e.level]}>{icon(e.level)}</span>
                      <Badge variant="outline" className="text-[10px] uppercase">{e.level}</Badge>
                      <span className="font-mono text-[10px] text-muted-foreground">{e.source}</span>
                      <span className="ml-auto text-[10px] text-muted-foreground">
                        {new Date(e.at).toLocaleTimeString()}
                      </span>
                    </div>
                    <div className="font-mono break-words whitespace-pre-wrap">{e.message}</div>
                    {e.detail && <div className="font-mono text-muted-foreground mt-0.5 break-words">{e.detail}</div>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
