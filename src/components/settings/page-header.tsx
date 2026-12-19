"use client";

// A settings page's title row, with the same icon as its menu entry (read from the URL, so server
// pages don't pass icon functions across to the client).
import type { LucideIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { IconTile } from "./icon-tile";
import { iconForPath } from "./links";

/** A settings page's title row (the page's h1). Same props as the shared PageHeader. */
export function SettingsPageHeader({ title, description, actions, icon }: { title: string; description?: React.ReactNode; actions?: React.ReactNode; icon?: LucideIcon; level?: 1 | 2 }) {
  const path = usePathname();
  const ic = icon ?? iconForPath(path);
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-4">
        {ic && <IconTile icon={ic} size="lg" />}
        <div className="min-w-0">
          <h1 className="text-[22px] font-bold leading-tight tracking-[-0.02em] sm:text-[26px]">{title}</h1>
          {description && <p className="mt-1 max-w-prose text-sm text-muted">{description}</p>}
        </div>
      </div>
      {actions}
    </div>
  );
}

