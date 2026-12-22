"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import type { MembershipRole } from "@/generated/prisma/client";
import {
  DashboardIcon,
  StudentsIcon,
  TransactionsIcon,
  UtensilsIcon,
} from "@/components/ui/icons";
import { LogoutButton } from "@/features/auth/components/logout-button";
import { OwnerAccountMenu } from "@/features/account/components/owner-account-menu";
import { UI_STRINGS } from "@/lib/strings";

export interface NavItem {
  href: string;
  label: string;
}

/**
 * Returns the primary navigation links for the authenticated cafeteria owner.
 */
export function getNavItemsForRole(role: MembershipRole): NavItem[] {
  if (role !== "OWNER") {
    return [{ href: "/dashboard", label: UI_STRINGS.nav.dashboard }];
  }

  return [
    { href: "/dashboard", label: UI_STRINGS.nav.dashboard },
    { href: "/students", label: UI_STRINGS.nav.students },
    { href: "/transactions", label: UI_STRINGS.nav.transactions },
  ];
}

function NavIcon({ href, className }: { href: string; className?: string }) {
  if (href === "/dashboard") return <DashboardIcon className={className} />;
  if (href === "/students") return <StudentsIcon className={className} />;
  return <TransactionsIcon className={className} />;
}

function isNavItemActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function getPageHeading(pathname: string): string {
  if (pathname.startsWith("/students")) return UI_STRINGS.nav.students;
  if (pathname.startsWith("/transactions")) return UI_STRINGS.nav.transactions;
  if (pathname.startsWith("/profile")) return UI_STRINGS.nav.profile;
  return UI_STRINGS.nav.dashboard;
}

export interface AppShellProps {
  cafeteriaName: string;
  userFullName: string;
  role: MembershipRole;
  children: ReactNode;
}

/**
 * Responsive application shell:
 * - Mobile (< md): compact sticky top header + bottom tab bar
 * - Desktop (md+): fixed left sidebar with brand, nav tabs, and owner sign-out
 */
export function AppShell({ cafeteriaName, userFullName, role, children }: AppShellProps) {
  const pathname = usePathname();
  const navItems = getNavItemsForRole(role);

  return (
    <div className="flex min-h-screen bg-[#f6f4ef] text-stone-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-xl focus:bg-emerald-950 focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white"
      >
        {UI_STRINGS.skipToContent}
      </a>

      {/* Desktop Sidebar (md+) */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-stone-200/90 bg-white md:flex lg:w-64">
        <div className="flex items-center gap-3 border-b border-stone-100 px-4 py-4">
          <Link
            href="/dashboard"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-900 text-amber-100 shadow-xs transition hover:bg-emerald-800"
            aria-label={cafeteriaName}
          >
            <UtensilsIcon className="h-5 w-5" />
          </Link>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-tight text-stone-900">
              {cafeteriaName}
            </p>
            <p className="truncate text-xs font-medium text-stone-500">Owner Panel</p>
          </div>
        </div>

        <nav
          aria-label={UI_STRINGS.nav.primaryLabel}
          className="flex-1 space-y-1 overflow-y-auto px-3 py-4"
        >
          {navItems.map((item) => {
            const isActive = isNavItemActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={[
                  "flex min-h-10 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800",
                  isActive
                    ? "bg-emerald-900 text-white shadow-xs"
                    : "text-stone-700 hover:bg-stone-100 hover:text-stone-950",
                ].join(" ")}
              >
                <NavIcon
                  href={item.href}
                  className={["h-4 w-4 shrink-0", isActive ? "text-amber-200" : "text-stone-500"].join(
                    " ",
                  )}
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-stone-100 p-4">
          <LogoutButton fullWidth />
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Header (< md) */}
        <header className="sticky top-0 z-30 border-b border-stone-200/90 bg-white/95 backdrop-blur-sm md:hidden">
          <div className="flex items-center justify-between gap-2 px-3 py-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <Link
                href="/dashboard"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-900 text-amber-100 shadow-xs"
                aria-label={cafeteriaName}
              >
                <UtensilsIcon className="h-4 w-4" />
              </Link>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold tracking-tight text-stone-900">
                  {cafeteriaName}
                </p>
                <p className="truncate text-[11px] font-medium text-stone-500">{userFullName}</p>
              </div>
            </div>
            <OwnerAccountMenu fullName={userFullName} role={role} />
          </div>
        </header>

        {/* Desktop Header Separator Bar (md+) */}
        <header className="sticky top-0 z-20 hidden h-[73px] items-center justify-between border-b border-stone-200/90 bg-white/95 px-5 backdrop-blur-sm md:flex lg:px-6">
          <div className="min-w-0">
            <p className="truncate text-base font-bold tracking-tight text-stone-900">
              {getPageHeading(pathname)}
            </p>
            <p className="truncate text-xs text-stone-500">{cafeteriaName}</p>
          </div>
          <OwnerAccountMenu fullName={userFullName} role={role} />
        </header>

        <main
          id="main-content"
          className="w-full flex-1 px-3 pt-4 pb-20 sm:px-5 md:px-5 md:py-5 md:pb-8 lg:px-6"
        >
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation (< md) */}
      <nav
        aria-label={`${UI_STRINGS.nav.primaryLabel} mobile`}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm md:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-3">
          {navItems.map((item) => {
            const isActive = isNavItemActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={[
                  "flex min-h-13 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-center text-[11px] font-semibold transition",
                  "focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-emerald-800",
                  isActive ? "text-emerald-900" : "text-stone-500 hover:text-stone-900",
                ].join(" ")}
              >
                <span
                  className={[
                    "flex h-6 w-11 items-center justify-center rounded-full transition",
                    isActive ? "bg-emerald-100 text-emerald-900" : "bg-transparent",
                  ].join(" ")}
                >
                  <NavIcon href={item.href} className="h-4 w-4" />
                </span>
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
