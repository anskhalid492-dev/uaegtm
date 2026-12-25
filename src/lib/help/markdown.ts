// Help Center article format (founder brief, 2026-12-25): a small, strict Markdown subset parsed into blocks.
// The page renders the blocks as React elements, so article text can never become HTML or script: there's
// nothing to sanitise because nothing is ever injected. Only these links survive: /paths, https://, mailto:.
//
//   ## Heading / ### Subheading          paragraphs, **bold**, *italic*, `code`, [text](href)
//   - item / 1. item                     | a | b | tables (second line |---|---|)
//   ![alt](/help/media/ID "caption")     ```code``` blocks
//   > [!NOTE] / [!TIP] / [!WARNING] text callouts, continued on following "> " lines
//   :::steps … ::: with "1. Title: detail" lines      {{price:pack_id}} style values (see fill)

export type Inline = { t: "text"; v: string } | { t: "b"; c: Inline[] } | { t: "i"; c: Inline[] } | { t: "code"; v: string } | { t: "a"; href: string; c: Inline[] };
export type Block =
  | { t: "h2" | "h3"; id: string; c: Inline[]; text: string }
  | { t: "p"; c: Inline[] }
  | { t: "ul" | "ol"; items: Inline[][] }
  | { t: "table"; head: Inline[][]; rows: Inline[][][] }
  | { t: "img"; src: string; alt: string; caption: string }
  | { t: "callout"; kind: "note" | "tip" | "warning"; c: Inline[][] }
  | { t: "steps"; items: { title: Inline[]; detail: Inline[] }[] }
  | { t: "code"; v: string };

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
export const safeImage = (src: string) => (/^\/(help\/media\/[A-Za-z0-9-]{8,64}|help-images\/[\w.-]+\.(png|jpe?g|webp))$/.test(src.trim()) ? src.trim() : null);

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
export function parse(md: string): Block[] {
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
    if ((m = s.match(/^(#{1,3})\s+(.+)$/))) {
      const c = inline(m[2]);
      const text = plain(c);
      blocks.push({ t: m[1].length === 3 ? "h3" : "h2", id: headingId(text), c, text });
      i++;
      continue;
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
      const src = safeImage(m[2]);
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
    while (i < lines.length && lines[i].trim() && !/^(#{1,3}\s|[-*]\s|\d+\.\s|>|\||!\[|```|:::)/.test(lines[i].trim())) para.push(lines[i++].trim());
    blocks.push({ t: "p", c: inline(para.join(" ")) });
  }
  return blocks;
}

/** Plain text of a body, for search, word counts and descriptions. */
export function textOf(blocks: Block[]): string {
  const parts: string[] = [];
  for (const b of blocks) {
    if (b.t === "h2" || b.t === "h3") parts.push(b.text);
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
