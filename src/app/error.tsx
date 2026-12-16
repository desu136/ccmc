"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function RootErrorBoundary({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-4">
      <div className="w-full rounded-xl border border-red-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold text-slate-900">Something went wrong</h1>
        <p className="mt-2 text-sm text-slate-600">
          The request could not be completed. Please try again.
        </p>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <Button type="button" onClick={() => reset()} className="w-full sm:w-auto">
            Try again
          </Button>
          <Link
            href="/login"
            className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-3 text-base font-semibold text-slate-900 hover:bg-slate-100"
          >
            Go to Sign in
          </Link>
        </div>
      </div>
    </main>
  );
}
