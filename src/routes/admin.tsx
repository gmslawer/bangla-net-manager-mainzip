import { createFileRoute, Outlet, Link, useNavigate } from "@tanstack/react-router";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AdminSidebar } from "@/components/admin-sidebar";
import { SidebarErrorBoundary } from "@/components/sidebar-fallback";
import { Bell, Search, Sun, Moon, ChevronRight, Languages, LogOut, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState, useEffect } from "react";
import { useLang } from "@/lib/i18n";
import { supabase } from "@/integrations/supabase/client";
import type { Session } from "@supabase/supabase-js";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "অ্যাডমিন প্যানেল — MYSOFTBD NET" }] }),
  component: AdminLayout,
});

function AdminLayout() {
  const nav = useNavigate();
  const [dark, setDark] = useState(false);
  const { lang, toggle, t } = useLang();
  const [session, setSession] = useState<Session | null>(null);
  const [checked, setChecked] = useState(false);
  const [profileName, setProfileName] = useState<string>("");
  const [role, setRole] = useState<string>("");

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      if (!s) nav({ to: "/auth" });
    });
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setChecked(true);
      if (!data.session) nav({ to: "/auth" });
    });
    return () => sub.subscription.unsubscribe();
  }, [nav]);

  useEffect(() => {
    if (!session) return;
    (async () => {
      const [{ data: prof }, { data: roles }] = await Promise.all([
        supabase.from("profiles").select("full_name").eq("id", session.user.id).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", session.user.id),
      ]);
      setProfileName(prof?.full_name ?? session.user.email ?? "");
      const r = roles?.[0]?.role ?? "user";
      setRole(r);
    })();
  }, [session]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast.success("লগআউট হয়েছে");
    nav({ to: "/auth" });
  };

  if (!checked || !session) {
    return (
      <div className="grid min-h-screen place-items-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const initial = (profileName || "A").slice(0, 1).toUpperCase();
  const roleLabel = role === "admin" ? t("সুপার ইউজার", "Super User") : role === "staff" ? t("স্টাফ", "Staff") : t("ইউজার", "User");

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-background">
        <SidebarErrorBoundary>
          <AdminSidebar />
        </SidebarErrorBoundary>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur-xl">
            <SidebarTrigger />
            <div className="hidden items-center gap-1 text-sm text-muted-foreground sm:flex">
              <Link to="/admin" className="hover:text-foreground">{t("অ্যাডমিন", "Admin")}</Link>
              <ChevronRight className="h-4 w-4" />
              <span className="text-foreground">{t("ড্যাশবোর্ড", "Dashboard")}</span>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <div className="relative hidden sm:block">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  placeholder={t("খুঁজুন: গ্রাহক, বিল, ডিভাইস...", "Search: clients, bills, devices...")}
                  className="h-10 w-72 rounded-xl border border-input bg-card pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={toggle}
                aria-label="Language"
                className="h-9 gap-1.5 rounded-xl px-2.5 text-xs font-semibold"
                title={t("ভাষা পরিবর্তন করুন", "Change language")}
              >
                <Languages className="h-4 w-4" />
                <span>{lang === "bn" ? "বাংলা" : "EN"}</span>
              </Button>
              <Button variant="ghost" size="icon" onClick={() => setDark((v) => !v)} aria-label={t("থিম", "Theme")}>
                {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
              </Button>
              <Button variant="ghost" size="icon" aria-label={t("নোটিফিকেশন", "Notifications")}>
                <Bell className="h-5 w-5" />
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="ml-1 flex items-center gap-2 rounded-xl border border-border bg-card px-2 py-1.5 hover:bg-accent">
                    <div className="grid h-7 w-7 place-items-center rounded-lg gradient-brand text-xs font-bold text-white">{initial}</div>
                    <div className="hidden text-left text-xs sm:block">
                      <div className="font-semibold leading-tight max-w-[140px] truncate">{profileName}</div>
                      <div className="leading-tight text-muted-foreground">{roleLabel}</div>
                    </div>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel>
                    <div className="text-sm font-semibold truncate">{profileName}</div>
                    <div className="text-xs font-normal text-muted-foreground truncate">{session.user.email}</div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout} className="text-rose-600 focus:text-rose-600">
                    <LogOut className="mr-2 h-4 w-4" /> লগআউট
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>
          <main className="flex-1 p-4 sm:p-6 lg:p-8">
            <Outlet />
          </main>
          <footer className="border-t border-border bg-card px-6 py-3 text-center text-xs text-muted-foreground">
            Made by <a className="text-primary" href="https://www.mysoftbd.com" target="_blank" rel="noreferrer">MYsoftBD</a> · {t("হটলাইন", "Hotline")}: 01717-366366
          </footer>
        </div>
      </div>
    </SidebarProvider>
  );
}
