"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  BarChart3,
  Boxes,
  CalendarRange,
  FileText,
  IndianRupee,
  ListOrdered,
  CheckCircle2,
  FileClock,
  FilePlus2,
  Hash,
  LayoutDashboard,
  Inbox,
  Layers,
  ShieldCheck,
  Scale,
  ListChecks,
  LogOut,
  Receipt,
  Search,
  ScanLine,
  Send,
  Settings,
  Users,
  Wallet,
  X,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/components/i18n-provider";
import { cn } from "@/lib/utils";
import { logoutAction } from "@/lib/actions/auth";
import type { TranslationKey } from "@/lib/i18n/types";
import type { UserRole } from "@/types/database";

// Each entry gets its own icon colour so the nav is scannable at a glance —
// people learn the colour faster than they read the label.
type NavItem = {
  /** May carry a query, for an entry that is a filtered view of another page. */
  href: string;
  labelKey: TranslationKey;
  icon: typeof LayoutDashboard;
  color: string;
  /** Longer paths that still belong to this entry, for the active marker. */
  alsoUnder?: string[];
  /** Match the path exactly, for an entry that is a parent of the others. */
  exact?: boolean;
  /** Which count, if any, is shown beside the entry. */
  badge?: "drafts";
};

type NavGroup = { labelKey: TranslationKey; items: NavItem[]; adminOnly?: boolean };

// The delivery challan work is one job done in five places, and as a flat list
// its parts sat among Customers and Invoices with nothing saying they belonged
// together. Grouping them means the operator picks the job first and the step
// within it second.
const GROUP_STYLE: Record<string, { icon: typeof LayoutDashboard; panel: string; heading: string; active: string; activeBackground: string; hover: string }> = {
  "nav.menu": { icon: LayoutDashboard, panel: "border-violet-300 bg-violet-50", heading: "text-violet-800", active: "shadow-md", activeBackground: "#C4B5FD", hover: "hover:bg-violet-300" },
  "nav.dc": { icon: FileText, panel: "border-teal-300 bg-teal-50", heading: "text-teal-800", active: "shadow-md", activeBackground: "#5EEAD4", hover: "hover:bg-teal-300" },
  "nav.unfinishedWork": { icon: FileClock, panel: "border-lime-300 bg-lime-50", heading: "text-lime-800", active: "shadow-md", activeBackground: "#BEF264", hover: "hover:bg-lime-300" },
  "nav.billingScrapReports": { icon: BarChart3, panel: "border-pink-300 bg-pink-50", heading: "text-pink-800", active: "shadow-md", activeBackground: "#F9A8D4", hover: "hover:bg-pink-300" },
  "nav.records": { icon: Users, panel: "border-sky-300 bg-sky-50", heading: "text-sky-800", active: "shadow-md", activeBackground: "#7DD3FC", hover: "hover:bg-sky-300" },
  "nav.admin": { icon: Settings, panel: "border-amber-300 bg-amber-50", heading: "text-amber-900", active: "shadow-md", activeBackground: "#FCD34D", hover: "hover:bg-amber-300" },
};

