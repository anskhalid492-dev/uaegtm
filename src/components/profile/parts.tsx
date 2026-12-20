// Profile page pieces in the People profile style (redesign 2026-12-19), shared by the company and
// local business pages (founder, 2026-12-20): a header card with initials, name, a subtitle line, place
// and category facts and the actions; and the label/value rows of the compact panels.
import type { LucideIcon } from "lucide-react";
import { SkylineScene } from "@/components/app/skyline-art";
import { initialOf } from "@/components/search/cells";
import { Icon } from "@/components/ui";

export function ProfileHeader({ name, badge, subtitle, facts, actions, dark = false }: { name: string; badge?: React.ReactNode; subtitle?: React.ReactNode; facts: { icon: LucideIcon; node: React.ReactNode }[]; actions: React.ReactNode; dark?: boolean }) {
  return (
    <header className="relative isolate overflow-hidden rounded-2xl border border-mint-line bg-[linear-gradient(100deg,#ffffff_35%,#eef8f2)] p-5 sm:p-6">
      <SkylineScene className="absolute end-0 bottom-0 -z-10 h-28 w-[560px] max-w-[75%] text-[#8fcfaa] opacity-70" />
      <div className="flex flex-wrap items-start gap-5">
        <span aria-hidden className={`grid h-20 w-20 shrink-0 place-items-center rounded-2xl text-[30px] font-bold text-white shadow-[0_10px_22px_-14px_rgb(11_107_58/0.9)] sm:h-24 sm:w-24 ${dark ? "bg-ink" : "bg-forest"}`}>
          {name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => initialOf(w))
            .join("")}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="flex flex-wrap items-center gap-2 text-[26px] font-bold leading-tight tracking-[-0.02em] sm:text-[30px]">
            {name}
            {badge}
          </h1>
          {subtitle && <p className="mt-1 text-[15px] text-[#2f3633]">{subtitle}</p>}
          {facts.length > 0 && (
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#3c4340]">
              {facts.map((f, i) => (
                <span key={i} className="inline-flex items-center gap-1.5">
                  <Icon icon={f.icon} className="h-4 w-4 text-muted" />
                  {f.node}
                </span>
              ))}
            </p>
          )}
        </div>
        {actions}
      </div>
    </header>
  );
}

/** A label/value row in the compact panels; empty values are left out by the caller. */
export function Row({ icon, label, children }: { icon: LucideIcon; label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[1.25rem_7.5rem_1fr] items-start gap-x-2.5 py-1.5 text-sm">
      <Icon icon={icon} className="mt-0.5 h-4 w-4 text-[#5a615e]" />
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 break-words font-medium text-ink">{children}</dd>
    </div>
  );
}

/** What the workspace did with this record (lists, lead), newest first. */
export function ActivityList({ items, Time }: { items: { id: string; who: string; text: string; href?: string | null; at: string }[]; Time: React.ComponentType<{ iso: string }> }) {
  if (items.length === 0) return <p className="text-sm text-muted">Nothing yet. Adding it to a list or tracking it as a lead shows here.</p>;
  return (
    <ol className="space-y-3 border-s border-line ps-4">
      {items.map((a) => (
        <li key={a.id} className="relative text-sm">
          <span aria-hidden className="absolute -start-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-forest ring-2 ring-white" />
          <span className="font-semibold">{a.who}</span>{" "}
          {a.href ? (
            <a href={a.href} className="hover:underline">
              {a.text}
            </a>
          ) : (
            a.text
          )}
          <span className="block text-[12px] text-muted">
            <Time iso={a.at} />
          </span>
        </li>
      ))}
    </ol>
  );
}
