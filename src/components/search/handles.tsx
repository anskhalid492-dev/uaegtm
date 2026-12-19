// Social and web handles on file, as small brand marks. Values (profile addresses) aren't listed in
// search results: a person's LinkedIn address is personal data, so results show only that one is on file.
import { Globe } from "lucide-react";
import { cx, Icon } from "@/components/ui";

export type HandleKey = "linkedin" | "facebook" | "instagram" | "x" | "youtube" | "tiktok" | "whatsapp" | "telegram" | "snapchat" | "pinterest" | "website";

const MARKS: Record<Exclude<HandleKey, "website">, { label: string; bg: string; fg?: string; glyph: React.ReactNode }> = {
  linkedin: { label: "LinkedIn", bg: "#0A66C2", glyph: <text x="4.2" y="15.2" fontSize="11" fontWeight="700" fontFamily="Arial, sans-serif">in</text> },
  facebook: { label: "Facebook", bg: "#1877F2", glyph: <text x="6.6" y="16.4" fontSize="14" fontWeight="700" fontFamily="Arial, sans-serif">f</text> },
  instagram: { label: "Instagram", bg: "#D62976", glyph: <><rect x="4.5" y="4.5" width="11" height="11" rx="3.4" fill="none" stroke="currentColor" strokeWidth="1.6" /><circle cx="10" cy="10" r="2.6" fill="none" stroke="currentColor" strokeWidth="1.6" /><circle cx="13.3" cy="6.8" r="0.9" fill="currentColor" /></> },
  x: { label: "X", bg: "#111111", glyph: <path d="M5.5 5h2.6l2.5 3.5L13.4 5h1.3l-3.5 4.4L15 15h-2.6l-2.7-3.8L6.6 15H5.3l3.8-4.7z" fill="currentColor" /> },
  youtube: { label: "YouTube", bg: "#FF0000", glyph: <path d="M8 6.6v6.8l5.6-3.4z" fill="currentColor" /> },
  tiktok: { label: "TikTok", bg: "#111111", glyph: <path d="M11 4.5h2c.2 1.5 1.1 2.5 2.5 2.7v2a5 5 0 0 1-2.5-.8v4a3.4 3.4 0 1 1-3.4-3.4h.4v2a1.5 1.5 0 1 0 1 1.4z" fill="currentColor" /> },
  whatsapp: { label: "WhatsApp", bg: "#1DA851", glyph: <><path d="M10 4.6a5.4 5.4 0 0 0-4.7 8.1l-.7 2.7 2.8-.7A5.4 5.4 0 1 0 10 4.6z" fill="none" stroke="currentColor" strokeWidth="1.5" /></> },
  telegram: { label: "Telegram", bg: "#229ED9", glyph: <path d="M4.6 9.6l10-3.9-1.7 8.5-3-2.2-1.6 1.5.2-2.4 4.2-3.8-5.3 3.3z" fill="currentColor" /> },
  snapchat: { label: "Snapchat", bg: "#FFC800", fg: "#111", glyph: <path d="M10 4.8c2 0 3.2 1.5 3.2 3.4v1.4l1.3-.3-.2.9-1.2.6c.4 1.1 1.3 1.8 2.2 2-.4.6-1.3.7-1.9.8l-.3.9c-.9-.2-1.8.5-3.1.5s-2.2-.7-3.1-.5l-.3-.9c-.6-.1-1.5-.2-1.9-.8.9-.2 1.8-.9 2.2-2l-1.2-.6-.2-.9 1.3.3V8.2c0-1.9 1.2-3.4 3.2-3.4z" fill="currentColor" /> },
  pinterest: { label: "Pinterest", bg: "#E60023", glyph: <text x="6.3" y="15.6" fontSize="12.5" fontWeight="700" fontFamily="Arial, sans-serif">P</text> },
};

export function HandleMark({ k, size = 20 }: { k: HandleKey; size?: number }) {
  if (k === "website")
    return (
      <span className="grid place-items-center rounded-full border border-[#c9d1cd] bg-white text-[#2f3633]" style={{ width: size, height: size }}>
        <Icon icon={Globe} size={Math.round(size * 0.68)} />
      </span>
    );
  const m = MARKS[k];
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden style={{ color: m.fg ?? "#fff" }}>
      <rect width="20" height="20" rx="4.5" fill={m.bg} />
      <g fill="currentColor">{m.glyph}</g>
    </svg>
  );
}

export const handleLabel = (k: HandleKey) => (k === "website" ? "Website" : MARKS[k].label);

/** The handles on file for one row, as marks with names for screen readers. "—" when none. */
export function Handles({ items, className, more }: { items: HandleKey[]; className?: string; more?: number }) {
  if (items.length === 0) return <span className="text-muted">—</span>;
  return (
    <ul className={cx("flex items-center gap-1.5", className)} aria-label="Handles on file">
      {items.map((k) => (
        <li key={k} title={`${handleLabel(k)} on file`}>
          <span role="img" aria-label={`${handleLabel(k)} on file`} className="block">
            <HandleMark k={k} />
          </span>
        </li>
      ))}
      {more ? <li className="text-xs text-muted">+{more}</li> : null}
    </ul>
  );
}
