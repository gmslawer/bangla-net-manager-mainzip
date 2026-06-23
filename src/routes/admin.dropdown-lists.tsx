import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/module-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Plus, Trash2, RotateCcw, Edit2, Check, X, Upload, Download, Search,
  History, Activity, FileSpreadsheet, FileJson, Trash, Filter, Undo2, Loader2,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import {
  listMeta,
  defaultLists,
  useDropdownLists,
  useHydrated,
  addListItem,
  removeListItem,
  updateListItem,
  resetList,
  importListItems,
  useHistory,
  clearHistory,
  revertImport,
  type ListKey,
  type HistoryEntry,
} from "@/lib/use-dropdown-lists";
import { useClients } from "@/lib/use-clients";
import { useLang } from "@/lib/i18n";

export const Route = createFileRoute("/admin/dropdown-lists")({
  head: () => ({ meta: [{ title: "ড্রপডাউন লিস্ট ব্যবস্থাপনা" }] }),
  component: Page,
});

const labelFor = (k: ListKey) => listMeta.find((m) => m.key === k)?.bn ?? k;

function usageCountFor(key: ListKey, value: string, clients: any[]): number {
  const meta = listMeta.find((m) => m.key === key);
  if (!meta) return 0;
  const fields = Array.isArray(meta.clientField) ? meta.clientField : [meta.clientField];
  let n = 0;
  for (const c of clients) {
    for (const f of fields) {
      if ((c as any)[f] === value) { n++; break; }
    }
  }
  return n;
}

