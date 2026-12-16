"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function AppErrorBoundary({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto my-8 max-w-md rounded-xl border border-red-200 bg-white p-6 shadow-sm">
      <h1 className="text-xl font-semibold text-slate-900">Unable to load this page</h1>
      <p className="mt-2 text-sm text-slate-600">
        You may not have permission to view this page, or the server could not complete your
        request.
      </p>
      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <Button type="button" onClick={() => reset()} className="w-full sm:w-auto">
          Try again
        </Button>
        <Link
          href="/meal-check"
          className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-3 text-base font-semibold text-slate-900 hover:bg-slate-100"
        >
          Back to Meal Check
        </Link>
      </div>
    </div>
  );
}
