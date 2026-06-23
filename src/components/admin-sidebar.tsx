import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard, Settings2, Users, Receipt, Server, UserCog, Network, GitBranch,
  CalendarOff, Recycle, PartyPopper, LifeBuoy, ListChecks, ArrowDownToLine, ArrowUpFromLine,
  ShoppingCart, Sparkles, Wrench, TrendingUp, Boxes, TrendingDown, Package,
  BookOpen, Calculator, FileBarChart2, MessageSquareText, Cog, Router, Cpu, RadioTower,
  Shield, Briefcase, List,
} from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarHeader, SidebarFooter,
} from "@/components/ui/sidebar";
import { useLang } from "@/lib/i18n";
import { useBrandAsset } from "@/lib/use-brand-asset";
import { useLogoSettings } from "@/components/logo-crop-controls";
import { useCompany } from "@/lib/use-company";
import { useCurrentRole, useHasPerm, useRoles, setCurrentRoleId } from "@/lib/use-acl";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronsUpDown } from "lucide-react";

type Item = { bn: string; en: string; url: string; icon: React.ComponentType<{ className?: string }>; perm?: string };
type Group = { bn: string; en: string; color: string; items: Item[] };

const groups: Group[] = [
  {
    bn: "সারসংক্ষেপ", en: "Overview",
    color: "bg-sidebar-primary/15 text-sidebar-primary",
    items: [
      { bn: "ড্যাশবোর্ড", en: "Dashboard", url: "/admin", icon: LayoutDashboard },
      { bn: "কনফিগারেশন", en: "Configuration", url: "/admin/configuration", icon: Settings2, perm: "configuration" },
      { bn: "ড্রপডাউন লিস্ট", en: "Dropdown Lists", url: "/admin/dropdown-lists", icon: List, perm: "configuration" },
    ],
  },
  {
    bn: "ইউজার ও পারমিশন", en: "Users & Access",
    color: "bg-sidebar-primary/15 text-sidebar-primary",
    items: [
      { bn: "ইউজার লিস্ট", en: "User List", url: "/admin/users", icon: UserCog, perm: "user-role" },
      { bn: "রিসেলার লিস্ট", en: "Reseller List", url: "/admin/resellers", icon: Briefcase, perm: "reseller" },
      { bn: "পারমিশন ম্যানেজমেন্ট", en: "Permissions", url: "/admin/permissions", icon: Shield, perm: "user-role" },
    ],
  },
  {
    bn: "গ্রাহক ও বিলিং", en: "Clients & Billing",
    color: "bg-sidebar-cyan/15 text-sidebar-cyan",
    items: [
      { bn: "গ্রাহক ব্যবস্থাপনা", en: "Client Management", url: "/admin/clients", icon: Users, perm: "client" },
      { bn: "প্যাকেজ", en: "Packages", url: "/admin/packages", icon: Package, perm: "packages" },
      { bn: "বিলিং ও কালেকশন", en: "Billing & Collection", url: "/admin/billing", icon: Receipt, perm: "billing" },
      { bn: "সেলস ও সার্ভিস", en: "Sales & Service", url: "/admin/sales", icon: Wrench, perm: "sales" },
    ],
  },
  {
    bn: "নেটওয়ার্ক", en: "Network",
    color: "bg-sidebar-emerald/15 text-sidebar-emerald",
    items: [
      { bn: "মাইক্রোটিক সার্ভার", en: "MikroTik Server", url: "/admin/mikrotik", icon: Router, perm: "mikrotik" },
      { bn: "OLT ম্যানেজমেন্ট", en: "OLT Management", url: "/admin/olt", icon: Server, perm: "olt" },
      { bn: "ONU ম্যানেজার", en: "ONU Manager", url: "/admin/onu", icon: RadioTower, perm: "onu" },
      { bn: "নেটওয়ার্ক ডায়াগ্রাম", en: "Network Diagram", url: "/admin/network", icon: Network, perm: "network" },
    ],
  },
  {
    bn: "মানবসম্পদ", en: "Human Resources",
    color: "bg-sidebar-rose/15 text-sidebar-rose",
    items: [
      { bn: "HR ও পে-রোল", en: "HR & Payroll", url: "/admin/hr", icon: UserCog, perm: "hr" },
      { bn: "ছুটি ব্যবস্থাপনা", en: "Leave Management", url: "/admin/leave", icon: CalendarOff, perm: "leave" },
      { bn: "ইভেন্ট ও ছুটি", en: "Events & Holidays", url: "/admin/events", icon: PartyPopper, perm: "events" },
      { bn: "টাস্ক ম্যানেজমেন্ট", en: "Task Management", url: "/admin/tasks", icon: ListChecks, perm: "task" },
    ],
  },
  {
    bn: "ব্যান্ডউইথ ও স্টক", en: "Bandwidth & Stock",
    color: "bg-sidebar-amber/15 text-sidebar-amber",
    items: [
      { bn: "ব্যান্ডউইথ ক্রয়", en: "Bandwidth Buy", url: "/admin/bandwidth-buy", icon: ArrowDownToLine, perm: "bandwidth-buy" },
      { bn: "ব্যান্ডউইথ বিক্রয়", en: "Bandwidth Sale", url: "/admin/bandwidth-sale", icon: ArrowUpFromLine, perm: "bandwidth-sale" },
      { bn: "MAC রিসেলার", en: "MAC Reseller", url: "/admin/mac-reseller", icon: Recycle, perm: "mac-reseller" },
      { bn: "ক্রয়", en: "Purchase", url: "/admin/purchase", icon: ShoppingCart, perm: "purchase" },
      { bn: "VAS সেবা", en: "VAS Services", url: "/admin/vas", icon: Sparkles, perm: "vas" },
      { bn: "ইনভেন্টরি", en: "Inventory", url: "/admin/inventory", icon: Boxes, perm: "inventory" },
      { bn: "সম্পদ", en: "Assets", url: "/admin/assets", icon: Cpu, perm: "assets" },
    ],
  },
  {
    bn: "হিসাব", en: "Accounting",
    color: "bg-sidebar-violet/15 text-sidebar-violet",
    items: [
      { bn: "আয়", en: "Income", url: "/admin/income", icon: TrendingUp, perm: "income" },
      { bn: "ব্যয়", en: "Expense", url: "/admin/expense", icon: TrendingDown, perm: "expense" },
      { bn: "দৈনিক হিসাব", en: "Daily Account", url: "/admin/daily-account", icon: BookOpen, perm: "daily-account" },
      { bn: "অ্যাকাউন্টিং", en: "Accounting", url: "/admin/accounting", icon: Calculator, perm: "accounting" },
      { bn: "রিপোর্ট", en: "Reports", url: "/admin/report", icon: FileBarChart2, perm: "report" },
    ],
  },
  {
    bn: "সাপোর্ট ও সিস্টেম", en: "Support & System",
    color: "bg-sidebar-sky/15 text-sidebar-sky",
    items: [
      { bn: "সাপোর্ট ও টিকেট", en: "Support & Tickets", url: "/admin/support", icon: LifeBuoy, perm: "support" },
      { bn: "SMS সেবা", en: "SMS Services", url: "/admin/sms", icon: MessageSquareText, perm: "sms" },
      { bn: "সিস্টেম", en: "System", url: "/admin/system", icon: Cog, perm: "system" },
      { bn: "গিট হিসাব", en: "Git Account", url: "/admin/network", icon: GitBranch, perm: "network" },
    ],
  },
];

