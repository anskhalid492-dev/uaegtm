"use client";

import { cx } from "./cx";
import { useFieldProps } from "./field";

const control =
  "block w-full rounded border border-line-strong bg-white px-3 text-sm text-ink placeholder:text-subtle hover:border-muted focus:border-brand-green focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand-green disabled:cursor-not-allowed disabled:bg-surface disabled:text-muted aria-invalid:border-danger";

export function Input({ className, ...rest }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...rest} {...useFieldProps(rest)} className={cx(control, "h-9", className)} />;
}

export function Textarea({ className, rows = 3, ...rest }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={rows} {...rest} {...useFieldProps(rest)} className={cx(control, "py-2 leading-relaxed", className)} />;
}

export function Select({ className, children, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...rest} {...useFieldProps(rest)} className={cx(control, "h-9 pe-8", className)}>
      {children}
    </select>
  );
}

/** Checkbox or radio with its own clickable label (not used inside Field). */
export function Choice({
  type = "checkbox",
  label,
  description,
  className,
  ...rest
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & { type?: "checkbox" | "radio"; label: React.ReactNode; description?: React.ReactNode }) {
  return (
    <label className={cx("flex items-start gap-2.5 text-sm", rest.disabled ? "cursor-not-allowed text-subtle" : "cursor-pointer", className)}>
      <input type={type} {...rest} className="mt-0.5 h-4 w-4 shrink-0 accent-brand-green" />
      <span>
        <span className="font-medium">{label}</span>
        {description && <span className="block text-xs text-muted">{description}</span>}
      </span>
    </label>
  );
}
