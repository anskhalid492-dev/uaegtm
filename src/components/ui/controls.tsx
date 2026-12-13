"use client";

import { useId } from "react";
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

/**
 * Checkbox or radio with its own clickable label. The label is the control's name and the
 * description is announced separately (aria-describedby), so names stay short and unambiguous.
 */
export function Choice({
  type = "checkbox",
  label,
  description,
  className,
  ...rest
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & { type?: "checkbox" | "radio"; label: React.ReactNode; description?: React.ReactNode }) {
  const id = useId();
  return (
    <label className={cx("flex items-start gap-2.5 text-sm", rest.disabled ? "cursor-not-allowed text-subtle" : "cursor-pointer", className)}>
      <input
        type={type}
        {...rest}
        aria-labelledby={`${id}-label`}
        aria-describedby={description ? `${id}-desc` : undefined}
        className="mt-0.5 h-4 w-4 shrink-0 accent-brand-green"
      />
      <span>
        <span id={`${id}-label`} className="font-medium">
          {label}
        </span>
        {description && (
          <span id={`${id}-desc`} className="block text-xs text-muted">
            {description}
          </span>
        )}
      </span>
    </label>
  );
}
