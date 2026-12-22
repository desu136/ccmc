"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AlertTriangleIcon } from "@/components/ui/icons";

export default function RootErrorBoundary({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-4">
      <div className="w-full rounded-2xl border border-rose-200 bg-white p-6 shadow-md">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
            <AlertTriangleIcon className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-stone-900">Something went wrong</h1>
            <p className="mt-1.5 text-sm text-stone-600">
              The request could not be completed. Please try again.
            </p>
          </div>
        </div>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <Button type="button" onClick={() => reset()} className="w-full sm:w-auto">
            Try again
          </Button>
          <Link
            href="/login"
            className="inline-flex min-h-12 items-center justify-center rounded-xl border border-stone-300 bg-white px-4 py-3 text-base font-semibold text-stone-900 hover:bg-stone-50"
          >
            Go to Sign in
          </Link>
        </div>
      </div>
    </main>
  );
}
