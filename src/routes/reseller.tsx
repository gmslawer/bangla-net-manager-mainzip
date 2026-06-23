import { createFileRoute, Outlet, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { LogOut, Bell, Sun, Moon, Wifi, LayoutDashboard, FileText, DollarSign, BarChart3, Settings, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useResellerSession, resellerLogout } from "@/lib/use-reseller-auth";
import { useMacBindings, useRecharges } from "@/lib/use-mac-reseller";
import { toast } from "sonner";

export const Route = createFileRoute("/reseller")({
  head: () => ({ meta: [{ title: "রেসেলার প্যানেল — MYSOFTBD NET" }] }),
  component: ResellerLayout,
});

function Badge({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-none text-white">
      {count > 99 ? "99+" : count}
    </span>
  );
}

function ResellerLayout() {
  const nav = useNavigate();
  const session = useResellerSession();
  const allMacs = useMacBindings();
  const allRecharges = useRecharges();
  const [dark, setDark] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isClient, setIsClient] = useState(false);

  useEffect(() => { setIsClient(true); }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  useEffect(() => {
    if (isClient && !session) nav({ to: "/reseller-login" });
  }, [isClient, session, nav]);

  if (!isClient || !session) {
    return (
      <div className="grid min-h-screen place-items-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
          <p className="text-sm text-muted-foreground">লোড হচ্ছে...</p>
        </div>
      </div>
    );
  }

  const rid = session.id;
  const urgentMacs = allMacs.filter((m) => m.resellerId === rid && (m.status === "expired" || m.status === "suspended")).length;
  const urgentRecharges = allRecharges.filter((r) => r.resellerId === rid && (r.status === "due" || r.status === "partial")).length;
  const totalAlerts = urgentMacs + urgentRecharges;

  const NAV = [
    { icon: <LayoutDashboard className="h-4 w-4" />, label: "ড্যাশবোর্ড", to: "/reseller", badge: 0 },
    { icon: <Wifi className="h-4 w-4" />, label: "MAC বাইন্ডিং", to: "/reseller/mac", badge: urgentMacs },
    { icon: <DollarSign className="h-4 w-4" />, label: "রিচার্জ", to: "/reseller/recharge", badge: urgentRecharges },
    { icon: <FileText className="h-4 w-4" />, label: "কমিশন", to: "/reseller/commission", badge: 0 },
    { icon: <BarChart3 className="h-4 w-4" />, label: "রিপোর্ট", to: "/reseller/report", badge: 0 },
    { icon: <Settings className="h-4 w-4" />, label: "সেটিংস", to: "/reseller/settings", badge: 0 },
  ];

  const handleLogout = () => {
    resellerLogout();
    toast.success("লগআউট হয়েছে");
    nav({ to: "/reseller-login" });
  };

  const initial = session.name.slice(0, 1).toUpperCase();

  return (
    <div className="flex min-h-screen bg-background">
      {/* Mobile overlay */}
      {sidebarOpen && <div className="fixed inset-0 z-20 bg-black/40 lg:hidden" onClick={() => setSidebarOpen(false)} />}

      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-30 flex w-64 flex-col border-r border-border bg-card transition-transform duration-200 lg:static lg:translate-x-0 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex h-16 items-center justify-between border-b border-border px-5">
          <Link to="/reseller" className="flex items-center gap-2" onClick={() => setSidebarOpen(false)}>
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 text-xs font-extrabold text-white">R</div>
            <div className="text-sm font-bold leading-tight">
              <div>রেসেলার</div>
              <div className="text-[10px] text-muted-foreground font-normal">MYSOFTBD NET</div>
            </div>
          </Link>
          <button className="lg:hidden" onClick={() => setSidebarOpen(false)}><X className="h-5 w-5" /></button>
        </div>

        {/* Reseller info */}
        <div className="mx-3 mt-4 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 p-4 text-white">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-white/20 text-lg font-bold">{initial}</div>
          <div className="mt-2 text-sm font-bold truncate">{session.name}</div>
          <div className="text-xs opacity-80 truncate">{session.email}</div>
          <div className="mt-1 text-xs opacity-70">{session.phone}</div>
        </div>

        {/* Nav */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground [&.active]:bg-indigo-50 [&.active]:text-indigo-700 dark:[&.active]:bg-indigo-950/40"
            >
              {item.icon}
              {item.label}
              <Badge count={item.badge} />
            </Link>
          ))}
        </nav>

        <div className="border-t border-border p-3">
          <Button variant="ghost" className="w-full justify-start gap-2 text-rose-600 hover:text-rose-700 hover:bg-rose-50" onClick={handleLogout}>
            <LogOut className="h-4 w-4" /> লগআউট
          </Button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur">
          <button className="lg:hidden" onClick={() => setSidebarOpen(true)}>
            <Menu className="h-5 w-5" />
          </button>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={() => setDark((v) => !v)}>
              {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </Button>
            <Button variant="ghost" size="icon" className="relative">
              <Bell className="h-5 w-5" />
              {totalAlerts > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-0.5 text-[9px] font-bold text-white">
                  {totalAlerts > 99 ? "99+" : totalAlerts}
                </span>
              )}
            </Button>
            <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-1.5">
              <div className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 text-xs font-bold text-white">{initial}</div>
              <div className="hidden text-xs sm:block">
                <div className="font-semibold truncate max-w-[120px]">{session.name}</div>
                <div className="text-muted-foreground">রেসেলার</div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <Outlet />
        </main>

        <footer className="border-t border-border bg-card px-6 py-3 text-center text-xs text-muted-foreground">
          Made by <a className="text-primary" href="https://www.mysoftbd.com" target="_blank" rel="noreferrer">MYsoftBD</a> · হটলাইন: 01717-366366
        </footer>
      </div>
    </div>
  );
}
