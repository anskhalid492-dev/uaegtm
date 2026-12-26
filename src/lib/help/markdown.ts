// Help Center article format (founder brief, 2026-12-25): a small, strict Markdown subset parsed into blocks.
// The page renders the blocks as React elements, so article text can never become HTML or script: there's
// nothing to sanitise because nothing is ever injected. Only these links survive: /paths, https://, mailto:.
//
//   ## Heading / ### Subheading          paragraphs, **bold**, *italic*, `code`, [text](href)
//   - item / 1. item                     | a | b | tables (second line |---|---|)
//   ![alt](/help/media/ID "caption")     ```code``` blocks
//   > [!NOTE] / [!TIP] / [!WARNING] text callouts, continued on following "> " lines
//   :::steps … ::: with "1. Title: detail" lines      {{price:pack_id}} style values (see fill)
//
// Blog articles (parse(md, { blog: true }), C-141) also get:
//   #### Minor heading                   > quote text / > — Attribution      --- (divider)
//   :::gallery … ::: with one image per line          !video(https://www.youtube.com/watch?v=ID "caption")
//   :::cta key                           (a UAEGTM product box; keys in src/lib/blog/ctas.ts)
//   images from /blog/media/ID (uploaded in Admin → Blog → Media)

export type Inline = { t: "text"; v: string } | { t: "b"; c: Inline[] } | { t: "i"; c: Inline[] } | { t: "code"; v: string } | { t: "a"; href: string; c: Inline[] };
export type Block =
  | { t: "h2" | "h3"; id: string; c: Inline[]; text: string }
  | { t: "p"; c: Inline[] }
  | { t: "ul" | "ol"; items: Inline[][] }
  | { t: "table"; head: Inline[][]; rows: Inline[][][] }
  | { t: "img"; src: string; alt: string; caption: string }
  | { t: "callout"; kind: "note" | "tip" | "warning"; c: Inline[][] }
  | { t: "steps"; items: { title: Inline[]; detail: Inline[] }[] }
  | { t: "code"; v: string }
  // Blog only (parse with { blog: true }).
  | { t: "h4"; id: string; c: Inline[]; text: string }
  | { t: "quote"; c: Inline[][]; cite: string }
  | { t: "hr" }
  | { t: "gallery"; images: { src: string; alt: string; caption: string }[] }
  | { t: "video"; provider: "youtube" | "vimeo"; id: string; caption: string }
  | { t: "cta"; key: string };
export type ParseOptions = { blog?: boolean };

export const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

