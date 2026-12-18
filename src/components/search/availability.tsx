// What a record has on file, as small icons (W4.1): green with a tint when on file, grey with a dashed
// outline when not. Shape and words, not colour alone: every icon is named ("Email on file",
// "No direct phone on file"). Values are never shown here, only whether UAEGTM holds one.

import { ContactRound, Globe, Mail, Phone, type LucideIcon } from "lucide-react";
import { cx, Icon } from "@/components/ui";

export type Availability = { key: string; label: string; icon: LucideIcon; on: boolean };

export const COMPANY_AVAILABILITY = (flags: string[]): Availability[] => [
  { key: "website", label: "website", icon: Globe, on: flags.includes("website") },
  { key: "generic_email", label: "general email", icon: Mail, on: flags.includes("generic_email") },
  { key: "linkedin", label: "LinkedIn page", icon: ContactRound, on: flags.includes("linkedin") },
  { key: "phone", label: "main phone", icon: Phone, on: flags.includes("phone") },
];

const name = (a: Availability) => (a.on ? `${a.label[0].toUpperCase()}${a.label.slice(1)} on file` : `No ${a.label} on file`);

export function AvailabilityIcons({ items, className, label = "On file" }: { items: Availability[]; className?: string; /** Names the group (one per cell). */ label?: string }) {
  return (
    <ul className={cx("flex items-center gap-1", className)} aria-label={label}>
      {items.map((a) => (
        <li key={a.key} title={name(a)}>
          <span
            role="img"
            aria-label={name(a)}
            className={cx("flex size-7 items-center justify-center rounded border", a.on ? "border-brand-green/30 bg-brand-green-tint text-brand-green-hover" : "border-dashed border-line-strong text-muted")}
          >
            <Icon icon={a.icon} size={14} />
          </span>
        </li>
      ))}
    </ul>
  );
}
