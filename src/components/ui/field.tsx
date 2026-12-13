"use client";

import { createContext, useContext, useId } from "react";
import { cx } from "./cx";

type FieldCtx = { id: string; describedBy?: string; invalid: boolean; required: boolean };
const Ctx = createContext<FieldCtx | null>(null);

/** Props a control gets from the Field around it: id, aria-describedby, aria-invalid, required. */
export function useFieldProps(own: { id?: string; "aria-describedby"?: string; required?: boolean }) {
  const f = useContext(Ctx);
  if (!f) return {};
  return {
    id: own.id ?? f.id,
    "aria-describedby": cx(f.describedBy, own["aria-describedby"]) || undefined,
    "aria-invalid": f.invalid || undefined,
    required: own.required ?? (f.required || undefined),
  };
}

/**
 * Label + control + optional hint and error, wired together for screen readers.
 * Errors say what's wrong and how to fix it.
 */
export function Field({
  label,
  hint,
  error,
  required = false,
  optional = false,
  className,
  children,
}: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  error?: string | null;
  required?: boolean;
  /** Shows "(optional)"; use on optional fields in forms where most fields are required. */
  optional?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <Ctx.Provider value={{ id, describedBy: cx(hintId, errorId) || undefined, invalid: Boolean(error), required }}>
      <div className={cx("space-y-1.5", className)}>
        <label htmlFor={id} className="block text-sm font-medium text-ink">
          {label}
          {optional && <span className="font-normal text-muted"> (optional)</span>}
        </label>
        {children}
        {hint && !error && (
          <p id={hintId} className="text-xs text-muted">
            {hint}
          </p>
        )}
        {error && (
          <p id={errorId} className="text-xs font-medium text-danger">
            {error}
          </p>
        )}
      </div>
    </Ctx.Provider>
  );
}
