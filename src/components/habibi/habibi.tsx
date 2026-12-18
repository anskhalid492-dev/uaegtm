"use client";

// Habibi on Home (C-70). The customer types what they're looking for; /api/app/habibi turns it into
// filters (validated on the server); the filters go into the URL and the EXISTING search component
// runs them through the existing search API, with its counts, masking, reveal and export flows. Habibi
// itself never sees results, reveals, exports or spends credits.
import { ArrowUp, BotMessageSquare, ExternalLink, RotateCcw } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { B2BSearch } from "@/components/search/b2b-search";
import { LocalSearch } from "@/components/search/local-search";
import { Button, Icon, Notice, Spinner, Textarea } from "@/components/ui";
import { saveConversation, useConversation, type Message, type Product } from "./store";

type Option = { id: string; label: string };
type ListOption = { id: string; name: string };
export type HabibiProps = {
  workspaceId: string;
  /** Name of the active AI provider, or null when Habibi is switched off. */
  provider: string | null;
  emirates: Option[];
  categories: Option[];
  lists: Record<Product, ListOption[]>;
  access: { reveals: boolean; exports: boolean };
  can: { reveal: boolean; export: boolean };
  banner?: React.ReactNode;
};

export const SUGGESTIONS = ["Find CEOs in Dubai.", "Find marketing managers in Abu Dhabi.", "Find IT companies in the UAE.", "Find restaurants in Sharjah."];
const FULL_SEARCH: Record<Product, string> = { people: "/app/people", companies: "/app/companies", local: "/app/search" };
const id = () => Math.random().toString(36).slice(2, 10);

export function Habibi(props: HabibiProps) {
  const { workspaceId, provider } = props;
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const convo = useConversation(workspaceId);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const product = convo.product;
  const current = params.toString();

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
    try {
      const res = await fetch("/api/app/habibi", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          message,
          product,
          params: current,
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
    <div className="space-y-6">
      <section aria-labelledby="habibi-title" className="mx-auto w-full max-w-3xl">
        <div className="flex items-center gap-3">
          <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded bg-brand-green text-white">
            <Icon icon={BotMessageSquare} className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 id="habibi-title" className="text-xl font-semibold tracking-tight">
              Habibi
            </h2>
            <p className="text-sm text-muted">Your UAE sales research assistant.</p>
          </div>
          {convo.messages.length > 0 && (
            <Button variant="quiet" size="sm" className="ms-auto" onClick={reset} disabled={busy}>
              <Icon icon={RotateCcw} />
              New conversation
            </Button>
          )}
        </div>

        {convo.messages.length > 0 && (
          <ol aria-label="Conversation with Habibi" className="mt-5 space-y-3">
            {convo.messages.map((m) =>
              m.role === "user" ? (
                <li key={m.id} className="flex justify-end">
                  <p className="max-w-[85%] rounded bg-surface px-3 py-2 text-sm">
                    <span className="sr-only">You: </span>
                    {m.text}
                  </p>
                </li>
              ) : (
                <li key={m.id} className="max-w-[85%] text-sm">
                  <span className="sr-only">Habibi: </span>
                  {m.tone === "error" ? (
                    <Notice tone="warn">{m.text}</Notice>
                  ) : (
                    <>
                      <p className="leading-relaxed">{m.text}</p>
                      {m.ignored && <p className="mt-1 text-xs text-muted">Not applied: {m.ignored.join("; ")}.</p>}
                    </>
                  )}
                </li>
              ),
            )}
          </ol>
        )}

        <div aria-live="polite" className="min-h-0 text-sm text-muted">
          {busy && (
            <p className="mt-3 inline-flex items-center gap-2">
              <Spinner />
              Habibi is understanding your request…
            </p>
          )}
        </div>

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
              className="mt-5 flex items-end gap-2 rounded border border-line-strong bg-white p-2 focus-within:border-brand-green"
              onSubmit={(e) => {
                e.preventDefault();
                void send(text);
              }}
            >
              <label htmlFor="habibi-input" className="sr-only">
                Message Habibi
              </label>
              <Textarea
                id="habibi-input"
                rows={2}
                maxLength={500}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void send(text);
                  }
                }}
                placeholder={convo.messages.length ? "Refine: e.g. only Dubai, or add directors" : "Who are you looking for? e.g. Find CEOs in Dubai"}
                className="min-h-0 flex-1 resize-none border-0 px-2 focus:outline-none focus-visible:outline-none"
                disabled={busy}
              />
              <Button type="submit" disabled={busy || !text.trim()} aria-label="Send">
                <Icon icon={ArrowUp} />
                <span className="max-sm:sr-only">Send</span>
              </Button>
            </form>
            {convo.messages.length === 0 && (
              <ul aria-label="Suggestions" className="mt-3 flex flex-wrap gap-2">
                {SUGGESTIONS.map((s) => (
                  <li key={s}>
                    <button type="button" onClick={() => void send(s)} disabled={busy} className="rounded border border-line px-2.5 py-1 text-sm hover:border-line-strong hover:bg-surface disabled:opacity-50">
                      {s}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-muted">
              Habibi turns your request into search filters. Your messages are processed by {provider}. Habibi never sees contact details, reveals them or spends credits; this conversation is kept only in this browser tab.
            </p>
          </>
        )}
      </section>

      {product && (
        <div>
          {product === "local" ? (
            <LocalSearch key="local" {...searchProps} categories={props.categories} lists={props.lists.local} headerEnd={fullLink} />
          ) : (
            <B2BSearch key={product} {...searchProps} product={product} lists={props.lists[product]} access={props.access} can={props.can} banner={props.banner} headerEnd={fullLink} />
          )}
        </div>
      )}
    </div>
  );
}