function Page() {
  const lists = useDropdownLists();
  const hydrated = useHydrated();
  const clients = useClients();
  const history = useHistory();
  const { t } = useLang();
  const [active, setActive] = useState<ListKey>(listMeta[0].key);
  const [importOpen, setImportOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const totalItems = useMemo(
    () => Object.values(lists).reduce((s, a) => s + a.length, 0),
    [lists]
  );

  if (!hydrated) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-muted-foreground">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <div className="text-sm">ড্রপডাউন লিস্ট লোড হচ্ছে...</div>
      </div>
    );
  }

  const exportAllExcel = () => {
    const wb = XLSX.utils.book_new();
    for (const m of listMeta) {
      const rows = lists[m.key].map((v) => ({
        মান: v,
        ব্যবহার: usageCountFor(m.key, v, clients),
      }));
      const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ মান: "", ব্যবহার: 0 }]);
      XLSX.utils.book_append_sheet(wb, ws, m.bn.slice(0, 30));
    }
    XLSX.writeFile(wb, `dropdown-lists-${new Date().toISOString().slice(0, 10)}.xlsx`);
    toast.success("Excel এক্সপোর্ট সম্পন্ন");
  };

  const exportAllJson = () => {
    const blob = new Blob([JSON.stringify(lists, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dropdown-lists-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("JSON ডাউনলোড হয়েছে");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("ড্রপডাউন লিস্ট ব্যবস্থাপনা", "Dropdown List Management")}
        subtitle={t(
          "অ্যাড ফর্মের ড্রপডাউনগুলোর মান এখান থেকে যোগ, এডিট, আমদানি, এক্সপোর্ট ও পর্যবেক্ষণ করুন।",
          "Add, edit, import, export and audit values used in form dropdowns."
        )}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setImportOpen(true)}>
              <Upload className="mr-1 h-4 w-4" /> ড্রপডাউন ডাটা আমদানি
            </Button>
            <Button size="sm" variant="outline" onClick={exportAllExcel}>
              <FileSpreadsheet className="mr-1 h-4 w-4" /> Excel এক্সপোর্ট
            </Button>
            <Button size="sm" variant="outline" onClick={exportAllJson}>
              <FileJson className="mr-1 h-4 w-4" /> JSON এক্সপোর্ট
            </Button>
            <Button size="sm" variant="outline" onClick={() => setHistoryOpen(true)}>
              <History className="mr-1 h-4 w-4" /> চেঞ্জ হিস্টরি লগ
            </Button>
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="মোট লিস্ট" value={listMeta.length} />
        <StatCard label="মোট মান" value={totalItems} />
        <StatCard label="মোট ক্লায়েন্ট" value={clients.length} />
        <StatCard label="হিস্টরি এন্ট্রি" value={history.length} />
      </div>

      <Tabs value={active} onValueChange={(v) => setActive(v as ListKey)}>
        <div className="overflow-x-auto">
          <TabsList className="flex w-max gap-1">
            {listMeta.map((m) => (
              <TabsTrigger key={m.key} value={m.key} className="whitespace-nowrap">
                {t(m.bn, m.en)}{" "}
                <Badge variant="secondary" className="ml-2 h-5 px-1.5 text-[10px]">
                  {lists[m.key].length}
                </Badge>
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        {listMeta.map((m) => (
          <TabsContent key={m.key} value={m.key} className="mt-4">
            <ListEditor
              listKey={m.key}
              title={t(m.bn, m.en)}
              items={lists[m.key]}
              clients={clients}
            />
          </TabsContent>
        ))}
      </Tabs>

      <ImportDialog open={importOpen} onOpenChange={setImportOpen} initialKey={active} />
      <HistoryDialog open={historyOpen} onOpenChange={setHistoryOpen} entries={history} />
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-bold">{value}</div>
    </div>
  );
}

function ListEditor({
  listKey,
  title,
  items,
  clients,
}: {
  listKey: ListKey;
  title: string;
  items: string[];
  clients: any[];
}) {
  const [value, setValue] = useState("");
  const [editIdx, setEditIdx] = useState<number | null>(null);
  const [editVal, setEditVal] = useState("");
  const [search, setSearch] = useState("");
  const [usageFilter, setUsageFilter] = useState<"all" | "used" | "unused">("all");

  const enriched = useMemo(
    () =>
      items.map((it, idx) => ({
        value: it,
        idx,
        usage: usageCountFor(listKey, it, clients),
      })),
    [items, clients, listKey]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter((e) => {
      if (q && !e.value.toLowerCase().includes(q)) return false;
      if (usageFilter === "used" && e.usage === 0) return false;
      if (usageFilter === "unused" && e.usage > 0) return false;
      return true;
    });
  }, [enriched, search, usageFilter]);

  const totalUsage = useMemo(() => enriched.reduce((s, e) => s + e.usage, 0), [enriched]);
  const unusedCount = useMemo(() => enriched.filter((e) => e.usage === 0).length, [enriched]);

  const onAdd = () => {
    const v = value.trim();
    if (!v) return;
    if (items.includes(v)) {
      toast.error("এই মান আগে থেকেই আছে");
      return;
    }
    addListItem(listKey, v);
    setValue("");
    toast.success(`"${v}" যোগ করা হয়েছে`);
  };

  const onSaveEdit = (oldValue: string) => {
    const v = editVal.trim();
    if (!v) return;
    updateListItem(listKey, oldValue, v);
    setEditIdx(null);
    setEditVal("");
    toast.success("আপডেট হয়েছে");
  };

  const onRemove = (v: string, usage: number) => {
    if (usage > 0) {
      const ok = window.confirm(`"${v}" এখন ${usage} জন ক্লায়েন্টের সাথে যুক্ত। মুছে ফেলবেন?`);
      if (!ok) return;
    }
    removeListItem(listKey, v);
    toast.success(`"${v}" মুছে ফেলা হয়েছে`);
  };

  const onReset = () => {
    resetList(listKey);
    toast.success("ডিফল্টে রিসেট হয়েছে");
  };

  const exportThis = () => {
    const rows = enriched.map((e) => ({ মান: e.value, ব্যবহার: e.usage }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, title.slice(0, 30));
    XLSX.writeFile(wb, `${listKey}-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-base font-bold">{title}</div>
          <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
            <span>মোট: {items.length}</span>
            <span className="flex items-center gap-1"><Activity className="h-3 w-3" /> লাইভ ইম্প্যাক্ট: {totalUsage} টি ক্লায়েন্ট</span>
            {unusedCount > 0 && <span className="text-amber-600">অব্যবহৃত: {unusedCount}</span>}
          </div>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={exportThis}>
            <Download className="mr-1 h-3.5 w-3.5" /> এক্সপোর্ট
          </Button>
          <Button size="sm" variant="outline" onClick={onReset}>
            <RotateCcw className="mr-1 h-3.5 w-3.5" /> রিসেট
          </Button>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="মান সার্চ করুন..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={usageFilter} onValueChange={(v) => setUsageFilter(v as any)}>
          <SelectTrigger className="w-[160px]">
            <Filter className="mr-1 h-3.5 w-3.5" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">সব মান</SelectItem>
            <SelectItem value="used">ব্যবহৃত</SelectItem>
            <SelectItem value="unused">অব্যবহৃত</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="mb-4 flex gap-2">
        <Input
          placeholder="নতুন মান লিখুন..."
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onAdd();
            }
          }}
        />
        <Button onClick={onAdd} className="gradient-brand text-white">
          <Plus className="mr-1 h-4 w-4" /> যোগ করুন
        </Button>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          {items.length === 0 ? "কোনো মান যোগ করা হয়নি" : "ফিল্টারে কোনো মান মেলেনি"}
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((e) => (
            <div
              key={e.value + e.idx}
              className="flex items-center gap-2 rounded-lg border border-border bg-background p-2"
            >
              {editIdx === e.idx ? (
                <>
                  <Input
                    value={editVal}
                    onChange={(ev) => setEditVal(ev.target.value)}
                    className="h-8"
                    autoFocus
                    onKeyDown={(ev) => {
                      if (ev.key === "Enter") onSaveEdit(e.value);
                      if (ev.key === "Escape") setEditIdx(null);
                    }}
                  />
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => onSaveEdit(e.value)}>
                    <Check className="h-4 w-4 text-emerald-600" />
                  </Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setEditIdx(null)}>
                    <X className="h-4 w-4" />
                  </Button>
                </>
              ) : (
                <>
                  <div className="flex-1 truncate text-sm">{e.value}</div>
                  <Badge
                    variant={e.usage > 0 ? "default" : "secondary"}
                    className="h-5 px-1.5 text-[10px]"
                    title={`${e.usage} জন ক্লায়েন্ট ব্যবহার করছেন`}
                  >
                    {e.usage}
                  </Badge>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    onClick={() => { setEditIdx(e.idx); setEditVal(e.value); }}
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-rose-600 hover:text-rose-700"
                    onClick={() => onRemove(e.value, e.usage)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ImportDialog({
  open, onOpenChange, initialKey,
}: { open: boolean; onOpenChange: (v: boolean) => void; initialKey: ListKey }) {
  const [key, setKey] = useState<ListKey>(initialKey);
  const [text, setText] = useState("");
  const [mode, setMode] = useState<"append" | "replace">("append");
  const fileRef = useRef<HTMLInputElement>(null);

  const onPickFile = async (f: File) => {
    const ext = f.name.split(".").pop()?.toLowerCase();
    if (ext === "xlsx" || ext === "xls" || ext === "csv") {
      const buf = await f.arrayBuffer();
      const wb = XLSX.read(buf);
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<any>(ws, { header: 1 });
      const values: string[] = [];
      for (const r of rows) {
        if (Array.isArray(r) && r[0] != null) values.push(String(r[0]));
      }
      setText(values.join("\n"));
      toast.success(`${values.length} টি মান লোড হয়েছে`);
    } else if (ext === "json") {
      const txt = await f.text();
      try {
        const parsed = JSON.parse(txt);
        if (Array.isArray(parsed)) {
          setText(parsed.map(String).join("\n"));
        } else if (parsed && typeof parsed === "object") {
          const arr = (parsed as any)[key];
          if (Array.isArray(arr)) setText(arr.map(String).join("\n"));
          else toast.error(`JSON-এ "${key}" কী খুঁজে পাওয়া যায়নি`);
        }
      } catch {
        toast.error("JSON পার্স করা যায়নি");
      }
    } else {
      const txt = await f.text();
      setText(txt);
    }
  };

  const doImport = () => {
    const values = text.split(/[\n,]/).map((s) => s.trim()).filter(Boolean);
    if (values.length === 0) {
      toast.error("কোনো মান নেই");
      return;
    }
    const added = importListItems(key, values, mode === "replace");
    toast.success(`${added} টি নতুন মান যোগ হয়েছে (${labelFor(key)})`);
    setText("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>ড্রপডাউন ডাটা আমদানি</DialogTitle>
          <DialogDescription>
            Excel / CSV / JSON ফাইল বা প্রতি লাইনে একটি মান পেস্ট করুন।
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1 text-xs font-medium">লিস্ট নির্বাচন</div>
              <Select value={key} onValueChange={(v) => setKey(v as ListKey)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {listMeta.map((m) => (
                    <SelectItem key={m.key} value={m.key}>{m.bn}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <div className="mb-1 text-xs font-medium">মোড</div>
              <Select value={mode} onValueChange={(v) => setMode(v as any)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="append">যোগ করুন (Append)</SelectItem>
                  <SelectItem value="replace">পুরোটা প্রতিস্থাপন (Replace)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex gap-2">
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv,.json,.txt"
              className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) onPickFile(f); e.target.value = ""; }}
            />
            <Button variant="outline" onClick={() => fileRef.current?.click()}>
              <Upload className="mr-1 h-4 w-4" /> ফাইল নির্বাচন
            </Button>
            <div className="text-xs text-muted-foreground self-center">
              .xlsx / .csv / .json / .txt সমর্থিত
            </div>
          </div>
          <div>
            <div className="mb-1 text-xs font-medium">মান (প্রতি লাইনে একটি)</div>
            <Textarea
              rows={8}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={"মান ১\nমান ২\nমান ৩"}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>বাতিল</Button>
          <Button onClick={doImport} className="gradient-brand text-white">
            <Upload className="mr-1 h-4 w-4" /> আমদানি
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function HistoryDialog({
  open, onOpenChange, entries,
}: { open: boolean; onOpenChange: (v: boolean) => void; entries: HistoryEntry[] }) {
  const [keyFilter, setKeyFilter] = useState<"all" | ListKey>("all");

  const filtered = useMemo(
    () => entries.filter((e) => keyFilter === "all" || e.key === keyFilter),
    [entries, keyFilter]
  );

  const exportHistory = () => {
    const rows = filtered.map((e) => ({
      সময়: new Date(e.ts).toLocaleString("bn-BD"),
      লিস্ট: labelFor(e.key),
      অ্যাকশন: e.action,
      আগে: e.before ?? "",
      পরে: e.after ?? "",
      সংখ্যা: e.count ?? "",
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "History");
    XLSX.writeFile(wb, `dropdown-history-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const actionBadge = (a: string) => {
    const map: Record<string, string> = {
      add: "bg-emerald-500/15 text-emerald-600",
      remove: "bg-rose-500/15 text-rose-600",
      update: "bg-sky-500/15 text-sky-600",
      reset: "bg-amber-500/15 text-amber-600",
      import: "bg-violet-500/15 text-violet-600",
    };
    return map[a] || "bg-zinc-500/15 text-zinc-600";
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>চেঞ্জ হিস্টরি লগ</DialogTitle>
          <DialogDescription>
            সব পরিবর্তনের সর্বশেষ {entries.length} টি এন্ট্রি (সর্বোচ্চ ২০০)।
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={keyFilter} onValueChange={(v) => setKeyFilter(v as any)}>
            <SelectTrigger className="w-[200px]">
              <Filter className="mr-1 h-3.5 w-3.5" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">সব লিস্ট</SelectItem>
              {listMeta.map((m) => (
                <SelectItem key={m.key} value={m.key}>{m.bn}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button size="sm" variant="outline" onClick={exportHistory} disabled={filtered.length === 0}>
            <Download className="mr-1 h-3.5 w-3.5" /> এক্সপোর্ট
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="text-rose-600"
            onClick={() => {
              if (window.confirm("সব হিস্টরি মুছে ফেলবেন?")) {
                clearHistory();
                toast.success("হিস্টরি মুছে ফেলা হয়েছে");
              }
            }}
            disabled={entries.length === 0}
          >
            <Trash className="mr-1 h-3.5 w-3.5" /> ক্লিয়ার
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto rounded-lg border border-border">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              কোনো হিস্টরি নেই
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted text-xs">
                <tr>
                  <th className="px-3 py-2 text-left">সময়</th>
                  <th className="px-3 py-2 text-left">লিস্ট</th>
                  <th className="px-3 py-2 text-left">অ্যাকশন</th>
                  <th className="px-3 py-2 text-left">বিস্তারিত</th>
                  <th className="px-3 py-2 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((e, i) => (
                  <tr key={i} className="border-t border-border">
                    <td className="px-3 py-2 text-xs text-muted-foreground whitespace-nowrap">
                      {new Date(e.ts).toLocaleString("bn-BD")}
                    </td>
                    <td className="px-3 py-2">{labelFor(e.key)}</td>
                    <td className="px-3 py-2">
                      <Badge className={actionBadge(e.action) + " border-0"}>{e.action}</Badge>
                    </td>
                    <td className="px-3 py-2 text-xs">
                      {e.action === "update" && <>{e.before} → <b>{e.after}</b></>}
                      {e.action === "add" && <><b>{e.after}</b> যোগ</>}
                      {e.action === "remove" && <><span className="line-through">{e.before}</span> মুছে ফেলা</>}
                      {e.action === "reset" && <>ডিফল্টে রিসেট ({e.count} টি)</>}
                      {e.action === "import" && <>{e.count} টি মান আমদানি</>}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {e.action === "import" && e.snapshot && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 gap-1 text-xs"
                          onClick={() => {
                            if (!window.confirm("এই আমদানি রিভার্স করবেন? লিস্ট পূর্বাবস্থায় ফিরে যাবে।")) return;
                            if (revertImport(e)) toast.success("আমদানি রিভার্স হয়েছে");
                            else toast.error("রিভার্স করা যায়নি");
                          }}
                        >
                          <Undo2 className="h-3.5 w-3.5" /> রিভার্স
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
