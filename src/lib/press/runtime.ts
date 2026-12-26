// Press & Media Kit runtime glue (C-144): live facts, file serving and the queue build, shared by the public
// routes, the admin routes and the Worker's queue consumer.
import type { Db } from "@/lib/db/types";
import { getLaunchControls } from "@/lib/launch/controls";
import { getContactEmail } from "@/lib/settings/contact";
import { fileHeaders } from "./files";
import { buildPackage } from "./package";
import { countDownload, type Item } from "./service";

export const SITE = "https://uaegtm.com";

/** Facts read live from the platform: whether customers can sign up here, and the monitored contact address. */
export async function liveFacts(core: Db, env: { APP_ENV?: string }) {
  const [c, email] = await Promise.all([getLaunchControls(core, env), getContactEmail(core)]);
  const open = c.customerSignIn && c.registration === "open" && !c.privateBeta && !c.maintenance;
  return {
    availability: open ? "Open for sign-up" : c.customerSignIn && c.registration !== "closed" ? "Private beta: sign-up by invitation" : "Pre-launch: customer sign-up hasn't opened yet",
    contactEmail: email,
  };
}

/** Reads a file shipped with the site through the Worker's static assets. */
export const staticReader = (assets: Fetcher | undefined) => async (path: string): Promise<Uint8Array | null> => {
  if (!assets || !/^\/(brand|press)\/[\w./@-]+$/.test(path) || path.includes("..")) return null;
  const r = await assets.fetch(new Request(`https://assets.local${path}`));
  return r.ok ? new Uint8Array(await r.arrayBuffer()) : null;
};

/** Streams an item's file. `download` adds an attachment name and counts the download (public route only). */
export async function serveItem(env: { DB: Db; FILES: R2Bucket; ASSETS?: Fetcher }, i: Item, opts: { thumb?: boolean; download?: boolean; publicCache?: boolean }): Promise<Response> {
  const cache = opts.publicCache ? "public, max-age=300" : "private, no-store";
  if (opts.thumb) {
    if (!i.thumbKey) return new Response(null, { status: 404 });
    const o = await env.FILES.get(i.thumbKey);
    return o ? new Response(o.body, { headers: fileHeaders(o.httpMetadata?.contentType ?? "image/png", cache, null) }) : new Response(null, { status: 404 });
  }
  if (i.source === "external") return new Response(null, { status: 404 });
  if (opts.download && !i.downloadable) return new Response(null, { status: 404 });
  const name = opts.download ? i.filename || `uaegtm-${i.id}.${i.format.toLowerCase()}` : null;
  let body: ReadableStream | Uint8Array | null = null;
  if (i.source === "official") body = await staticReader(env.ASSETS)(i.staticPath!);
  else if (i.r2Key) body = (await env.FILES.get(i.r2Key))?.body ?? null;
  if (!body) return new Response(null, { status: 404 });
  if (opts.download && opts.publicCache) await countDownload(env.DB, i.id).catch(() => {});
  return new Response(body as BodyInit, { headers: { ...fileHeaders(i.contentType, cache, name), ...(i.kind === "video" ? { "Accept-Ranges": "none" } : {}) } });
}

/** Queue consumer step for `press.package`. */
export async function runPackageJob(env: { DB: Db; FILES: R2Bucket; ASSETS?: Fetcher; APP_ENV?: string }, id: string) {
  const live = await liveFacts(env.DB, env);
  return buildPackage(
    { db: env.DB, files: env.FILES, readStatic: staticReader(env.ASSETS), siteUrl: SITE, liveFacts: [{ label: "Availability", value: live.availability }, { label: "Press contact", value: live.contactEmail }] },
    id,
  );
}
