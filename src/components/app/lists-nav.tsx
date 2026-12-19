"use client";

// The sidebar's Lists group (founder brief, 2026-12-19): Saved lists, My lists, Shared with me (the Saved
// lists page on a tab, ?tab=, so a bookmark or reload keeps the tab) and the lead Pipeline (P-22).
import { ChevronDown, Bookmark, Kanban, List, UserRound, UsersRound } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { cx, Icon } from "@/components/ui";

const SUBS = [
  { tab: null, label: "Saved lists", icon: Bookmark },
  { tab: "mine", label: "My lists", icon: UserRound },
  { tab: "shared", label: "Shared with me", icon: UsersRound },
  { tab: "pipeline", label: "Pipeline", icon: Kanban },
] as const;

export function ListsNav() {
  const path = usePathname();
  const params = useSearchParams();
  const inLists = path === "/app/lists" || path.startsWith("/app/lists/");
  const [open, setOpen] = useState(true);
  const tab = path === "/app/lists" ? params.get("tab") : undefined;
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls="nav-lists"
        onClick={() => setOpen((o) => !o)}
        className={cx("flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-start text-[15px] font-medium transition-colors hover:bg-[#e9f3ed] motion-reduce:transition-none", inLists ? "font-semibold text-[#0b4f2b]" : "text-[#2b302e]")}
      >
        <span className={cx("inline-flex", inLists ? "text-forest" : "text-[#4a524e]")}>
          <Icon icon={List} />
        </span>
        <span className="flex-1">Lists</span>
        <Icon icon={ChevronDown} className={cx("h-4 w-4 text-[#4a524e] transition-transform motion-reduce:transition-none", open && "rotate-180")} />
      </button>
      <ul id="nav-lists" hidden={!open} className="mt-0.5 space-y-0.5 ps-4">
        {SUBS.map((s) => {
          const onPipeline = path === "/app/lists/pipeline";
          const active =
            s.tab === "pipeline" ? onPipeline : s.tab === null ? (path === "/app/lists" && tab !== "mine" && tab !== "shared") || (path.startsWith("/app/lists/") && !onPipeline) : tab === s.tab;
          return (
            <li key={s.label}>
              <Link
                href={s.tab === "pipeline" ? "/app/lists/pipeline" : s.tab ? `/app/lists?tab=${s.tab}` : "/app/lists"}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "flex min-h-9 items-center gap-2.5 rounded-lg px-3 text-[14px] transition-colors motion-reduce:transition-none",
                  active ? "bg-forest font-semibold text-white" : "text-[#3c4340] hover:bg-[#e9f3ed] hover:text-[#0b4f2b]",
                )}
              >
                <Icon icon={s.icon} className={cx("h-4 w-4", active ? "text-white" : "text-[#5a615e]")} />
                {s.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
