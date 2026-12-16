import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { UI_STRINGS } from "@/lib/strings";

export type BannerTone = "success" | "validation-error" | "network-error" | "info";

const BANNER_CLASSES: Record<BannerTone, string> = {
  success: "border-emerald-300 bg-emerald-50 text-emerald-950",
  "validation-error": "border-red-300 bg-red-50 text-red-950",
  "network-error": "border-amber-400 bg-amber-50 text-amber-950",
  info: "border-slate-300 bg-slate-100 text-slate-900",
};

export interface StatusBannerProps {
  tone: BannerTone;
  title?: string;
  message: string;
  action?: ReactNode;
}

/**
 * Visible feedback banner covering success, validation-error, network-error,
 * and informational states (SRS 4.1, NFR-USE-04).
 */
export function StatusBanner({ tone, title, message, action }: StatusBannerProps) {
  const isError = tone === "validation-error" || tone === "network-error";

  return (
    <div
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
      className={["rounded-xl border px-4 py-3 text-base", BANNER_CLASSES[tone]].join(" ")}
    >
      {title ? <p className="font-semibold">{title}</p> : null}
      <p className={title ? "mt-0.5 text-sm" : "font-medium"}>{message}</p>
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

export function LoadingState({ label = UI_STRINGS.states.loadingDefault }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-24 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-6 text-base font-medium text-slate-700"
    >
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
    <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-8 text-center">
      <p className="text-base font-semibold text-slate-900">{title}</p>
      <p className="mt-1 text-sm text-slate-600">{description}</p>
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
