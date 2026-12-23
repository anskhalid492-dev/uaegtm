// The "Sample data" label used on homepage previews (C-97).
import { cx } from "@/components/ui";

export function SampleTag({ className }: { className?: string }) {
  return <span className={cx("rounded-full border border-black/10 bg-white px-2 py-0.5 text-[11px] font-medium text-cream-muted", className)}>Sample data</span>;
}
