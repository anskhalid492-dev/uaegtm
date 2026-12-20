// One place for the states a customer can run into, so every page says the same thing in the same way:
// what happened, and what to do next. Each state mirrors a check the server makes; showing it never
// replaces that check.
import Link from "next/link";
import { Banner, EmptyState, Notice } from "@/components/ui";

export type FeatureStateKind = "suspended" | "restricted" | "spending_blocked" | "not_found" | "unavailable" | "rate_limited" | "access_off";

type Copy = { title: string; body: string };

/** Plain-words copy for each state. `what` names the thing ("person", "list"); `contact` is the support address. */
export function featureStateCopy(kind: FeatureStateKind, o: { what?: string; workspace?: string; contact?: string; access?: { reveals: boolean; exports: boolean } } = {}): Copy {
  const what = o.what ?? "page";
  const contact = o.contact ? `Contact ${o.contact}` : "Contact UAEGTM support";
  switch (kind) {
    case "suspended":
      return { title: `${o.workspace ?? "This workspace"} is suspended`, body: `Nobody can use this workspace until UAEGTM reactivates it. ${contact} if you think this is a mistake.` };
    case "restricted":
      return { title: "This workspace is restricted", body: `UAEGTM has paused contact reveals, exports, buying credits and new invitations here. Searching, profiles, lists and everything already saved still work. ${contact} to resolve it.` };
    case "spending_blocked":
      return { title: "Credit spending is paused", body: `UAEGTM has paused credit spending for this workspace, so unlocking contact details and exports won't work. Searching, profiles and lists still work. ${contact} to resolve it.` };
    case "not_found":
      return { title: `This ${what} isn't available`, body: "It may have been removed, it isn't published, or it's private to someone else." };
    case "rate_limited":
      return { title: "Slow down a little", body: "You've made many requests in a short time. Wait a few seconds and try again." };
    case "access_off": {
      // Which of the two switches is off (the server refuses either way; this only explains it).
      const r = o.access?.reveals ?? false;
      const e = o.access?.exports ?? false;
      const off = !r && !e ? "Unlocking contact details and exports aren't" : !r ? "Unlocking contact details isn't" : "Exports aren't";
      return { title: `${off} available yet`, body: "You can search, open profiles and build lists. This opens here once UAEGTM switches it on." };
    }
    case "unavailable":
      return { title: "Temporarily unavailable", body: `We couldn't load this ${what} right now. Reload in a moment.` };
  }
}

export function FeatureState({
  kind,
  what,
  workspace,
  contact,
  access,
  back,
  children,
}: {
  kind: FeatureStateKind;
  access?: { reveals: boolean; exports: boolean };
  what?: string;
  workspace?: string;
  contact?: string;
  /** Where to go instead (not-found states). */
  back?: { href: string; label: string };
  /** Extra sentence specific to the page. */
  children?: React.ReactNode;
}) {
  const c = featureStateCopy(kind, { what, workspace, contact, access });
  const body = (
    <>
      {c.body}
      {children ? <> {children}</> : null}
    </>
  );
  if (kind === "restricted") return <Banner tone="warn" title={c.title}>{body}</Banner>;
  if (kind === "spending_blocked") return <Banner tone="warn" title={c.title}>{body}</Banner>;
  if (kind === "access_off") return <Banner title={c.title}>{body}</Banner>;
  if (kind === "not_found")
    return (
      <EmptyState
        title={c.title}
        body={c.body}
        action={
          back && (
            <Link href={back.href} className="text-sm font-medium text-brand-green hover:underline">
              {back.label}
            </Link>
          )
        }
      />
    );
  return (
    <div className="max-w-2xl">
      <Notice tone="warn" title={c.title}>
        {body}
      </Notice>
    </div>
  );
}
