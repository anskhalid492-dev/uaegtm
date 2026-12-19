"use client";
/* eslint-disable @next/next/no-img-element -- small, pre-sized WebP files in public/home (C-72); next/image optimisation would need a paid image service on Workers (C-50) */

// Habibi on Home (C-70; layout C-72, the founder's concept). The customer types what they're looking
// for; /api/app/habibi turns it into filters (validated on the server); the filters go into the URL and
// the EXISTING search component runs them through the existing search API, with its counts, masking,
// reveal and export flows. Habibi itself never sees results, reveals, exports or spends credits.
import { ArrowRight, Building2, ExternalLink, MapPin, RotateCcw, Sparkles, Users } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { B2BSearch } from "@/components/search/b2b-search";
import { LocalSearch } from "@/components/search/local-search";
import { Button, cx, Icon, Notice, Spinner } from "@/components/ui";
import { currentSelection } from "@/components/search/selection-store";
import { HabibiCard } from "./cards";
import { saveConversation, useConversation, type Message, type Product } from "./store";

type Option = { id: string; label: string };
type ListOption = { id: string; name: string };
export type HabibiProps = {
  /** Personal preference (Settings → Preferences): the search type selected at first. */
  defaultScope?: Product | null;
  /** Personal preference: the emirate Habibi's example starts from. */
  exampleEmirate?: string | null;
  workspaceId: string;
  firstName: string | null;
  /** Whether Habibi is switched on. Customers are never told which AI provider is used. */
  enabled: boolean;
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
  const { workspaceId, enabled } = props;
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const convo = useConversation(workspaceId);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  // Search type: none chosen = Auto (Habibi decides); a chosen one is sent as the product to search.
  const [pinned, setPinned] = useState<Product | null>(props.defaultScope ?? null);
  const product = convo.product;
  // The URL updates just after an answer; a message sent in between must still carry the new filters.
  const pending = useRef<string | null>(null);
  const current = params.toString();
  useEffect(() => {
    pending.current = null;
  }, [current]);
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
          params: switching ? "" : (pending.current ?? current),
          // Only the words of the conversation: never the cards, which hold UAEGTM's data.
          turns: before.filter((m) => !m.tone).map((m) => ({ role: m.role, text: m.text })),
          // Ids of the records ticked on screen, for "add the selected…" and export preparation.
          selected: currentSelection(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { action?: string; apply?: boolean; product?: Product; reply?: string; params?: string; ignored?: string[]; cards?: Message["cards"]; message?: string };
      if (!res.ok || !data.product) reply = { id: id(), role: "habibi", tone: "error", text: data.message ?? "Habibi couldn't answer just now. Try again, or use the search pages." };
      else {
        const cardsShowIgnored = data.cards?.some((c) => c.kind === "applied");
        reply = { id: id(), role: "habibi", text: data.reply ?? "", ignored: data.ignored?.length && !cardsShowIgnored ? data.ignored : undefined, cards: data.cards?.length ? data.cards : undefined };
        // Filters change only when the server says so (a search, lookalike, comparison or gaps
        // report); research, lists and export preparation leave the current search as it is.
        if (data.apply ?? data.action === "search") next = { product: data.product, params: data.params ?? "" };
      }
    } catch {
      reply = { id: id(), role: "habibi", tone: "error", text: "You seem to be offline. Your filters are unchanged; try again when you're connected." };
    }
    setBusy(false);
    saveConversation(workspaceId, { product: next?.product ?? product, messages: [...before, mine, reply] });
    if (next) {
      pending.current = next.params;
      router.replace(next.params ? `${pathname}?${next.params}` : pathname, { scroll: false });
    }
    document.getElementById("habibi-input")?.focus();
  }

  /** A suggestion or segment the customer clicked: apply it and note it in the conversation. */
  function apply(to: Product, next: string, note: string) {
    saveConversation(workspaceId, { product: to, messages: [...convo.messages, { id: id(), role: "habibi", tone: "note", text: note }] });
    pending.current = next;
    router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
  }
  const cardActions = { workspaceId, apply, send: (m: string) => void send(m), busy };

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
      {/* ---------- Hero: Habibi, welcome, the Habibi search, search type, recent activity (C-72, previews approved 2026-12-18) ---------- */}
      <section
        aria-labelledby="habibi-title"
        className="relative overflow-hidden rounded-xl border border-[#e3ede7] bg-[radial-gradient(120%_90%_at_70%_0%,#eaf3fb_0%,rgb(234_243_251/0)_55%),linear-gradient(180deg,#fbfdfc,#f1f8f4)]"
      >
        <img
          src="/home/hero-burj.webp"
          alt=""
          aria-hidden
          width={303}
          height={422}
          className="pointer-events-none absolute top-0 end-0 h-[220px] w-auto opacity-30 mix-blend-multiply [mask-image:radial-gradient(60%_70%_at_65%_35%,black_30%,transparent_78%)] sm:h-[300px] sm:opacity-55 xl:end-[300px]"
        />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-[radial-gradient(80%_120%_at_70%_120%,#d7eedf_0%,rgb(215_238_223/0)_70%)]" />
        <div className="relative px-4 pt-4 sm:px-6 sm:pt-5">
          {/* Small greeting chip, top left: white, not green (founder, 2026-12-18). */}
          <h1 id="habibi-title" className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2 text-[15px] font-semibold text-ink shadow-[0_1px_2px_rgb(23_23_23/0.05),0_8px_20px_-14px_rgb(23_23_23/0.35)]">
            Welcome back{props.firstName ? `, ${props.firstName}` : ""}!
            <span aria-hidden>👋</span>
          </h1>
        </div>
        <div className="relative grid items-center gap-x-6 px-4 pt-2 sm:px-7 sm:pt-2 md:grid-cols-[170px_minmax(0,1fr)] xl:grid-cols-[170px_minmax(0,1fr)_260px] xl:gap-x-5 2xl:grid-cols-[230px_minmax(0,1fr)_290px] 2xl:gap-x-6">
          <img
            src="/home/habibi-hero.webp"
            alt="Habibi, your UAE sales research assistant"
            width={378}
            height={630}
            className="hidden self-end mix-blend-multiply [mask-composite:intersect] [mask-image:linear-gradient(to_right,transparent,black_14%,black_88%,transparent),linear-gradient(to_bottom,transparent,black_12%,black_82%,transparent)] md:block md:w-[170px] 2xl:w-[230px]"
          />
          <div className="min-w-0 pb-6 text-center sm:pb-8">
            <img
              src="/home/habibi-hero.webp"
              alt=""
              aria-hidden
              width={378}
              height={630}
              className="mx-auto mb-3 h-[72px] w-[72px] rounded-full border-2 border-white bg-brand-green-tint object-cover object-[50%_8%] shadow-[0_4px_14px_-6px_rgb(23_23_23/0.35)] md:hidden"
            />

            {!enabled ? (
              <div className="mx-auto mt-5 max-w-xl text-start">
                <Notice tone="info" title="Habibi isn't switched on yet">
                  Meanwhile, search <Link className="font-medium underline" href="/app/people">people</Link>, <Link className="font-medium underline" href="/app/companies">companies</Link> or{" "}
                  <Link className="font-medium underline" href="/app/search">local businesses</Link> with filters.
                </Notice>
              </div>
            ) : (
              <>
                <form
                  className="mx-auto mt-4 flex w-full max-w-[620px] items-center gap-3 rounded-xl sm:mt-8 border border-line-strong bg-white py-2 ps-4 pe-2 shadow-[0_1px_2px_rgb(23_23_23/0.05),0_18px_34px_-20px_rgb(23_23_23/0.35)] focus-within:border-brand-green sm:ps-5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void send(text);
                  }}
                >
                  <Icon icon={Sparkles} className="h-[22px] w-[22px] text-brand-green" />
                  <label htmlFor="habibi-input" className="sr-only">
                    Message Habibi
                  </label>
                  <input
                    id="habibi-input"
                    maxLength={500}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder={talking ? "Refine, e.g. only Abu Dhabi" : `Ask Habibi, e.g. CEOs in ${props.exampleEmirate ?? "Dubai"}`}
                    className="h-11 min-w-0 flex-1 truncate bg-transparent text-[15px] text-ink placeholder:text-muted focus:outline-none sm:h-12 sm:text-[17px]"
                    disabled={busy}
                    autoComplete="off"
                  />
                  <button type="submit" disabled={busy || !text.trim()} aria-label="Send" className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-brand-green text-white hover:bg-brand-green-hover disabled:opacity-60 sm:h-12 sm:w-12">
                    {busy ? <Spinner /> : <Icon icon={ArrowRight} className="h-5 w-5" />}
                  </button>
                </form>
                <div role="group" aria-label="Search type" className="mt-4 flex flex-wrap items-center justify-center gap-2 2xl:gap-2.5">
                  {SCOPES.map((s) => {
                    const on = pinned === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setPinned(on ? null : s.id)}
                        className={cx(
                          "inline-flex h-10 items-center gap-2 rounded-full border px-3 text-sm font-semibold shadow-[0_1px_2px_rgb(23_23_23/0.06)] transition-colors 2xl:h-11 2xl:px-[18px] 2xl:text-[15px]",
                          on ? "border-brand-green bg-brand-green-tint text-[#0b5d2e]" : "border-line bg-white text-ink hover:border-line-strong",
                        )}
                      >
                        <Icon icon={s.icon} className="h-[18px] w-[18px] text-brand-green" />
                        {s.label}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
            {!talking && busy && (
              <div aria-live="polite" className="mt-3 text-sm text-muted">
                <Thinking />
              </div>
            )}
          </div>
          <div className="pb-5 md:col-span-2 xl:col-span-1 xl:self-start xl:pb-0 xl:pt-1">{props.activity}</div>
        </div>
      </section>

      {/* ---------- Conversation and results (the real search, embedded) ---------- */}
      {talking && (
        <section aria-label="Conversation with Habibi" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Your conversation with Habibi</h2>
              <p className="text-xs text-muted">Habibi turns your messages into search filters. It never sees contact details or spends credits.</p>
            </div>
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
                <li key={m.id} className={cx("flex gap-3", m.cards ? "max-w-[min(100%,46rem)]" : "max-w-[85%]")}>
                  <img src="/home/habibi-hero.webp" alt="" aria-hidden width={378} height={630} className="h-8 w-8 shrink-0 rounded-full border border-line bg-brand-green-tint object-cover object-[50%_8%]" />
                  <div className="min-w-0 text-[15px] leading-6">
                    <span className="sr-only">Habibi: </span>
                    {m.tone === "error" ? (
                      <Notice tone="warn">{m.text}</Notice>
                    ) : (
                      <>
                        <p className={m.tone === "note" ? "text-sm text-muted" : undefined}>{m.text}</p>
                        {m.ignored && <p className="mt-1 text-xs text-muted">Not applied: {m.ignored.join("; ")}.</p>}
                        {m.cards && (
                          <div className="mt-2.5 space-y-2.5">
                            {m.cards.map((c, i) => (
                              <HabibiCard key={i} card={c} a={cardActions} />
                            ))}
                          </div>
                        )}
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
                {enabled ? (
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
