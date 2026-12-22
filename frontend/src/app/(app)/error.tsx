"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AlertTriangleIcon } from "@/components/ui/icons";

export default function AppErrorBoundary({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto my-8 max-w-md rounded-2xl border border-rose-200 bg-white p-6 shadow-md">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
          <AlertTriangleIcon className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-semibold text-stone-900">Unable to load this page</h1>
          <p className="mt-1.5 text-sm text-stone-600">
            You may not have permission to view this page, or the server could not complete your
            request.
          </p>
        </div>
      </div>
      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <Button type="button" onClick={() => reset()} className="w-full sm:w-auto">
          Try again
        </Button>
        <Link
          href="/dashboard"
          className="inline-flex min-h-12 items-center justify-center rounded-xl border border-stone-300 bg-white px-4 py-3 text-base font-semibold text-stone-900 hover:bg-stone-50"
        >
          Back to Dashboard
        </Link>
      </div>
    </div>
  );
}
