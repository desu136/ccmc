import type { ButtonHTMLAttributes, Ref } from "react";

export type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-emerald-900 text-white shadow-xs hover:bg-emerald-800 active:bg-emerald-950 border border-transparent",
  secondary:
    "bg-white text-stone-900 border border-stone-300 shadow-2xs hover:bg-stone-50 hover:border-stone-400 active:bg-stone-100",
  danger:
    "bg-rose-700 text-white shadow-xs hover:bg-rose-800 active:bg-rose-900 border border-transparent",
  ghost:
    "bg-transparent text-stone-800 border border-transparent hover:bg-stone-100 active:bg-stone-200",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-8 sm:min-h-9 rounded-lg px-2.5 py-1.5 text-xs sm:px-3 sm:text-sm gap-1.5",
  md: "min-h-10 sm:min-h-10 rounded-xl px-3.5 py-2 text-sm sm:px-4 sm:py-2 gap-1.5",
  lg: "min-h-11 rounded-xl px-4 py-2.5 text-sm sm:px-5 sm:text-base gap-2",
};

/**
 * High-contrast, balanced button component sized cleanly for both mobile and desktop viewports.
 */
export function Button({
  variant = "primary",
  size = "md",
  fullWidth = false,
  className = "",
  type = "button",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={[
        "inline-flex cursor-pointer items-center justify-center whitespace-nowrap font-semibold transition duration-150",
        "active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800",
        "disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100",
        fullWidth ? "w-full" : "",
        SIZE_CLASSES[size],
        VARIANT_CLASSES[variant],
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      {children}
    </button>
  );
}