/** Links an article may carry. Everything else is shown as plain text. */
export function safeHref(href: string): string | null {
  const h = href.trim();
  if (/^\/(?!\/)[\w\-./?=&#%]*$/.test(h)) return h;
  if (/^https:\/\/[\w.-]+(?::\d+)?(\/[\w\-./?=&#%~+:@]*)?$/i.test(h)) return h;
  if (/^mailto:[\w.+-]+@[\w.-]+(\?[\w=&%.+-]*)?$/i.test(h)) return h;
  return null;
}
/** Images only from UAEGTM's own Help media route or public files. */
export const safeImage = (src: string, o: ParseOptions = {}) => {
  const s = src.trim();
  if (/^\/(help\/media\/[A-Za-z0-9-]{8,64}|help-images\/[\w.-]+\.(png|jpe?g|webp))$/.test(s)) return s;
  return o.blog && /^\/blog\/media\/[A-Za-z0-9-]{8,64}$/.test(s) ? s : null;
};

/** Approved video providers (C-141): YouTube (no-cookie embed) and Vimeo. Anything else is dropped. */
export function videoOf(url: string): { provider: "youtube" | "vimeo"; id: string } | null {
  const u = url.trim();
  let m = u.match(/^https:\/\/(?:www\.|m\.)?youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)([A-Za-z0-9_-]{11})(?:[&?#].*)?$/) ?? u.match(/^https:\/\/youtu\.be\/([A-Za-z0-9_-]{11})(?:[?#].*)?$/);
  if (m) return { provider: "youtube", id: m[1] };
  m = u.match(/^https:\/\/(?:www\.|player\.)?vimeo\.com\/(?:video\/)?(\d{6,12})(?:[/?#].*)?$/);
  return m ? { provider: "vimeo", id: m[1] } : null;
}

export function inline(src: string): Inline[] {
  const out: Inline[] = [];
  let i = 0;
  let buf = "";
  const flush = () => { if (buf) { out.push({ t: "text", v: buf }); buf = ""; } };
  while (i < src.length) {
    const rest = src.slice(i);
    let m: RegExpMatchArray | null;
    if ((m = rest.match(/^`([^`]+)`/))) { flush(); out.push({ t: "code", v: m[1] }); i += m[0].length; continue; }
    if ((m = rest.match(/^\*\*(.+?)\*\*/))) { flush(); out.push({ t: "b", c: inline(m[1]) }); i += m[0].length; continue; }
    if ((m = rest.match(/^\*([^*\s][^*]*?)\*/))) { flush(); out.push({ t: "i", c: inline(m[1]) }); i += m[0].length; continue; }
    if ((m = rest.match(/^\[([^\]]+)\]\(([^)\s]+)\)/))) {
      flush();
      const href = safeHref(m[2]);
      if (href) out.push({ t: "a", href, c: inline(m[1]) });
      else out.push({ t: "text", v: m[1] });
      i += m[0].length;
      continue;
    }
    buf += src[i];
    i++;
  }
  flush();
  return out;
}

export const plain = (c: Inline[]): string => c.map((x) => (x.t === "text" || x.t === "code" ? x.v : plain(x.c))).join("");
const cells = (line: string) => line.trim().replace(/^\||\|$/g, "").split("|").map((s) => inline(s.trim()));

/** Parses an article body (after values are filled in) into blocks. Never throws. */
export function parse(md: string, o: ParseOptions = {}): Block[] {
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  const ids = new Map<string, number>();
  const headingId = (text: string) => {
    const base = slugify(text) || "section";
    const n = (ids.get(base) ?? 0) + 1;
    ids.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  };
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const s = line.trim();
    if (!s) { i++; continue; }
    let m: RegExpMatchArray | null;
    if (s.startsWith("```")) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) code.push(lines[i++]);
      i++;
      blocks.push({ t: "code", v: code.join("\n") });
      continue;
    }
    if ((m = s.match(/^(#{1,4})\s+(.+)$/)) && (m[1].length < 4 || o.blog)) {
      const c = inline(m[2]);
      const text = plain(c);
      blocks.push({ t: m[1].length === 4 ? "h4" : m[1].length === 3 ? "h3" : "h2", id: headingId(text), c, text });
      i++;
      continue;
    }
    if (o.blog) {
      if (/^(-{3,}|\*{3,})$/.test(s)) { blocks.push({ t: "hr" }); i++; continue; }
      if (s === ":::gallery") {
        const images: { src: string; alt: string; caption: string }[] = [];
        i++;
        while (i < lines.length && lines[i].trim() !== ":::") {
          const x = lines[i].trim().match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/);
          const src = x ? safeImage(x[2], o) : null;
          if (x && src) images.push({ src, alt: x[1], caption: x[3] ?? "" });
          i++;
        }
        i++;
        if (images.length) blocks.push({ t: "gallery", images });
        continue;
      }
      if ((m = s.match(/^:::cta\s+([a-z0-9-]{2,40})\s*$/))) { blocks.push({ t: "cta", key: m[1] }); i++; continue; }
      if ((m = s.match(/^!video\(([^)\s]+)(?:\s+"([^"]*)")?\)$/))) {
        const v = videoOf(m[1]);
        if (v) blocks.push({ t: "video", ...v, caption: m[2] ?? "" });
        i++;
        continue;
      }
      if (s.startsWith(">") && !/^>\s*\[!(NOTE|TIP|WARNING)\]/i.test(s)) {
        const raw: string[] = [];
        while (i < lines.length && lines[i].trim().startsWith(">")) raw.push(lines[i++].trim().replace(/^>\s?/, ""));
        const last = raw[raw.length - 1] ?? "";
        const cite = /^(—|--|–)\s*\S/.test(last) ? last.replace(/^(—|--|–)\s*/, "") : "";
        const body = (cite ? raw.slice(0, -1) : raw).join("\n").split(/\n\s*\n/).map((p) => p.replace(/\n/g, " ").trim()).filter(Boolean);
        if (body.length) blocks.push({ t: "quote", c: body.map(inline), cite });
        continue;
      }
    }
    if (s === ":::steps") {
      const items: { title: Inline[]; detail: Inline[] }[] = [];
      i++;
      while (i < lines.length && lines[i].trim() !== ":::") {
        const x = lines[i].trim().match(/^\d+\.\s+(.+)$/);
        if (x) {
          const [title, ...detail] = x[1].split(/:\s+/);
          items.push({ title: inline(title), detail: inline(detail.join(": ")) });
        }
        i++;
      }
      i++;
      if (items.length) blocks.push({ t: "steps", items });
      continue;
    }
    if ((m = s.match(/^>\s*\[!(NOTE|TIP|WARNING)\]\s*(.*)$/i))) {
      const paras = [m[2]];
      i++;
      while (i < lines.length && lines[i].trim().startsWith(">")) { paras.push(lines[i].trim().replace(/^>\s?/, "")); i++; }
      const grouped = paras.join("\n").split(/\n\s*\n/).map((p) => p.replace(/\n/g, " ").trim()).filter(Boolean);
      blocks.push({ t: "callout", kind: m[1].toLowerCase() as "note" | "tip" | "warning", c: grouped.map(inline) });
      continue;
    }
    if ((m = s.match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/))) {
      const src = safeImage(m[2], o);
      if (src) blocks.push({ t: "img", src, alt: m[1], caption: m[3] ?? "" });
      i++;
      continue;
    }
    if (s.startsWith("|") && i + 1 < lines.length && /^\|?\s*:?-{2,}/.test(lines[i + 1].trim())) {
      const head = cells(s);
      i += 2;
      const rows: Inline[][][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) rows.push(cells(lines[i++]));
      blocks.push({ t: "table", head, rows });
      continue;
    }
    if (/^[-*]\s+/.test(s) || /^\d+\.\s+/.test(s)) {
      const ordered = /^\d+\./.test(s);
      const items: Inline[][] = [];
      while (i < lines.length && (ordered ? /^\d+\.\s+/ : /^[-*]\s+/).test(lines[i].trim())) items.push(inline(lines[i++].trim().replace(/^([-*]|\d+\.)\s+/, "")));
      blocks.push({ t: ordered ? "ol" : "ul", items });
      continue;
    }
    const para: string[] = [s];
    i++;
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|[-*]\s|\d+\.\s|>|\||!\[|```|:::)/.test(lines[i].trim()) && !(o.blog && /^(!video\(|-{3,}$|\*{3,}$)/.test(lines[i].trim()))) para.push(lines[i++].trim());
    blocks.push({ t: "p", c: inline(para.join(" ")) });
  }
  return blocks;
}

/** Plain text of a body, for search, word counts and descriptions. */
export function textOf(blocks: Block[]): string {
  const parts: string[] = [];
  for (const b of blocks) {
    if (b.t === "h2" || b.t === "h3" || b.t === "h4") parts.push(b.text);
    else if (b.t === "quote") parts.push(...b.c.map(plain), b.cite);
    else if (b.t === "gallery") parts.push(...b.images.map((x) => x.caption || x.alt));
    else if (b.t === "video") parts.push(b.caption);
    else if (b.t === "p") parts.push(plain(b.c));
    else if (b.t === "ul" || b.t === "ol") parts.push(...b.items.map(plain));
    else if (b.t === "table") parts.push(...b.head.map(plain), ...b.rows.flat().map(plain));
    else if (b.t === "img") parts.push(b.caption || b.alt);
    else if (b.t === "callout") parts.push(...b.c.map(plain));
    else if (b.t === "steps") parts.push(...b.items.map((x) => `${plain(x.title)} ${plain(x.detail)}`));
    else if (b.t === "code") parts.push(b.v);
  }
  return parts.join("\n");
}
/** Lower case, no accents or punctuation: the form search_text is stored and matched in. */
export const normalise = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\s'-]/g, " ").replace(/\s+/g, " ").trim();
export const wordCount = (text: string) => (text.match(/[\p{L}\p{N}][\p{L}\p{N}'’.,-]*/gu) ?? []).length;

/**
 * Live values an article may use, so prices and limits never go stale (founder, 2026-12-25):
 * {{price:pack_id}} {{credits:pack_id}} {{per1000:pack_id}} {{name:pack_id}} {{reveal:email}} {{reveal:phone}}
 * {{trial:credits}} {{trial:days}} (only while the trial is on), {{validity}} ("expire 12 months after purchase"), {{contact}}, and {{packs}} (a table of the packages on sale).
 * {{key|words}} shows the words when the value isn't available (a disabled price, say); without them an
 * unavailable value becomes "(not set)", which the admin preview flags. Never an invented figure.
 */
export type Values = Record<string, string>;
export const MISSING = "(not set)";
const VALUE = /\{\{\s*([a-z0-9_]+(?::[a-z0-9_]+)?)\s*(?:\|([^{}]*))?\}\}/gi;
export function fill(md: string, values: Values): string {
  return md.replace(VALUE, (_, k: string, fallback?: string) => values[k.toLowerCase()] ?? (fallback !== undefined ? fallback.trim() : MISSING));
}
export const placeholders = (md: string) => [...md.matchAll(VALUE)].map((m) => ({ key: m[1].toLowerCase(), fallback: m[2] !== undefined }));