const NAV: NavGroup[] = [
  {
    labelKey: "nav.menu",
    items: [
      {
        href: "/dashboard",
        labelKey: "nav.dashboard",
        icon: LayoutDashboard,
        color: "text-amber-700",
        exact: true,
      },
    ],
  },
  {
    labelKey: "nav.dc",
    items: [
      {
        href: "/dashboard/dc/new",
        labelKey: "nav.newDcManual",
        icon: FilePlus2,
        color: "text-emerald-700",
      },
      {
        href: "/dashboard/dc/scan",
        labelKey: "nav.scanDc",
        icon: ScanLine,
        color: "text-teal-700",
      },
      {
        href: "/dashboard/dc/scanned",
        labelKey: "nav.scannedDcs",
        icon: Inbox,
        color: "text-amber-700",
      },
      // Sits at /dashboard/dc, a prefix of the two entries above it, so the
      // active marker has to prefer the longest match rather than the first.
      { href: "/dashboard/dc", labelKey: "nav.allDcs", icon: ListChecks, color: "text-sky-700" },
      // All DCs filtered to challans not yet confirmed. Not a page of its own:
      // a draft is an ordinary challan in an early state, and the list already
      // shows everything about it.
      {
        href: "/dashboard/dc?status=draft",
        labelKey: "nav.draftDcs",
        icon: FileClock,
        color: "text-slate-600",
        badge: "drafts",
      },
      {
        href: "/dashboard/dc/dispatched",
        labelKey: "nav.dispatchedDcs",
        icon: Send,
        color: "text-indigo-700",
      },
      // Print only: several issued DCs of one customer and one date on one sheet.
      {
        href: "/dashboard/dc/combined-print",
        labelKey: "dcCombined.menu",
        icon: Layers,
        color: "text-cyan-700",
      },
      {
        href: "/dashboard/stock",
        labelKey: "nav.stockBalance",
        icon: Boxes,
        color: "text-fuchsia-700",
        alsoUnder: ["/dashboard/balance"],
      },
      {
        href: "/dashboard/completed",
        labelKey: "nav.completedDcs",
        icon: CheckCircle2,
        color: "text-lime-700",
      },
      {
        href: "/dashboard/weight",
        labelKey: "nav.weightScrap",
        icon: Scale,
        color: "text-teal-700",
      },
      {
        href: "/dashboard/dc/history",
        labelKey: "nav.dcHistory",
        icon: CalendarRange,
        color: "text-orange-700",
      },
    ],
  },
  {
    labelKey: "nav.unfinishedWork",
    items: [
      {
        href: "/dashboard/reports/unfinished-work/dc-work",
        labelKey: "nav.unfinishedDcWork",
        icon: IndianRupee,
        color: "text-amber-700",
      },
      {
        href: "/dashboard/reports/unfinished-work/scrap",
        labelKey: "nav.unfinishedScrapReport",
        icon: Scale,
        color: "text-teal-700",
      },
    ],
  },
  {
    labelKey: "nav.billingScrapReports",
    items: [
      {
        href: "/dashboard/reports/billing-scrap",
        labelKey: "nav.billingScrapReport",
        icon: BarChart3,
        color: "text-violet-700",
      },
    ],
  },
  {
    labelKey: "nav.records",
    items: [
      {
        href: "/dashboard/customers",
        labelKey: "nav.customers",
        icon: Users,
        color: "text-cyan-700",
      },
      {
        href: "/dashboard/invoices",
        labelKey: "nav.billing",
        icon: Receipt,
        color: "text-violet-700",
      },
      {
        // A report: behind the Billing PIN, like everything under /dashboard/reports.
        href: "/dashboard/reports/customer-statement",
        labelKey: "nav.customerStatement",
        icon: FileText,
        color: "text-emerald-700",
      },
    ],
  },
  {
    labelKey: "nav.admin",
    adminOnly: true,
    items: [
      { href: "/dashboard/costs", labelKey: "nav.costs", icon: Wallet, color: "text-rose-700" },
      {
        href: "/dashboard/reports/outstanding",
        labelKey: "nav.reports",
        icon: BarChart3,
        color: "text-orange-700",
      },
      {
        href: "/dashboard/settings/dc-numbers",
        labelKey: "nav.dcNumbers",
        icon: Hash,
        color: "text-slate-600",
      },
      {
        href: "/dashboard/settings/components",
        labelKey: "nav.componentsMaterials",
        icon: Settings,
        color: "text-slate-600",
      },
      {
        href: "/dashboard/settings/billing",
        labelKey: "nav.billingDetails",
        icon: FileText,
        color: "text-slate-600",
      },
      {
        href: "/dashboard/settings/invoice-numbers",
        labelKey: "nav.invoiceNumbers",
        icon: ListOrdered,
        color: "text-slate-600",
      },
      {
        href: "/dashboard/settings/rates",
        labelKey: "nav.rateList",
        icon: IndianRupee,
        color: "text-slate-600",
      },
      {
        href: "/dashboard/settings/scrap-rates",
        labelKey: "nav.scrapRates",
        icon: Scale,
        color: "text-teal-700",
      },
      {
        href: "/dashboard/settings/weight-master",
        labelKey: "nav.weightMaster",
        icon: Scale,
        color: "text-slate-600",
      },
    ],
  },
];

