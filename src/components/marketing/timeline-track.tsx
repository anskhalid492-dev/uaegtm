"use client";
// The "How it works" line (C-100, founder 2026-12-22): starts at "Choose your market" and draws itself
// down to step 1, then 1 → 2, 2 → 3 … as the visitor scrolls. Each number lights up when the line reaches it.
// Anchors are measured from the page ([data-track-start], [data-dot], [data-track-end]), so the line always
// passes through the step numbers at any width. Reduced motion: the whole line and every number show at once.

import { useEffect, useRef, useState, type ReactNode } from "react";

type Seg = { d: string; y0: number; y1: number };
type Pt = { x: number; y: number };

function segments(points: Pt[], wide: boolean): Seg[] {
  const out: Seg[] = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const dy = b.y - a.y;
    // Wide screens: the line swings left and right between numbers; narrow screens: a straight rail.
    const swing = wide ? (i % 2 ? 1 : -1) * Math.min(150, dy * 0.35) : 0;
    out.push({ d: `M${a.x} ${a.y} C${a.x + swing} ${a.y + dy * 0.5} ${b.x - swing} ${b.y - dy * 0.5} ${b.x} ${b.y}`, y0: a.y, y1: b.y });
  }
  return out;
}

export function TimelineTrack({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const paths = useRef<(SVGPathElement | null)[]>([]);
  const head = useRef<SVGCircleElement>(null);
  const [geo, setGeo] = useState<{ w: number; h: number; segs: Seg[] } | null>(null);

  // Measure the anchors (on load, resize and font swap).
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const at = (n: Element, edge: "top" | "bottom" | "mid"): Pt => {
        const b = n.getBoundingClientRect();
        return { x: b.left + b.width / 2 - r.left, y: (edge === "top" ? b.top : edge === "bottom" ? b.bottom : b.top + b.height / 2) - r.top };
      };
      const start = el.querySelector("[data-track-start]");
      const end = el.querySelector("[data-track-end]");
      const dots = [...el.querySelectorAll("[data-dot]")];
      if (!start || !end || !dots.length) return;
      const pts = [at(start, "bottom"), ...dots.map((d) => at(d, "mid")), at(end, "top")];
      setGeo({ w: r.width, h: r.height, segs: segments(pts, window.matchMedia("(min-width: 1024px)").matches) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    void document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, []);

  // Draw with the scroll: the tip of the line follows a point 60% down the window.
  useEffect(() => {
    const el = box.current;
    if (!el || !geo) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dots = [...el.querySelectorAll<HTMLElement>("[data-dot]")];
    let frame = 0;
    const paint = () => {
      frame = 0;
      const tip = still ? Infinity : window.innerHeight * 0.6 - el.getBoundingClientRect().top;
      let headAt: DOMPoint | null = null;
      geo.segs.forEach((s, i) => {
        const p = paths.current[i];
        if (!p) return;
        const len = p.getTotalLength();
        const f = Math.max(0, Math.min(1, (tip - s.y0) / (s.y1 - s.y0)));
        p.style.strokeDasharray = `${len}`;
        p.style.strokeDashoffset = `${len * (1 - f)}`;
        if (f > 0 && f < 1) headAt = p.getPointAtLength(len * f);
      });
      dots.forEach((d) => {
        const b = d.getBoundingClientRect();
        d.dataset.on = String(still || tip >= b.top + b.height / 2 - el.getBoundingClientRect().top);
      });
      const h = head.current;
      if (h) {
        const pt = headAt as DOMPoint | null;
        h.style.opacity = pt ? "1" : "0";
        if (pt) h.setAttribute("transform", `translate(${pt.x} ${pt.y})`);
      }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(paint); };
    paint();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [geo]);

  return (
    <div ref={box} className="relative">
      {geo && (
        <svg aria-hidden width={geo.w} height={geo.h} className="pointer-events-none absolute inset-0 overflow-visible">
          {geo.segs.map((s, i) => <path key={`g${i}`} d={s.d} fill="none" stroke="var(--color-olive)" strokeOpacity="0.16" strokeWidth="2.5" strokeDasharray="2 8" strokeLinecap="round" />)}
          {geo.segs.map((s, i) => <path key={`l${i}`} ref={(n) => { paths.current[i] = n; }} d={s.d} fill="none" stroke="var(--color-olive)" strokeWidth="3" strokeLinecap="round" />)}
          <circle ref={head} r="7" fill="var(--color-olive)" stroke="var(--color-cream)" strokeWidth="3" style={{ opacity: 0, transition: "opacity 150ms" }} />
        </svg>
      )}
      {children}
    </div>
  );
}
