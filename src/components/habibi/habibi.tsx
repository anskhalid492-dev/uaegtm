"use client";
/* eslint-disable @next/next/no-img-element -- small, pre-sized WebP files in public/home (C-72); next/image optimisation would need a paid image service on Workers (C-50) */

// Habibi on Home (C-70; layout C-72, the founder's concept). The customer types what they're looking
// for; /api/app/habibi turns it into filters (validated on the server); the filters go into the URL and
// the EXISTING search component runs them through the existing search API, with its counts, masking,
// reveal and export flows. Habibi itself never sees results, reveals, exports or spends credits.
import { ArrowRight, Building2, ExternalLink, MapPin, RotateCcw, Sparkles, Users } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { B2BSearch } from "@/components/search/b2b-search";
import { LocalSearch } from "@/components/search/local-search";
import { Button, cx, Icon, Notice, Spinner } from "@/components/ui";
import { saveConversation, useConversation, type Message, type Product } from "./store";

type Option = { id: string; label: string };
type ListOption = { id: string; name: string };
export type HabibiProps = {
  workspaceId: string;
  firstName: string | null;
  /** Name of the active AI provider, or null when Habibi is switched off. */
  provider: string | null;
  emirates: Option[];
  categories: Option[];
  lists: Record<Product, ListOption[]>;
  access: { reveals: boolean; exports: boolean };
  can: { reveal: boolean; export: boolean };
  banner?: React.ReactNode;
  /** Recent activity panel (server-rendered, real events only). */
  activity: React.ReactNode;
};

/** Curated starting points (C-72: "suggested", never "popular"; nothing is tracked). */
export const SUGGESTED: { title: string; image: string; prompt: string; fallback: string }[] = [
  { title: "Dubai business leads", image: "/home/tile-dubai.webp", prompt: "Find business owners and senior executives in Dubai.", fallback: "/app/people?emirate=AE-DU" },
  { title: "Abu Dhabi companies", image: "/home/tile-abu-dhabi.webp", prompt: "Find companies headquartered in Abu Dhabi.", fallback: "/app/companies?emirate=AE-AZ" },
  { title: "UAE decision makers", image: "/home/tile-decision-makers.webp", prompt: "Find CEOs, founders and directors in the UAE.", fallback: "/app/people?seniority=c_suite,founder,owner,director" },
  { title: "Sharjah businesses", image: "/home/tile-sharjah.webp", prompt: "Find local businesses in Sharjah.", fallback: "/app/search?emirate=AE-SH" },
  { title: "UAE tech companies", image: "/home/tile-tech.webp", prompt: "Find IT and technology companies in the UAE.", fallback: "/app/companies?q=technology" },
  { title: "Hospitality & tourism leads", image: "/home/tile-hospitality.webp", prompt: "Find hotels, restaurants and tourism businesses in the UAE.", fallback: "/app/search?q=hotel" },
];

const SCOPES: { id: Product; label: string; icon: typeof Users }[] = [
  { id: "people", label: "People", icon: Users },
  { id: "companies", label: "Companies", icon: Building2 },
  { id: "local", label: "Local businesses", icon: MapPin },
];
const FULL_SEARCH: Record<Product, string> = { people: "/app/people", companies: "/app/companies", local: "/app/search" };
const id = () => Math.random().toString(36).slice(2, 10);

/** The small UAE flag mark beside section titles (C-72). Decorative. */
export function FlagMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 30 20" aria-hidden className={cx("h-5 w-7 shrink-0 rounded-[3px]", className)}>
      <rect width="9" height="20" fill="#FF0000" />
      <rect x="9" width="21" height="6.67" fill="#00843D" />
      <rect x="9" y="6.67" width="21" height="6.67" fill="#FFFFFF" />
      <rect x="9" y="13.33" width="21" height="6.67" fill="#171717" />
      <rect x="0.5" y="0.5" width="29" height="19" fill="none" stroke="#cdd3d0" />
    </svg>
  );
}

