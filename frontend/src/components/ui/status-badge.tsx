import { UI_STRINGS } from "@/lib/strings";

export type BadgeStatus = keyof typeof UI_STRINGS.badges;

const BADGE_TONES: Record<BadgeStatus, string> = {
  ACTIVE: "bg-emerald-50 text-emerald-900 border-emerald-300/80",
  INACTIVE: "bg-stone-200 text-stone-800 border-stone-300",
  CREDIT: "bg-emerald-50 text-emerald-900 border-emerald-300/80",
  DEBIT: "bg-rose-50 text-rose-900 border-rose-300/80",
};

const DOT_TONES: Record<BadgeStatus, string> = {
  ACTIVE: "bg-emerald-600",
  INACTIVE: "bg-stone-500",
  CREDIT: "bg-emerald-600",
  DEBIT: "bg-rose-600",
};

export interface StatusBadgeProps {
  status: BadgeStatus;
  label?: string;
}

/** High-contrast status pill with consistent terminology. */
export function StatusBadge({ status, label }: StatusBadgeProps) {
  return (
    <span
      className={[
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold tracking-wide",
        BADGE_TONES[status],
      ].join(" ")}
    >
      <span className={["h-1.5 w-1.5 rounded-full", DOT_TONES[status]].join(" ")} aria-hidden="true" />
      <span>{label ?? UI_STRINGS.badges[status]}</span>
    </span>
  );
}