/**
 * Which nav entry owns the current page.
 *
 * Resolved across every entry at once and won by the longest match, because
 * "All DCs" is a prefix of both entry points listed above it and would
 * otherwise light up whenever either of them was open. An entry whose href
 * carries a query matches only while every value in it is present, so Draft
 * DCs lights up on the drafts view and All DCs on the unfiltered list, though
 * both are the same page.
 */
function activeHref(pathname: string, search: URLSearchParams, items: NavItem[]): string | null {
  let best: NavItem | null = null;
  for (const item of items) {
    const [path, query] = item.href.split("?");
    const wanted = new URLSearchParams(query ?? "");
    if ([...wanted].some(([key, value]) => search.get(key) !== value)) continue;

    const paths = [path, ...(item.alsoUnder ?? [])];
    const hit = item.exact
      ? paths.includes(pathname)
      : paths.some((p) => pathname === p || pathname.startsWith(p + "/"));
    if (!hit) continue;
    if (!best || item.href.length > best.href.length) best = item;
  }
  return best?.href ?? null;
}

export function AppSidebar({
  fullName,
  email,
  role,
  draftCount,
}: {
  fullName: string | null;
  email: string | null;
  role: UserRole;
  /** Challans still in draft, shown beside Draft DCs. */
  draftCount: number;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { t } = useI18n();
  const { isMobile, setOpenMobile } = useSidebar();
  const [menuQuery, setMenuQuery] = useState("");
  const groups = NAV.filter((group) => !group.adminOnly || role === "admin");
  const normalizedMenuQuery = menuQuery.trim().toLocaleLowerCase();
  const visibleGroups = groups
    .map((group) => {
      if (!normalizedMenuQuery) return group;
      const groupMatches = t(group.labelKey).toLocaleLowerCase().includes(normalizedMenuQuery);
      const items = groupMatches
        ? group.items
        : group.items.filter((item) =>
            t(item.labelKey).toLocaleLowerCase().includes(normalizedMenuQuery)
          );
      return { ...group, items };
    })
    .filter((group) => group.items.length > 0);
  const active = activeHref(
    pathname,
    new URLSearchParams(searchParams.toString()),
    groups.flatMap((group) => group.items)
  );

  // On a phone the nav is a sheet over the page, and it stayed open after a
  // tap — the page had navigated, but the sidebar was still covering it, so
  // nothing looked like it had happened. Closing it hands the page straight
  // over. On desktop the sidebar is permanent and nothing needs to close.
  function closeOnMobile() {
    if (isMobile) setOpenMobile(false);
  }
  const displayName = fullName || email || "User";
  const initials = displayName.slice(0, 2).toUpperCase();

  return (
    <Sidebar>
      <div className="flex h-full min-h-0 w-full flex-col bg-[#F8F7F2] text-slate-800">
      <SidebarHeader className="border-b border-slate-200 bg-gradient-to-r from-[#FFE5D8] via-[#F2E7FF] to-[#E7E9FF]">
        <div className="flex items-center gap-2 px-2 py-1.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-gradient-to-br from-emerald-500 to-teal-600 text-sm font-bold text-white shadow-sm shadow-emerald-500/30">
            OE
          </div>
          <div className="flex flex-col leading-tight">
            <span className="text-sm font-semibold text-slate-900">Oviya Engineers</span>
            <span className="text-xs text-slate-600">{t("nav.internalSystem")}</span>
          </div>
        </div>
      </SidebarHeader>
      {/* The menu is longer than a laptop screen for an admin, and the kit
          hides the scroll bar, so there was no sign more entries sat below.
          sidebar-scroll brings back a slim bar (globals.css). */}
      <SidebarContent className="sidebar-scroll">
        <div className="sticky top-0 z-10 bg-[#F8F7F2] px-2 pb-2 pt-1">
          <div className="relative">
            <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-500" />
            <Input
              value={menuQuery}
              onChange={(event) => setMenuQuery(event.target.value)}
              placeholder={t("nav.searchMenu")}
              aria-label={t("nav.searchMenu")}
              className="h-10 border-slate-300 bg-white pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-500 focus-visible:border-violet-500 focus-visible:ring-violet-500/30"
            />
            {menuQuery && (
              <button
                type="button"
                aria-label={t("common.clearSearch")}
                onClick={() => setMenuQuery("")}
                className="absolute top-1 right-1 flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
        {visibleGroups.length ? visibleGroups.map((group) => {
          const style = GROUP_STYLE[group.labelKey] ?? GROUP_STYLE["nav.menu"];
          return (
          <SidebarGroup key={group.labelKey} className={cn("mx-2 mb-2 rounded-xl border-l-4 px-1 py-1.5", style.panel)}>
            <SidebarGroupLabel className={cn("h-8 gap-2 px-2 text-[11px] font-bold uppercase tracking-wide", style.heading)}>
              <style.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t(group.labelKey)}</span>
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const isActive = active === item.href;
                  const count = item.badge === "drafts" ? draftCount : 0;
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        render={<Link href={item.href} onClick={closeOnMobile} />}
                        isActive={isActive}
                        style={isActive ? { backgroundColor: style.activeBackground, color: "#10233F" } : undefined}
                        className={cn(
                          // Roomy enough to tap in the mobile sheet; the compact
                          // desktop height is kept from md up.
                          "relative h-11 rounded-lg px-2 text-sm font-medium text-slate-800 transition-colors hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-violet-500 md:h-9",
                          style.hover,
                          isActive &&
                            cn(style.active, "font-semibold shadow-md ring-2 ring-inset ring-white/70 before:absolute before:inset-y-1 before:left-0 before:w-1 before:rounded-r-full before:bg-amber-300")
                        )}
                      >
                        <item.icon className={item.color} style={isActive ? { color: "#10233F" } : undefined} />
                        <span>{t(item.labelKey)}</span>
                      </SidebarMenuButton>
                      {/* Shown only when something is waiting, so an empty
                          badge never reads as a figure to act on. The kit
                          places a badge with a rule keyed to the button's
                          size, which outranked plain centring: on the 44px
                          mobile row it sat 16px high, on the line with All
                          DCs, and read as that entry's count. Set with the
                          same rule instead: 12px down the mobile row, 6px
                          down the 32px desktop one, centred on both. */}
                      {count > 0 && (
                        <SidebarMenuBadge
                          className="bg-amber-100 text-amber-900 peer-data-[size=default]/menu-button:top-3 md:peer-data-[size=default]/menu-button:top-1.5"
                          aria-label={
                            count === 1 ? t("nav.draftCountOne") : t("nav.draftCount", { count })
                          }
                        >
                          {count}
                        </SidebarMenuBadge>
                      )}
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        );
        }) : (
          <p className="px-4 py-6 text-center text-sm text-slate-600">{t("common.noResults")}</p>
        )}
      </SidebarContent>
      <SidebarFooter className="border-t border-slate-200 bg-white/70">
        <div className="flex items-center gap-2 px-2 py-1.5">
          <Avatar className="h-8 w-8">
            <AvatarFallback className="bg-gradient-to-br from-fuchsia-100 to-violet-100 text-xs font-semibold text-violet-900">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-col leading-tight">
            <span className="truncate text-sm font-medium text-slate-900">{displayName}</span>
            <span className="text-xs font-medium text-amber-800">
              {role === "admin" ? t("nav.roleAdmin") : t("nav.roleStaff")}
            </span>
          </div>
        </div>
        {/* Each person's own Billing & Weight PIN, so it sits with the account
            rather than in the admin-only settings. */}
        <SidebarMenuButton
          render={<Link href="/dashboard/settings/security" onClick={closeOnMobile} />}
          isActive={pathname === "/dashboard/settings/security"}
          className="h-11 w-full rounded-lg text-sm text-slate-700 hover:bg-slate-100 hover:text-slate-950 md:h-9"
        >
          <ShieldCheck className="text-emerald-700" />
          <span>{t("security.menu")}</span>
        </SidebarMenuButton>
        <form action={logoutAction}>
          <SidebarMenuButton
            type="submit"
            className="h-11 w-full rounded-lg text-sm text-slate-700 hover:bg-slate-100 hover:text-slate-950 md:h-9"
          >
            <LogOut className="text-rose-700" />
            <span>{t("nav.logOut")}</span>
          </SidebarMenuButton>
        </form>
      </SidebarFooter>
      </div>
    </Sidebar>
  );
}
