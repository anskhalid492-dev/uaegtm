"use client";
// Technologies and keywords as compact tags in two tabs (only what the source listed).
import { Cpu, Hash } from "lucide-react";
import { useState } from "react";
import { cx, Icon } from "@/components/ui";

const MAX = 40;

export function TagTabs({
  technologies,
  keywords,
}: {
  technologies: string[];
  keywords: string[];
}) {
  const tabs = [
    { id: "tech", label: "Technologies", icon: Cpu, items: technologies },
    { id: "kw", label: "Keywords", icon: Hash, items: keywords },
  ].filter((t) => t.items.length > 0);
  const [on, setOn] = useState(tabs[0]?.id ?? "tech");
  const current = tabs.find((t) => t.id === on) ?? tabs[0];
  if (!current) return null;
  return (
    <div>
      <div
        role="tablist"
        aria-label="Technologies and keywords"
        className="flex gap-4 border-b border-line"
      >
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={t.id === current.id}
            aria-controls={`panel-${t.id}`}
            onClick={() => setOn(t.id)}
            className={cx(
              "-mb-px inline-flex items-center gap-1.5 border-b-2 px-1 pb-2 text-sm font-semibold",
              t.id === current.id
                ? "border-forest text-forest"
                : "border-transparent text-[#4a524e] hover:text-ink",
            )}
          >
            <Icon icon={t.icon} className="h-4 w-4" />
            {t.label}
            <span className="text-xs font-medium text-muted">
              {t.items.length}
            </span>
          </button>
        ))}
      </div>
      <div
        id={`panel-${current.id}`}
        role="tabpanel"
        aria-labelledby={`tab-${current.id}`}
      >
        <ul className="mt-3 flex flex-wrap gap-2">
          {current.items.slice(0, MAX).map((x) => (
            <li
              key={x}
              className="rounded-lg border border-line bg-white px-2.5 py-1 text-[12.5px]"
            >
              {x}
            </li>
          ))}
          {current.items.length > MAX && (
            <li className="px-1 py-1 text-[12.5px] text-muted">
              +{current.items.length - MAX} more on the company profile
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
