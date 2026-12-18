"use client";

// Global search (W4.0): one box in the top bar that opens People, Companies or Local businesses
// search with the keywords in the URL (`q=`). It only navigates: the search page runs the search,
// with its usual checks on the server. Press "/" anywhere (outside a text field) to jump to it.

import { Search } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { cx, Icon } from "@/components/ui";

const SCOPES = [
  {
    id: "people",
    label: "People",
    path: "/app/people",
    placeholder: "Search people by name or job title",
  },
  {
    id: "companies",
    label: "Companies",
    path: "/app/companies",
    placeholder: "Search companies by name or domain",
  },
  {
    id: "local",
    label: "Local businesses",
    path: "/app/search",
    placeholder: "Search local businesses by name",
  },
] as const;
type Scope = (typeof SCOPES)[number]["id"];

const scopeFor = (path: string): Scope => (path.startsWith("/app/companies") ? "companies" : path.startsWith("/app/search") ? "local" : "people");

/** True when a key press should stay with the element that has focus. */
const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

export function GlobalSearch({ className }: { className?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [scope, setScope] = useState<Scope>(scopeFor(pathname));
  const [seen, setSeen] = useState(pathname);
  if (pathname !== seen) {
    setSeen(pathname);
    setScope(scopeFor(pathname));
  }
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const current = SCOPES.find((s) => s.id === scope)!;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return;
      // Only the visible box answers (there's one for desktop and one for small screens).
      if (!input.current || input.current.offsetParent === null) return;
      e.preventDefault();
      input.current.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <form
      role="search"
      aria-label="Search UAEGTM"
      className={cx("flex h-9 min-w-0 items-center rounded border border-line-strong bg-white focus-within:border-ink", className)}
      onSubmit={(e) => {
        e.preventDefault();
        const q = text.trim();
        router.push(q ? `${current.path}?q=${encodeURIComponent(q)}` : current.path);
        setText("");
      }}
    >
      <label htmlFor={`${id}-scope`} className="sr-only">
        Search area
      </label>
      <select
        id={`${id}-scope`}
        value={scope}
        onChange={(e) => setScope(e.target.value as Scope)}
        className="h-full shrink-0 rounded-s border-e border-line bg-surface ps-2.5 pe-1 text-sm font-medium text-ink outline-none"
      >
        {SCOPES.map((s) => (
          <option key={s.id} value={s.id}>
            {s.label}
          </option>
        ))}
      </select>
      <Icon icon={Search} className="ms-2.5 shrink-0 text-muted" />
      <input
        ref={input}
        type="search"
        aria-label={`Search all ${current.label.toLowerCase()}`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={current.placeholder}
        className="h-full min-w-0 flex-1 bg-transparent px-2 text-sm text-ink outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
      />
      <kbd aria-hidden="true" className="me-2 hidden rounded border border-line px-1.5 font-mono text-xs text-muted lg:inline">
        /
      </kbd>
    </form>
  );
}