const Thinking = () => (
  <p className="inline-flex items-center gap-2">
    <Spinner />
    Habibi is understanding your request…
  </p>
);

export function Habibi(props: HabibiProps) {
  const { workspaceId, provider } = props;
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const convo = useConversation(workspaceId);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  // Search type: none chosen = Auto (Habibi decides); a chosen one is sent as the product to search.
  const [pinned, setPinned] = useState<Product | null>(null);
  const product = convo.product;
  const current = params.toString();
  const talking = convo.messages.length > 0;

  async function send(raw: string) {
    const message = raw.replace(/\s+/g, " ").trim();
    if (!message || busy) return;
    const before = convo.messages;
    const mine: Message = { id: id(), role: "user", text: message };
    saveConversation(workspaceId, { product, messages: [...before, mine] });
    setText("");
    setBusy(true);
    let reply: Message;
    let next: { product: Product; params: string } | null = null;
    // A pinned type that differs from the current search starts that search fresh.
    const switching = pinned !== null && pinned !== product;
    try {
      const res = await fetch("/api/app/habibi", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          message: switching ? `${message} (search ${pinned === "local" ? "local businesses" : pinned})` : message,
          product: pinned ?? product,
          params: switching ? "" : current,
          turns: before.filter((m) => !m.tone).map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { action?: string; product?: Product; reply?: string; params?: string; ignored?: string[]; message?: string };
      if (!res.ok || !data.product) reply = { id: id(), role: "habibi", tone: "error", text: data.message ?? "Habibi couldn't answer just now. Try again, or use the search pages." };
      else {
        reply = { id: id(), role: "habibi", text: data.reply ?? "", ignored: data.ignored?.length ? data.ignored : undefined };
        // Only a search changes the filters; a question back or an unsupported request leaves them as they are.
        if (data.action === "search") next = { product: data.product, params: data.params ?? "" };
      }
    } catch {
      reply = { id: id(), role: "habibi", tone: "error", text: "You seem to be offline. Your filters are unchanged; try again when you're connected." };
    }
    setBusy(false);
    saveConversation(workspaceId, { product: next?.product ?? product, messages: [...before, mine, reply] });
    if (next) router.replace(next.params ? `${pathname}?${next.params}` : pathname, { scroll: false });
    document.getElementById("habibi-input")?.focus();
  }

  function reset() {
    saveConversation(workspaceId, { product: null, messages: [] });
    router.replace(pathname, { scroll: false });
    document.getElementById("habibi-input")?.focus();
  }

  const searchProps = { workspaceId, emirates: props.emirates, embedded: true };
  const fullLink = product && (
    <Link href={current ? `${FULL_SEARCH[product]}?${current}` : FULL_SEARCH[product]} className="inline-flex items-center gap-1 text-sm font-medium text-brand-green underline-offset-2 hover:underline">
      Open in full search
      <Icon icon={ExternalLink} />
    </Link>
  );

  return (
    <div className="space-y-8">
      {/* ---------- Hero: mascot, welcome, Habibi search, search type, recent activity ---------- */}
      <section aria-labelledby="habibi-title" className="relative overflow-hidden rounded border border-[#dceee3] bg-gradient-to-b from-white to-[#f2f8f4]">
        {/* Decorative skyline from the approved concept (C-72). */}
        <img
          src="/home/hero-skyline.webp"
          alt=""
          aria-hidden
          width={242}
          height={206}
          className="pointer-events-none absolute end-0 top-0 hidden h-[200px] w-auto opacity-50 [mask-image:linear-gradient(to_left,black_30%,transparent_85%)] md:block xl:end-[300px]"
        />
        <div className="relative grid gap-6 p-5 sm:p-6 md:grid-cols-[150px_minmax(0,1fr)] lg:p-7 xl:grid-cols-[150px_minmax(0,1fr)_280px] xl:gap-5">
          <img src="/home/habibi-mascot.webp" alt="Habibi, your UAE sales research assistant" width={253} height={370} className="hidden self-end md:-mb-6 md:block md:w-[150px] lg:-mb-7" />
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <img src="/home/habibi-mascot.webp" alt="" aria-hidden width={253} height={370} className="h-14 w-14 shrink-0 rounded border border-[#dceee3] bg-white object-cover object-top md:hidden" />
              <h1 id="habibi-title" className="text-[28px] font-semibold leading-9 tracking-tight sm:text-[34px] sm:leading-[42px]">
                Welcome back
                {props.firstName ? (
                  <>
                    , <span className="text-brand-green">{props.firstName}</span>
                  </>
                ) : null}
                !
              </h1>
            </div>
            <p className="mt-2 max-w-xl text-[15px] leading-6 text-ink sm:text-base">Find the right business contacts in the UAE with the help of Habibi, your UAE sales research assistant.</p>

            {!provider ? (
              <div className="mt-5">
                <Notice tone="info" title="Habibi isn't switched on yet">
                  Meanwhile, search <Link className="font-medium underline" href="/app/people">people</Link>, <Link className="font-medium underline" href="/app/companies">companies</Link> or{" "}
                  <Link className="font-medium underline" href="/app/search">local businesses</Link> with filters.
                </Notice>
              </div>
            ) : (
              <>
                <form
                  className="mt-5 flex items-center gap-3 rounded border border-line-strong bg-white py-1.5 ps-4 pe-1.5 shadow-[0_1px_2px_rgb(23_23_23/0.05),0_10px_24px_-14px_rgb(23_23_23/0.35)] focus-within:border-brand-green"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void send(text);
                  }}
                >
                  <Icon icon={Sparkles} className="h-5 w-5 text-brand-green" />
                  <label htmlFor="habibi-input" className="sr-only">
                    Message Habibi
                  </label>
                  <input
                    id="habibi-input"
                    maxLength={500}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder={talking ? "Refine: e.g. only Abu Dhabi, or add directors" : "Ask Habibi anything… e.g. CEOs in Dubai, marketing managers…"}
                    className="h-11 min-w-0 flex-1 bg-transparent text-[15px] text-ink placeholder:text-muted focus:outline-none sm:text-base"
                    disabled={busy}
                    autoComplete="off"
                  />
                  <button type="submit" disabled={busy || !text.trim()} aria-label="Send" className="grid h-11 w-11 shrink-0 place-items-center rounded bg-brand-green text-white hover:bg-brand-green-hover disabled:opacity-60">
                    {busy ? <Spinner /> : <Icon icon={ArrowRight} className="h-5 w-5" />}
                  </button>
                </form>
                <div role="group" aria-label="Search type" className="mt-3 flex flex-wrap items-center gap-2">
                  {SCOPES.map((s) => {
                    const on = pinned === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setPinned(on ? null : s.id)}
                        className={cx(
                          "inline-flex h-10 items-center gap-1.5 rounded px-3 text-sm font-semibold shadow-[0_1px_2px_rgb(23_23_23/0.06)] transition-colors",
                          on ? "bg-brand-green-tint text-brand-green-hover ring-1 ring-brand-green" : "bg-white text-ink ring-1 ring-line hover:ring-line-strong",
                        )}
                      >
                        <Icon icon={s.icon} className="h-[18px] w-[18px] text-brand-green" />
                        {s.label}
                      </button>
                    );
                  })}
                  <span className="w-full text-xs text-muted">{pinned ? "Habibi searches only this type." : "Auto: Habibi picks the right search."}</span>
                </div>
                <p className="mt-3 max-w-xl text-xs text-muted">
                  Habibi turns your request into search filters. Your messages are processed by {provider}. Habibi never sees contact details, reveals them or spends credits; this conversation is kept only in this browser tab.
                </p>
              </>
            )}
            {!talking && busy && (
              <div aria-live="polite" className="mt-3 text-sm text-muted">
                <Thinking />
              </div>
            )}
          </div>
          <div className="md:col-span-2 xl:col-span-1">{props.activity}</div>
        </div>
      </section>

      {/* ---------- Conversation and results (the real search, embedded) ---------- */}
      {talking && (
        <section aria-label="Conversation with Habibi" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Your conversation with Habibi</h2>
            <Button variant="secondary" size="sm" onClick={reset} disabled={busy}>
              <Icon icon={RotateCcw} />
              New conversation
            </Button>
          </div>
          <ol aria-label="Conversation with Habibi" className="space-y-3">
            {convo.messages.map((m) =>
              m.role === "user" ? (
                <li key={m.id} className="flex justify-end">
                  <p className="max-w-[85%] rounded rounded-ee-none bg-ink px-3.5 py-2.5 text-[15px] leading-6 text-white">
                    <span className="sr-only">You: </span>
                    {m.text}
                  </p>
                </li>
              ) : (
                <li key={m.id} className="flex max-w-[85%] gap-3">
                  <img src="/home/habibi-mascot.webp" alt="" aria-hidden width={253} height={370} className="h-8 w-8 shrink-0 rounded border border-line bg-white object-cover object-top" />
                  <div className="min-w-0 text-[15px] leading-6">
                    <span className="sr-only">Habibi: </span>
                    {m.tone === "error" ? (
                      <Notice tone="warn">{m.text}</Notice>
                    ) : (
                      <>
                        <p>{m.text}</p>
                        {m.ignored && <p className="mt-1 text-xs text-muted">Not applied: {m.ignored.join("; ")}.</p>}
                      </>
                    )}
                  </div>
                </li>
              ),
            )}
          </ol>
          <div aria-live="polite" className="text-sm text-muted">
            {busy && <Thinking />}
          </div>
          {product && (
            <div>
              {product === "local" ? (
                <LocalSearch key="local" {...searchProps} categories={props.categories} lists={props.lists.local} headerEnd={fullLink} />
              ) : (
                <B2BSearch key={product} {...searchProps} product={product} lists={props.lists[product]} access={props.access} can={props.can} banner={props.banner} headerEnd={fullLink} />
              )}
            </div>
          )}
        </section>
      )}

      {/* ---------- Suggested searches (curated; opens Habibi, or the search page when Habibi is off) ---------- */}
      <section aria-labelledby="suggested-title">
        <h2 id="suggested-title" className="mb-5 flex items-center justify-center gap-2.5 text-center text-xl font-semibold tracking-tight sm:text-[28px] sm:leading-9">
          <FlagMark />
          Suggested searches in the UAE
        </h2>
        <ul aria-label="Suggestions" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {SUGGESTED.map((s) => {
            const body = (
              <>
                <img src={s.image} alt="" aria-hidden width={192} height={91} className="aspect-[192/91] w-full object-cover" />
                <span className="flex flex-1 items-center gap-2 px-2.5 py-2.5">
                  <span className="flex-1 text-[13px] font-semibold leading-[18px]">{s.title}</span>
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded bg-surface text-ink transition-colors group-hover:bg-brand-green group-hover:text-white">
                    <Icon icon={ArrowRight} className="h-4 w-4" />
                  </span>
                </span>
              </>
            );
            const cls =
              "group flex h-full w-full flex-col overflow-hidden rounded border border-line bg-white text-start shadow-[0_1px_2px_rgb(23_23_23/0.05)] transition-shadow hover:border-line-strong hover:shadow-[0_8px_20px_-12px_rgb(23_23_23/0.35)] disabled:opacity-60";
            return (
              <li key={s.title}>
                {provider ? (
                  <button type="button" onClick={() => void send(s.prompt)} disabled={busy} className={cls} aria-label={`${s.title}: ${s.prompt}`}>
                    {body}
                  </button>
                ) : (
                  <Link href={s.fallback} className={cls} aria-label={s.title}>
                    {body}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
