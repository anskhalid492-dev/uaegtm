"use client";
// Small interactive parts of a Help article: copy link, the helpful vote and the view count.
import { Check, Link2, ThumbsDown, ThumbsUp } from "lucide-react";
import { useEffect, useState } from "react";

const post = (body: object) => fetch("/api/help", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

export function CopyLink() {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(location.href.split("#")[0]).then(() => { setDone(true); setTimeout(() => setDone(false), 2000); }).catch(() => {});
      }}
      className="pill pill-light !h-9 !px-4 text-sm"
    >
      {done ? <Check size={15} aria-hidden /> : <Link2 size={15} aria-hidden />}
      <span aria-live="polite">{done ? "Link copied" : "Copy link"}</span>
    </button>
  );
}

export function Feedback({ slug }: { slug: string }) {
  const [state, setState] = useState<"idle" | "sending" | "thanks" | "error">("idle");
  const vote = (helpful: boolean) => {
    setState("sending");
    post({ action: "vote", slug, helpful }).then((r) => setState(r.ok ? "thanks" : "error")).catch(() => setState("error"));
  };
  return (
    <section aria-labelledby="feedback-title" className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-black/10 bg-white px-6 py-5">
      <h2 id="feedback-title" className="text-[17px] font-semibold text-black">Was this article helpful?</h2>
      <div aria-live="polite">
        {state === "thanks" ? (
          <p className="text-[15px] font-medium text-olive">Thanks for telling us.</p>
        ) : (
          <div className="flex items-center gap-2">
            {state === "error" && <p className="mr-2 text-sm text-danger">That didn&apos;t send. Try again.</p>}
            <button type="button" disabled={state === "sending"} onClick={() => vote(true)} className="pill pill-sage !h-10 !px-5 text-sm"><ThumbsUp size={15} aria-hidden />Yes</button>
            <button type="button" disabled={state === "sending"} onClick={() => vote(false)} className="pill pill-light !h-10 !px-5 text-sm"><ThumbsDown size={15} aria-hidden />No</button>
          </div>
        )}
      </div>
    </section>
  );
}

/** Counts one view per article per browser session. Nothing personal is sent. */
export function ViewBeacon({ slug }: { slug: string }) {
  useEffect(() => {
    const key = `help-view:${slug}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      /* storage unavailable: still count once for this page load */
    }
    post({ action: "view", slug }).catch(() => {});
  }, [slug]);
  return null;
}
