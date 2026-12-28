"use client";

// Sign-up panel art (C-152): the seven emirates as a wall of faint display type, each one lighting up in
// turn. Decorative only (aria-hidden); still for people who prefer reduced motion.
import { useEffect, useState } from "react";

const EMIRATES = ["Abu Dhabi", "Dubai", "Sharjah", "Ajman", "Umm Al Quwain", "Ras Al Khaimah", "Fujairah"];

export function EmiratesWall() {
  const [on, setOn] = useState(1);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setOn((i) => (i + 1) % EMIRATES.length), 2200);
    return () => window.clearInterval(t);
  }, []);
  return (
    <div aria-hidden className="pointer-events-none select-none [mask-image:linear-gradient(to_bottom,transparent,black_12%,black_88%,transparent)]">
      <ul className="font-[family-name:var(--font-outfit)] text-[34px] font-semibold leading-[1.08] tracking-[-0.035em] sm:text-[44px] xl:text-[58px]">
        {EMIRATES.map((e, i) => (
          <li
            key={e}
            className="flex items-baseline gap-4 whitespace-nowrap transition-[color,transform] duration-700 ease-out"
            style={{
              color: i === on ? "var(--color-cream)" : "rgb(220 229 213 / 0.13)",
              transform: i === on ? "translateX(10px)" : "none",
            }}
          >
            {e}
            <span className={`text-[13px] font-medium tracking-normal text-sage transition-opacity duration-700 ${i === on ? "opacity-90" : "opacity-0"}`}>
              {String(i + 1).padStart(2, "0")} / 07
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
