"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  BarChart3,
  CalendarClock,
  CalendarDays,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  PiggyBank,
  Plus,
  Settings,
  Target,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { BrandMark } from "./ui";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/daily-pool", label: "Daily Pool", icon: CalendarDays },
  { href: "/transactions", label: "Ledger", icon: ArrowLeftRight },
  { href: "/emis", label: "EMIs & Bills", icon: CalendarClock },
  { href: "/budgets", label: "Budgets", icon: Target },
  { href: "/savings", label: "Savings", icon: PiggyBank },
  { href: "/accounts", label: "Vaults", icon: Landmark },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({
  children,
  onQuickAdd,
  userName,
}: {
  children: React.ReactNode;
  onQuickAdd?: () => void;
  userName?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);

  async function handleLogout() {
    await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-neutral-50 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-neutral-200 lg:bg-white">
        <div className="flex h-18 items-center border-b border-neutral-100 px-5">
          <Link href="/dashboard">
            <BrandMark showSubtitle />
          </Link>
        </div>

        <div className="px-4 pt-4">
          {onQuickAdd ? (
            <button
              type="button"
              onClick={onQuickAdd}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-neutral-950 text-xs font-semibold uppercase tracking-[0.08em] text-white transition-all hover:bg-neutral-800 active:scale-[0.98] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Log Entry
            </button>
          ) : (
            <Link
              href="/transactions"
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-neutral-950 text-xs font-semibold uppercase tracking-[0.08em] text-white transition-all hover:bg-neutral-800 active:scale-[0.98]"
            >
              <Plus className="h-4 w-4" />
              Log Entry
            </Link>
          )}
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all active:scale-[0.98]",
                  active
                    ? "bg-neutral-950 text-white"
                    : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950"
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4",
                    active ? "text-white" : "text-neutral-400"
                  )}
                />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-neutral-100 p-3">
          {userName && (
            <div className="mb-2 flex items-center gap-2.5 rounded-xl bg-neutral-50 px-3 py-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-950 font-display text-sm italic text-white">
                {userName.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-neutral-950">
                  {userName}
                </p>
                <p className="text-[10px] uppercase tracking-[0.12em] text-neutral-400">
                  Personal Vault
                </p>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="flex h-10 w-full items-center gap-3 rounded-xl px-3.5 text-xs font-semibold uppercase tracking-[0.08em] text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-950 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile Sticky Header */}
      <header className="safe-area-pt sticky top-0 z-30 flex h-14 items-center justify-between border-b border-neutral-200/80 bg-white/90 px-4 backdrop-blur-md lg:hidden">
        <Link href="/dashboard" className="active:opacity-70">
          <BrandMark size="sm" />
        </Link>
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-900 active:scale-95 transition-transform"
          aria-label="Open menu"
        >
          <Menu className="h-4 w-4" />
        </button>
      </header>

      {/* Mobile Slide-Over Menu Drawer */}
      {drawerOpen && (
        <div
          className="animate-fade-in fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] lg:hidden"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="safe-area-pt safe-area-pb ml-auto flex h-full w-76 max-w-[85vw] flex-col bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-6 flex items-center justify-between">
              <BrandMark size="sm" showSubtitle />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 text-neutral-600 active:scale-95"
                aria-label="Close menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {userName && (
              <div className="mb-4 flex items-center gap-3 rounded-2xl bg-neutral-950 p-3.5 text-white">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white font-display text-base italic text-neutral-950">
                  {userName.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{userName}</p>
                  <p className="text-[10px] uppercase tracking-[0.14em] text-neutral-400">
                    Kaval Member
                  </p>
                </div>
              </div>
            )}

            <nav className="flex-1 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    className={cn(
                      "flex h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-all active:scale-[0.98]",
                      active
                        ? "bg-neutral-950 text-white"
                        : "text-neutral-700 hover:bg-neutral-100"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-4 w-4",
                        active ? "text-white" : "text-neutral-400"
                      )}
                    />
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={handleLogout}
              className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-neutral-300 text-xs font-semibold uppercase tracking-[0.1em] text-neutral-900 active:scale-[0.98]"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="safe-bottom min-w-0 flex-1 lg:pl-64">
        <div className="mx-auto max-w-5xl px-4 py-5 sm:px-6 lg:px-10 lg:py-8">
          {children}
        </div>
      </main>

      {/* Mobile Floating Dock Navigation */}
      <nav className="safe-area-pb fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200/90 bg-white/95 px-2 backdrop-blur-md lg:hidden">
        <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center">
          <Link
            href="/dashboard"
            className={cn(
              "flex flex-col items-center justify-center gap-1 py-1.5 transition-all active:scale-95",
              pathname === "/dashboard" ? "text-neutral-950" : "text-neutral-400"
            )}
          >
            <LayoutDashboard className="h-[19px] w-[19px]" strokeWidth={pathname === "/dashboard" ? 2.4 : 1.8} />
            <span className="text-[10px] font-semibold tracking-wide">Home</span>
          </Link>

          <Link
            href="/transactions"
            className={cn(
              "flex flex-col items-center justify-center gap-1 py-1.5 transition-all active:scale-95",
              pathname === "/transactions" ? "text-neutral-950" : "text-neutral-400"
            )}
          >
            <ArrowLeftRight className="h-[19px] w-[19px]" strokeWidth={pathname === "/transactions" ? 2.4 : 1.8} />
            <span className="text-[10px] font-semibold tracking-wide">Ledger</span>
          </Link>

          <div className="flex items-center justify-center">
            {onQuickAdd ? (
              <button
                type="button"
                onClick={onQuickAdd}
                className="flex h-12 w-12 -translate-y-2.5 items-center justify-center rounded-2xl bg-neutral-950 text-white shadow-[0_8px_20px_rgba(0,0,0,0.28)] ring-4 ring-white transition-transform active:scale-90 cursor-pointer"
                aria-label="Log transaction"
              >
                <Plus className="h-5 w-5" strokeWidth={2.5} />
              </button>
            ) : (
              <Link
                href="/transactions"
                className="flex h-12 w-12 -translate-y-2.5 items-center justify-center rounded-2xl bg-neutral-950 text-white shadow-[0_8px_20px_rgba(0,0,0,0.28)] ring-4 ring-white transition-transform active:scale-90"
                aria-label="Log transaction"
              >
                <Plus className="h-5 w-5" strokeWidth={2.5} />
              </Link>
            )}
          </div>

          <Link
            href="/emis"
            className={cn(
              "flex flex-col items-center justify-center gap-1 py-1.5 transition-all active:scale-95",
              pathname === "/emis" ? "text-neutral-950" : "text-neutral-400"
            )}
          >
            <CalendarClock className="h-[19px] w-[19px]" strokeWidth={pathname === "/emis" ? 2.4 : 1.8} />
            <span className="text-[10px] font-semibold tracking-wide">EMIs</span>
          </Link>

          <Link
            href="/analytics"
            className={cn(
              "flex flex-col items-center justify-center gap-1 py-1.5 transition-all active:scale-95",
              pathname === "/analytics" ? "text-neutral-950" : "text-neutral-400"
            )}
          >
            <BarChart3 className="h-[19px] w-[19px]" strokeWidth={pathname === "/analytics" ? 2.4 : 1.8} />
            <span className="text-[10px] font-semibold tracking-wide">Stats</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
