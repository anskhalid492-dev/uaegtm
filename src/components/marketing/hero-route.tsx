"use client";
// Hero centrepiece (C-103): "the route to a buyer", drawn like a metro line. A search types itself, then the line
// runs Market → Companies → Decision-maker → Contact, one station at a time, through three UAE routes.
// It illustrates how the product works; it shows no records, names or counts. Visitors can pick a route or pause
// it (auto-moving content needs a pause control); reduced motion shows each route complete and still.

import { Building2, Check, Mail, MapPin, MessageCircle, Pause, Phone, Play, Search, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { cx } from "@/components/ui";

type Route = { place: string; query: string; stops: [string, string, string, string]; channel: "email" | "phone" | "whatsapp" };

const ROUTES: Route[] = [
  { place: "Dubai Marina", query: "Real estate brokerages in Dubai Marina", stops: ["Real estate · Dubai Marina", "Brokerages and developers", "Head of Sales", "Work email on file"], channel: "email" },
  { place: "Abu Dhabi", query: "Fit-out contractors in Abu Dhabi", stops: ["Construction · Abu Dhabi", "Fit-out and MEP firms", "Procurement Manager", "Direct phone on file"], channel: "phone" },
  { place: "Sharjah", query: "Clinics in Sharjah with no website", stops: ["Healthcare · Sharjah", "Clinics with no website", "Clinic owner", "WhatsApp on file"], channel: "whatsapp" },
];
const STATIONS = [
  { name: "Market", icon: MapPin },
  { name: "Companies", icon: Building2 },
  { name: "Decision-maker", icon: UserRound },
  { name: "Contact", icon: Mail },
] as const;
const CHANNEL = { email: Mail, phone: Phone, whatsapp: MessageCircle };

// Timing (ms): type the query, then one station every STEP, hold, next route.
const TYPE = 42;
const STEP = 1250;
const HOLD = 2600;

export function HeroRoute() {
  const [route, setRoute] = useState(0);
  const [typed, setTyped] = useState(0);
  const [stage, setStage] = useState(0); // stations reached: 0-4
  const [paused, setPaused] = useState(false);
  const [still, setStill] = useState(false);
  const r = ROUTES[route];

  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setStill(m.matches);
    apply();
    m.addEventListener("change", apply);
    return () => m.removeEventListener("change", apply);
  }, []);

  // One clock drives the whole route: typing, stations, hold, next.
  useEffect(() => {
    if (still || paused) return;
    let t: ReturnType<typeof setTimeout>;
    if (typed < r.query.length) t = setTimeout(() => setTyped((n) => n + 1), TYPE);
    else if (stage < 4) t = setTimeout(() => setStage((s) => s + 1), stage === 0 ? 350 : STEP);
    else t = setTimeout(() => go((route + 1) % ROUTES.length), HOLD);
    return () => clearTimeout(t);
  });

  function go(i: number) {
    setRoute(i);
    setTyped(0);
    setStage(0);
  }

  const shownStage = still ? 4 : stage;
  const shownText = still ? r.query : r.query.slice(0, typed);
  const Channel = CHANNEL[r.channel];

  return (
    <div className="relative overflow-hidden rounded-[26px] border border-black/10 bg-white text-left shadow-[0_30px_60px_-30px_rgb(48_52_45/0.55)]">
      {/* Search bar that types itself */}
      <div className="flex items-center gap-3 border-b border-black/10 bg-cream/60 px-4 py-3 sm:px-5">
        <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-olive text-cream"><Search size={16} /></span>
        <p className="min-w-0 flex-1 truncate text-[15px] font-medium text-black sm:text-base" aria-live="off">
          <span className="sr-only">Example search: {r.query}</span>
          <span aria-hidden>{shownText}</span>
          <span aria-hidden className={cx("ml-0.5 inline-block h-[1.1em] w-[2px] translate-y-[3px] bg-olive", !still && "animate-pulse")} />
        </p>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          className="flex size-9 shrink-0 items-center justify-center rounded-full border border-black/10 bg-white text-black transition-colors hover:bg-sage-faint"
          aria-label={paused ? "Play the example routes" : "Pause the example routes"}
          hidden={still}
        >
          {paused ? <Play size={14} aria-hidden /> : <Pause size={14} aria-hidden />}
        </button>
      </div>

      {/* The line */}
      <div className="px-4 pb-5 pt-6 sm:px-6 sm:pt-8">
        <ol className="grid gap-5 sm:grid-cols-4 sm:gap-3" aria-label={`Route: ${r.stops.join(", then ")}`}>
          {STATIONS.map((s, i) => {
            const on = shownStage > i;
            const current = !still && shownStage === i + 1 && shownStage < 4;
            const Icon = i === 3 ? Channel : s.icon;
            return (
              <li key={s.name} className="relative flex gap-4 sm:flex-col sm:items-center sm:gap-3 sm:text-center">
                {i < 3 && (
                  <span aria-hidden className="absolute left-5 top-10 bottom-[-1.25rem] w-[3px] -translate-x-1/2 rounded-full bg-sage sm:left-[calc(50%+22px)] sm:right-auto sm:top-[19px] sm:bottom-auto sm:h-[3px] sm:w-[calc(100%-44px+0.75rem)] sm:translate-x-0">
                    <span
                      data-on={shownStage > i + 1}
                      className="block h-full w-full origin-top scale-y-0 rounded-full bg-olive transition-transform duration-[1100ms] ease-out data-[on=true]:scale-y-100 sm:origin-left sm:scale-x-0 sm:scale-y-100 sm:data-[on=true]:scale-x-100"
                    />
                  </span>
                )}
                <span
                  aria-hidden
                  data-on={on}
                  className="relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-sage bg-white text-cream-muted transition-all duration-500 data-[on=true]:scale-110 data-[on=true]:border-olive data-[on=true]:bg-olive data-[on=true]:text-cream"
                >
                  {current && <span className="absolute inset-0 animate-ping rounded-full bg-olive/30" />}
                  <Icon size={16} />
                </span>
                <div className="min-w-0 flex-1 sm:flex sm:w-full sm:flex-col sm:items-center">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-cream-muted">{s.name}</p>
                  <p
                    data-on={on}
                    className="mt-1.5 inline-block translate-y-1.5 rounded-xl bg-sage-faint px-3 py-1.5 text-sm font-semibold leading-5 text-black opacity-0 transition-all duration-500 data-[on=true]:translate-y-0 data-[on=true]:opacity-100 sm:max-w-[11rem]"
                  >
                    {r.stops[i]}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>

        {/* Arrival + route picker */}
        <div className="mt-6 flex flex-col gap-3 border-t border-black/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2 text-sm font-semibold text-black" aria-live="polite">
            <span aria-hidden className={cx("flex size-5 items-center justify-center rounded-full transition-colors duration-500", shownStage === 4 ? "bg-olive text-cream" : "bg-sage text-cream-muted")}>
              <Check size={12} strokeWidth={3} />
            </span>
            {shownStage === 4 ? "Pitch ready. Nothing charged yet." : "Searching and previewing are free."}
          </p>
          <div className="flex items-center gap-1.5" role="group" aria-label="Example routes">
            {ROUTES.map((x, i) => (
              <button
                key={x.place}
                type="button"
                aria-pressed={i === route}
                onClick={() => go(i)}
                className="rounded-full border border-black/10 px-3 py-1 text-xs font-semibold text-black transition-colors hover:border-olive aria-pressed:border-olive aria-pressed:bg-olive aria-pressed:text-cream"
              >
                {x.place}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
