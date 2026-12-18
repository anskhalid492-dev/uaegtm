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
    placeholder: "Search people",
  },
  {
    id: "companies",
    label: "Companies",
    path: "/app/companies",
    placeholder: "Search companies",
  },
  {
    id: "local",
    label: "Local businesses",
    path: "/app/search",
    placeholder: "Search local businesses",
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
      className={cx("flex h-11 min-w-0 items-center rounded-[10px] border border-line-strong bg-white shadow-[0_1px_2px_rgb(23_23_23/0.04),0_8px_20px_-14px_rgb(23_23_23/0.25)] focus-within:border-brand-green focus-within:shadow-[0_0_0_3px_rgb(0_132_61/0.14)]", className)}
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
        className="h-full shrink-0 rounded-s-[10px] border-e border-line bg-white ps-3.5 pe-2 text-sm font-semibold text-ink outline-none"
      >
        {SCOPES.map((s) => (
          <option key={s.id} value={s.id}>
            {s.label}
          </option>
        ))}
      </select>
      <Icon icon={Search} className="ms-3 shrink-0 text-muted" />
      <input
        ref={input}
        type="search"
        aria-label={`Search all ${current.label.toLowerCase()}`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={current.placeholder}
        className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-[15px] text-ink outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
      />
      <kbd aria-hidden="true" className="me-2.5 hidden rounded-[5px] border border-line-strong px-1.5 font-mono text-xs text-muted lg:inline">
        /
      </kbd>
    </form>
  );
}
