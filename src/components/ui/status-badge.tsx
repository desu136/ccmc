import { UI_STRINGS } from "@/lib/strings";

export type BadgeStatus = keyof typeof UI_STRINGS.badges;

const BADGE_TONES: Record<BadgeStatus, string> = {
  ACTIVE: "bg-emerald-100 text-emerald-900 border-emerald-300",
  AVAILABLE: "bg-emerald-100 text-emerald-900 border-emerald-300",
  CONFIRMED: "bg-emerald-100 text-emerald-900 border-emerald-300",
  SERVED: "bg-sky-100 text-sky-900 border-sky-300",
  DRAFT: "bg-slate-100 text-slate-800 border-slate-300",
  PENDING: "bg-amber-100 text-amber-900 border-amber-300",
  SUSPENDED: "bg-amber-100 text-amber-900 border-amber-300",
  INACTIVE: "bg-slate-200 text-slate-800 border-slate-400",
  UNAVAILABLE: "bg-slate-200 text-slate-800 border-slate-400",
  EXPIRED: "bg-red-100 text-red-900 border-red-300",
  CANCELLED: "bg-red-100 text-red-900 border-red-300",
  FAILED: "bg-red-100 text-red-900 border-red-300",
  VOIDED: "bg-red-100 text-red-900 border-red-300",
  REFUNDED: "bg-purple-100 text-purple-900 border-purple-300",
};

export interface StatusBadgeProps {
  status: BadgeStatus;
  label?: string;
}

/** High-contrast status pill using consistent SRS terminology (NFR-USE-03). */
export function StatusBadge({ status, label }: StatusBadgeProps) {
  return (
    <span
      className={[
        "inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-semibold uppercase tracking-wide",
        BADGE_TONES[status],
      ].join(" ")}
    >
      {label ?? UI_STRINGS.badges[status]}
    </span>
  );
}