const groupDotColors = [
  "bg-sidebar-primary",
  "bg-sidebar-violet",
  "bg-sidebar-cyan",
  "bg-sidebar-emerald",
  "bg-sidebar-rose",
  "bg-sidebar-amber",
  "bg-sidebar-violet",
  "bg-sidebar-sky",
];

export function AdminSidebar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { lang, t } = useLang();
  const logo = useBrandAsset("company_logo");
  const ls = useLogoSettings();
  const company = useCompany();
  const role = useCurrentRole();
  const roles = useRoles();
  const hasPerm = useHasPerm();
  const bgClass = ls.bg === "white" ? "bg-white" : ls.bg === "sidebar" ? "bg-sidebar-accent/30" : "bg-transparent";
  const visibleGroups = groups
    .map((g) => ({ ...g, items: g.items.filter((it) => hasPerm(it.perm)) }))
    .filter((g) => g.items.length > 0);
  return (
    <Sidebar collapsible="icon" className="border-r-0 bg-sidebar">
      <SidebarHeader className="relative border-b border-sidebar-border/40 px-3 py-4">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-sidebar-primary/40 to-transparent" />
        <Link to="/admin" className="flex flex-col items-center gap-2.5">
          <div
            className={`flex w-full items-center justify-center overflow-hidden rounded-lg ${bgClass} group-data-[collapsible=icon]:h-10`}
            style={{ height: `${ls.height}px` }}
          >
            {logo ? (
              <img
                src={logo}
                alt="MYSOFTBD NET"
                style={{
                  height: "100%",
                  width: "100%",
                  objectFit: ls.fit,
                  objectPosition: `${ls.posX}% ${ls.posY}%`,
                  transform: `scale(${ls.scale / 100})`,
                  transformOrigin: `${ls.posX}% ${ls.posY}%`,
                }}
                className="drop-shadow-[0_2px_8px_rgba(0,0,0,0.25)]"
              />
            ) : (
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-[#6366f1] via-[#8b5cf6] to-[#ec4899] text-white font-bold text-lg shadow-lg shadow-indigo-500/30">M</div>
            )}
          </div>
          <div className="flex w-full flex-col items-center gap-1.5 group-data-[collapsible=icon]:hidden">
            <div className="text-[18px] font-extrabold tracking-[0.12em] text-sidebar-foreground text-center">{company.name}</div>
            <div className="flex items-center gap-2">
              <span className="h-px w-6 bg-sidebar-foreground/25" />
              <span className="text-[11px] uppercase tracking-[0.2em] text-sidebar-foreground/55 font-semibold">{company.tagline}</span>
              <span className="h-px w-6 bg-sidebar-foreground/25" />
            </div>
          </div>
        </Link>
      </SidebarHeader>
      <SidebarContent className="px-2 py-2">
        {visibleGroups.map((g) => (
          <SidebarGroup key={g.en} className="py-1">
            <SidebarGroupLabel className="flex items-center gap-2 px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/40">
              <span className={`h-1.5 w-1.5 rounded-full ${groupDotColors[groups.findIndex((og) => og.en === g.en) % groupDotColors.length]}`} />
              {lang === "bn" ? g.bn : g.en}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {g.items.map((it) => {
                  const active = pathname === it.url || (it.url !== "/admin" && pathname.startsWith(it.url));
                  return (
                    <SidebarMenuItem key={it.url}>
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        className="group/menu-item relative mb-0.5 h-9 rounded-lg px-2 text-[13px] text-sidebar-foreground/70 transition-all duration-200 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground data-[active=true]:bg-gradient-to-r data-[active=true]:from-sidebar-primary/15 data-[active=true]:to-transparent data-[active=true]:text-sidebar-primary data-[active=true]:font-semibold data-[active=true]:shadow-sm"
                      >
                        <Link to={it.url} className="flex items-center gap-2.5">
                          <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors duration-200 ${active ? "bg-sidebar-primary/15 text-sidebar-primary" : "bg-sidebar-accent/40 text-sidebar-foreground/50 group-hover/menu-item:bg-sidebar-accent group-hover/menu-item:text-sidebar-foreground"}`}>
                            <it.icon className="h-3.5 w-3.5" />
                          </span>
                          <span className="truncate">{lang === "bn" ? it.bn : it.en}</span>
                          {active && (
                            <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-sidebar-primary" />
                          )}
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border/60 bg-sidebar-accent/30 px-3 py-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex w-full items-center gap-2.5 rounded-xl bg-sidebar-accent/50 px-3 py-2.5 text-left hover:bg-sidebar-accent transition-colors"
            >
              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-emerald-400 to-teal-500 text-white text-xs font-bold shadow-md">
                {role.name.charAt(0).toUpperCase()}
              </div>
              <div className="overflow-hidden leading-tight flex-1 min-w-0">
                <div className="text-[13px] font-semibold text-sidebar-foreground truncate">{role.name}</div>
                <div className="text-[11px] text-sidebar-foreground/50">
                  {role.perms.includes("all") ? t("সব পারমিশন", "All permissions") : `${role.perms.length} ${t("পারমিশন", "permissions")}`}
                </div>
              </div>
              <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-sidebar-foreground/40" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="w-56">
            <DropdownMenuLabel>{t("ভিউ অ্যাজ রোল", "View as role")}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {roles.map((r) => (
              <DropdownMenuItem key={r.id} onClick={() => setCurrentRoleId(r.id)} className="flex items-center justify-between gap-2">
                <span className="truncate">{r.name}</span>
                {r.id === role.id && <span className="text-[10px] text-primary font-semibold">✓</span>}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <div className="mt-2 px-1 text-[10px] text-sidebar-foreground/35 text-center leading-relaxed">
          © MYsoftBD · {t("হটলাইন ০১৭১৭-৩৬৬৩৬৬", "Hotline 01717-366366")}
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
