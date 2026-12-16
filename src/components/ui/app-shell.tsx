"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import type { MembershipRole } from "@/generated/prisma/client";
import { LogoutButton } from "@/features/auth/components/logout-button";
import { UI_STRINGS } from "@/lib/strings";

export interface NavItem {
  href: string;
  label: string;
}

/**
 * Returns the navigation links visible for the authenticated role (IMPL-01).
 * STAFF sees only Meal Check; OWNER sees Meal Check, Students, Reports, and Staff.
 */
export function getNavItemsForRole(role: MembershipRole): NavItem[] {
  const items: NavItem[] = [{ href: "/meal-check", label: UI_STRINGS.nav.mealCheck }];
  if (role === "OWNER") {
    items.push(
      { href: "/students", label: UI_STRINGS.nav.students },
      { href: "/reports/daily", label: UI_STRINGS.nav.reports },
      { href: "/staff", label: UI_STRINGS.nav.staff },
    );
  }
  return items;
}

export interface AppShellProps {
  cafeteriaName: string;
  userFullName: string;
  role: MembershipRole;
  children: ReactNode;
}

/**
 * Mobile-first (360px+) application shell with >= 44px touch targets,
 * role-aware navigation, keyboard skip link, and zero horizontal overflow.
 */
export function AppShell({ cafeteriaName, userFullName, role, children }: AppShellProps) {
  const pathname = usePathname();
  const navItems = getNavItemsForRole(role);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-slate-900 focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-white"
      >
        {UI_STRINGS.skipToContent}
      </a>

      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
          <div className="min-w-0">
            <p className="truncate text-base font-semibold text-slate-900">{cafeteriaName}</p>
            <p className="truncate text-xs text-slate-600">
              {userFullName} &middot; {role}
            </p>
          </div>
          <LogoutButton />
        </div>

        {navItems.length > 1 ? (
          <nav
            aria-label={UI_STRINGS.nav.primaryLabel}
            className="mx-auto grid w-full max-w-2xl grid-cols-4 border-t border-slate-200 bg-slate-50"
          >
            {navItems.map((item) => {
              const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={[
                    "flex min-h-11 items-center justify-center px-2 py-2 text-center text-xs font-semibold transition sm:text-sm",
                    "focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-slate-900",
                    isActive
                      ? "border-b-2 border-slate-900 bg-white text-slate-900"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                  ].join(" ")}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        ) : null}
      </header>

      <main id="main-content" className="mx-auto w-full max-w-2xl flex-1 px-3 py-4 sm:px-4 sm:py-6">
        {children}
      </main>
    </div>
  );
}
