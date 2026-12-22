"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDownIcon, LogOutIcon, UserIcon } from "@/components/ui/icons";
import { UI_STRINGS } from "@/lib/strings";

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "OW";
  if (parts.length === 1) return (parts[0]?.slice(0, 2) ?? "OW").toUpperCase();
  return `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase();
}

export interface OwnerAccountMenuProps {
  fullName: string;
  role: string;
}

/**
 * Header account dropdown with an initials-based avatar and quick links to
 * My Profile, Change Password, and Sign Out.
 */
export function OwnerAccountMenu({ fullName, role }: OwnerAccountMenuProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  async function handleSignOut() {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setOpen(false);
      router.push("/login");
      router.refresh();
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Owner account menu"
        className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full border border-stone-200 bg-stone-50 py-1 pr-2.5 pl-1 text-left transition hover:border-stone-300 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
      >
        <span
          aria-hidden="true"
          className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-900 text-xs font-bold text-amber-100"
        >
          {getInitials(fullName)}
        </span>
        <span className="hidden max-w-36 truncate text-xs font-semibold text-stone-800 sm:inline">
          {fullName}
        </span>
        <ChevronDownIcon className="h-3.5 w-3.5 text-stone-500" />
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 z-40 mt-2 w-56 origin-top-right overflow-hidden rounded-2xl border border-stone-200 bg-white py-1.5 shadow-lg shadow-stone-900/10"
        >
          <div className="border-b border-stone-100 px-3.5 py-2.5">
            <p className="truncate text-sm font-semibold text-stone-900">{fullName}</p>
            <p className="truncate text-xs text-stone-500">{role}</p>
          </div>

          <div className="py-1">
            <Link
              href="/profile"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex min-h-10 items-center gap-2.5 px-3.5 py-2 text-sm font-medium text-stone-800 transition hover:bg-stone-50"
            >
              <UserIcon className="h-4 w-4 text-stone-500" />
              <span>{UI_STRINGS.nav.profile}</span>
            </Link>
          </div>

          <div className="border-t border-stone-100 pt-1">
            <button
              type="button"
              role="menuitem"
              disabled={isSigningOut}
              onClick={() => void handleSignOut()}
              className="flex min-h-10 w-full cursor-pointer items-center gap-2.5 px-3.5 py-2 text-left text-sm font-medium text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
            >
              <LogOutIcon className="h-4 w-4" />
              <span>
                {isSigningOut ? UI_STRINGS.auth.signingOutButton : UI_STRINGS.auth.signOutButton}
              </span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
