"use client";

import { Search, X } from "lucide-react";
import { cx } from "./cx";
import { Icon } from "./icon";
import { Spinner } from "./spinner";

/** A search box: visible-on-focus clear button and a pending state while results load. The label is read out. */
export function SearchInput({
  label,
  value,
  onChange,
  placeholder,
  pending = false,
  className,
  toolbar = false,
}: {
  /** The search pages' toolbar look: as tall as the toolbar buttons, rounder, mint focus ring. */
  toolbar?: boolean;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  pending?: boolean;
  className?: string;
}) {
  return (
    <div
      role="search"
      className={cx(
        toolbar
          ? "relative flex h-10 min-w-0 items-center rounded-xl border border-line bg-white shadow-[0_1px_2px_rgb(16_40_28/0.06)] transition-shadow focus-within:border-brand-green focus-within:shadow-[0_0_0_3px_rgb(0_132_61/0.14)] motion-reduce:transition-none"
          : "relative flex h-9 min-w-0 items-center rounded border border-line-strong bg-white focus-within:border-ink",
        className,
      )}
    >
      <Icon icon={Search} className={toolbar ? "ms-3.5 h-[18px] w-[18px] text-[#4a524e]" : "ms-3 text-muted"} />
      <input
        type="search"
        aria-label={label}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-sm text-ink outline-none placeholder:text-subtle [&::-webkit-search-cancel-button]:hidden"
      />
      {pending && (
        <span className="me-2 text-muted" role="status" aria-label="Searching">
          <Spinner />
        </span>
      )}
      {value && !pending && (
        <button type="button" onClick={() => onChange("")} aria-label="Clear search" className="me-1 rounded p-1 text-muted hover:bg-surface hover:text-ink">
          <Icon icon={X} size={14} />
        </button>
      )}
    </div>
  );
}
