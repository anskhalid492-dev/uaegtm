// Press upload checks (C-144). The type always comes from the file's bytes, never its name or the browser's
// claim. Raster images reuse the Blog check (size read from the header). SVG is accepted for brand marks only
// and only when it carries no script, event handlers, foreign objects or outside references; it is always
// served with a sandboxing Content-Security-Policy as well. Brand guidelines are PDF; videos are MP4 or WebM.
import { inspectImage } from "@/lib/blog/image";

export type Kind = "logo" | "symbol" | "icon" | "guideline" | "screenshot" | "video" | "case_image";
export const KINDS: Kind[] = ["logo", "symbol", "icon", "guideline", "screenshot", "video", "case_image"];
export const BRAND_KINDS: Kind[] = ["logo", "symbol", "icon"];

export const LIMITS: Record<Kind | "thumb", number> = {
  logo: 5 * 1024 * 1024,
  symbol: 5 * 1024 * 1024,
  icon: 5 * 1024 * 1024,
  guideline: 20 * 1024 * 1024,
  screenshot: 10 * 1024 * 1024,
  case_image: 5 * 1024 * 1024,
  thumb: 5 * 1024 * 1024,
  // Uploads pass through the Worker in one request; longer films go on YouTube or Vimeo as a link.
  video: 50 * 1024 * 1024,
};
export const MAX_UPLOAD = Math.max(...Object.values(LIMITS));

export type Inspected = { contentType: string; format: string; width: number | null; height: number | null };
export type Check = { ok: true; file: Inspected } | { ok: false; error: string };

const ascii = (b: Uint8Array, o: number, n: number) => String.fromCharCode(...b.slice(o, o + n));
const mb = (n: number) => `${Math.round(n / 1024 / 1024)} MB`;

/** The SVG's own pixel size from width/height or its viewBox, or null when it has none. */
function svgSize(text: string): { width: number; height: number } | null {
  const tag = text.match(/<svg\b[^>]*>/i)?.[0] ?? "";
  const attr = (n: string) => tag.match(new RegExp(`\\s${n}="([\\d.]+)(px)?"`, "i"))?.[1];
  const w = Number(attr("width")), h = Number(attr("height"));
  if (w > 0 && h > 0) return { width: Math.round(w), height: Math.round(h) };
  const vb = tag.match(/viewBox="([^"]+)"/i)?.[1]?.trim().split(/[\s,]+/).map(Number);
  return vb && vb.length === 4 && vb[2] > 0 && vb[3] > 0 ? { width: Math.round(vb[2]), height: Math.round(vb[3]) } : null;
}

/** Why an SVG isn't safe to accept, or null when it is. */
export function svgProblem(text: string): string | null {
  if (!/^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<svg\b/i.test(text)) return "This isn't an SVG file.";
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) return "SVG files with a DOCTYPE or entities can't be uploaded.";
  if (/<script\b|<foreignObject\b|<iframe\b|<embed\b|<object\b/i.test(text)) return "SVG files with scripts or embedded content can't be uploaded.";
  if (/\son[a-z]+\s*=/i.test(text)) return "SVG files with event handlers can't be uploaded.";
  if (/javascript:|data:text\/html/i.test(text)) return "SVG files with script links can't be uploaded.";
  for (const m of text.matchAll(/(?:xlink:)?href\s*=\s*["']([^"']*)["']/gi)) if (!m[1].startsWith("#")) return "SVG files can only reference shapes inside themselves.";
  if (/url\(\s*['"]?(?!#)/i.test(text)) return "SVG files can only reference shapes inside themselves.";
  return null;
}

const isMp4 = (b: Uint8Array) => b.length > 12 && ascii(b, 4, 4) === "ftyp" && /^(isom|iso2|mp41|mp42|avc1|M4V |dash)$/.test(ascii(b, 8, 4));
const isWebm = (b: Uint8Array) => b.length > 4 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3;
const isPdf = (b: Uint8Array) => b.length > 5 && ascii(b, 0, 5) === "%PDF-";

/** Checks an upload for a press item kind (or a video thumbnail). */
export function inspectUpload(kind: Kind | "thumb", b: Uint8Array): Check {
  if (b.length === 0) return { ok: false, error: "The file is empty." };
  if (b.length > LIMITS[kind]) return { ok: false, error: `This file is too large. The limit is ${mb(LIMITS[kind])}.` };
  if (kind === "video") {
    if (isMp4(b)) return { ok: true, file: { contentType: "video/mp4", format: "MP4", width: null, height: null } };
    if (isWebm(b)) return { ok: true, file: { contentType: "video/webm", format: "WebM", width: null, height: null } };
    return { ok: false, error: "Videos must be MP4 or WebM files." };
  }
  if (kind === "guideline") {
    if (isPdf(b)) return { ok: true, file: { contentType: "application/pdf", format: "PDF", width: null, height: null } };
    const img = inspectImage(b);
    if (img && img.type !== "image/gif") return { ok: true, file: { contentType: img.type, format: img.type.slice(6).toUpperCase().replace("JPEG", "JPG"), width: img.width, height: img.height } };
    return { ok: false, error: "Brand guidelines must be a PDF, PNG, JPEG or WebP file." };
  }
  const img = inspectImage(b);
  if (img && img.type !== "image/gif") return { ok: true, file: { contentType: img.type, format: img.type.slice(6).toUpperCase().replace("JPEG", "JPG"), width: img.width, height: img.height } };
  if (BRAND_KINDS.includes(kind as Kind)) {
    const text = new TextDecoder("utf-8", { fatal: false }).decode(b);
    if (/<svg\b/i.test(text.slice(0, 4096))) {
      const problem = svgProblem(text);
      if (problem) return { ok: false, error: problem };
      const size = svgSize(text);
      return { ok: true, file: { contentType: "image/svg+xml", format: "SVG", width: size?.width ?? null, height: size?.height ?? null } };
    }
    return { ok: false, error: "Brand files must be SVG, PNG, JPEG or WebP." };
  }
  return { ok: false, error: "Images must be PNG, JPEG or WebP." };
}

/** Headers for serving a press file: never sniffed, SVG and PDF sandboxed. */
export function fileHeaders(contentType: string, cache: string, download: string | null): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": contentType, "Cache-Control": cache, "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox" };
  if (download) h["Content-Disposition"] = `attachment; filename="${download.replace(/[^\w.-]+/g, "-")}"`;
  return h;
}
