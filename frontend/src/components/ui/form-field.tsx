import type { InputHTMLAttributes, Ref } from "react";

export interface FormFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  error?: string | null;
  hint?: string;
  ref?: Ref<HTMLInputElement>;
}

/**
 * Mobile-first form input (>= 48px height, 16px text to prevent iOS zoom)
 * with accessible label, hint, and inline validation error rendering.
 */
export function FormField({
  id,
  label,
  error,
  hint,
  className = "",
  ref,
  ...props
}: FormFieldProps) {
  const errorId = error ? `${id}-error` : undefined;
  const hintId = hint ? `${id}-hint` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold text-stone-800">
        {label}
      </label>
      <input
        ref={ref}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={[
          "block min-h-12 w-full rounded-xl border bg-white px-3.5 py-2.5 text-base text-stone-900 shadow-2xs transition",
          "placeholder:text-stone-400 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-emerald-800",
          "disabled:bg-stone-100 disabled:text-stone-500",
          error
            ? "border-rose-600 focus-visible:outline-rose-700"
            : "border-stone-300 hover:border-stone-400",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        {...props}
      />
      {hint && !error ? (
        <p id={hintId} className="text-xs text-stone-600">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="text-sm font-medium text-rose-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
