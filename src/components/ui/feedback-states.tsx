import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangleIcon, CheckCircleIcon, SearchIcon, XCircleIcon } from "@/components/ui/icons";
import { UI_STRINGS } from "@/lib/strings";

export type BannerTone = "success" | "validation-error" | "network-error" | "info";

const BANNER_CLASSES: Record<BannerTone, string> = {
  success: "border-emerald-300 bg-emerald-50 text-emerald-950",
  "validation-error": "border-rose-300 bg-rose-50 text-rose-950",
  "network-error": "border-amber-400 bg-amber-50 text-amber-950",
  info: "border-stone-300 bg-stone-100 text-stone-900",
};

function BannerIcon({ tone }: { tone: BannerTone }) {
  if (tone === "success") {
    return <CheckCircleIcon className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />;
  }
  if (tone === "validation-error") {
    return <XCircleIcon className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />;
  }
  return <AlertTriangleIcon className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />;
}

/**
 * Visible feedback banner covering success, validation-error, network-error,
 * and informational states (SRS 4.1, NFR-USE-04).
 */
export function StatusBanner({
  tone,
  title,
  message,
  action,
}: {
  tone: BannerTone;
  title?: string;
  message: string;
  action?: ReactNode;
}) {
  const isError = tone === "validation-error" || tone === "network-error";

  return (
    <div
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
      className={["rounded-2xl border px-4 py-3.5 text-base shadow-2xs", BANNER_CLASSES[tone]].join(
        " ",
      )}
    >
      <div className="flex items-start gap-3">
        <BannerIcon tone={tone} />
        <div className="min-w-0 flex-1">
          {title ? <p className="font-semibold">{title}</p> : null}
          <p className={title ? "mt-0.5 text-sm" : "text-sm font-medium sm:text-base"}>
            {message}
          </p>
        </div>
      </div>
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

export function LoadingState({ label = UI_STRINGS.states.loadingDefault }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-24 items-center justify-center gap-3 rounded-2xl border border-stone-200 bg-white px-4 py-6 text-base font-medium text-stone-700 shadow-2xs"
    >
      <span
        className="h-5 w-5 animate-spin rounded-full border-2 border-stone-300 border-t-emerald-800"
        aria-hidden="true"
      />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({
  title = UI_STRINGS.states.emptyDefaultTitle,
  description = UI_STRINGS.states.emptyDefaultDescription,
  action,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-stone-300 bg-white px-5 py-8 text-center">
      <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-stone-100 text-stone-500">
        <SearchIcon className="h-5 w-5" />
      </div>
      <p className="text-base font-semibold text-stone-900">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-stone-600">{description}</p>
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function NetworkErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <StatusBanner
      tone="network-error"
      title="Connection problem"
      message={message}
      action={
        onRetry ? (
          <Button variant="secondary" onClick={onRetry} fullWidth>
            {UI_STRINGS.states.retryButton}
          </Button>
        ) : undefined
      }
    />
  );
}
