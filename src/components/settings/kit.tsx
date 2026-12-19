// The Settings building blocks, so every section looks like part of one product: the page title row
// (with the same icon as its menu entry), panels with an optional icon, a row for one setting with its
// control, and a banner for the profile. Presentational only: forms keep their own server actions.
import type { LucideIcon } from "lucide-react";
import { cx } from "@/components/ui";
import { IconTile } from "./icon-tile";
export { IconTile } from "./icon-tile";
export { SettingsPageHeader } from "./page-header";

/** A group of settings: title (optionally with an icon), a short description, then its content. */
export function SettingsPanel({ title, description, actions, icon, children, className, tone = "default" }: { title?: string; description?: React.ReactNode; actions?: React.ReactNode; icon?: LucideIcon; children: React.ReactNode; className?: string; tone?: "default" | "danger" }) {
  return (
    <section className={cx("rounded-2xl border bg-white", tone === "danger" ? "border-[#f2c9c4]" : "border-line", className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
          <div className="flex min-w-0 items-start gap-3">
            {icon && <IconTile icon={icon} />}
            <div className={cx("min-w-0", icon && "pt-0.5")}>
              {title && <h2 className="text-[16px] font-bold tracking-[-0.01em]">{title}</h2>}
              {description && <p className="mt-0.5 max-w-prose text-[13.5px] text-muted">{description}</p>}
            </div>
          </div>
          {actions}
        </header>
      )}
      <div className={cx("px-5 pb-5", title || actions ? "pt-4" : "pt-5")}>{children}</div>
    </section>
  );
}

/**
 * One on/off setting as a row with a switch on the right. It is a real checkbox (keyboard, screen
 * readers, forms); only its look is a switch. The whole row is the label.
 */
export function ToggleRow({ label, description, checked, onChange, disabled }: { label: string; description?: React.ReactNode; checked: boolean; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void; disabled?: boolean }) {
  return (
    <label className={cx("relative flex items-start gap-4 py-3.5 first:pt-0 last:pb-0", disabled ? "cursor-not-allowed opacity-70" : "cursor-pointer")}>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold text-ink">{label}</span>
        {description && <span className="mt-0.5 block text-[13px] text-muted">{description}</span>}
      </span>
      <input type="checkbox" className="peer absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0 disabled:cursor-not-allowed" checked={checked} onChange={onChange} disabled={disabled} />
      <span
        aria-hidden
        className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full bg-[#cfd6d2] transition-colors peer-checked:bg-forest peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-green motion-reduce:transition-none after:absolute after:start-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5 rtl:peer-checked:after:-translate-x-5 motion-reduce:after:transition-none"
      />
    </label>
  );
}

/** Rows separated by hairlines, for a list of toggles or settings. */
export function SettingRows({ children }: { children: React.ReactNode }) {
  return <div className="divide-y divide-[#edf0ee]">{children}</div>;
}
