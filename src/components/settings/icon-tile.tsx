import type { LucideIcon } from "lucide-react";
import { cx, Icon } from "@/components/ui";

/** A small icon tile, used beside page and panel titles. */
export function IconTile({ icon, size = "md" }: { icon: LucideIcon; size?: "md" | "lg" }) {
  return (
    <span aria-hidden className={cx("grid shrink-0 place-items-center rounded-xl bg-[#e9f5ee] text-forest", size === "lg" ? "h-12 w-12 rounded-2xl" : "h-9 w-9")}>
      <Icon icon={icon} className={size === "lg" ? "h-6 w-6" : "h-[18px] w-[18px]"} />
    </span>
  );
}

