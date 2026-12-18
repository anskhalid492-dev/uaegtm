// Profile photos and workspace logos (core/0025). Stored only in private R2 (never a public URL) and
// served through authenticated routes: a profile photo to its owner and people who share a workspace
// with them; a logo to that workspace's members. Type is decided from the file's bytes, not its name.

export const MAX_IMAGE_BYTES = 1_000_000;
export type ImageType = { ext: "png" | "jpg" | "webp"; mime: "image/png" | "image/jpeg" | "image/webp" };

/** PNG, JPEG or WebP by magic bytes; anything else (including SVG, which can carry script) is refused. */
export function sniffImage(bytes: Uint8Array): ImageType | null {
  const b = (i: number) => bytes[i];
  if (bytes.length >= 8 && b(0) === 0x89 && b(1) === 0x50 && b(2) === 0x4e && b(3) === 0x47 && b(4) === 0x0d && b(5) === 0x0a && b(6) === 0x1a && b(7) === 0x0a) return { ext: "png", mime: "image/png" };
  if (bytes.length >= 3 && b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (bytes.length >= 12 && String.fromCharCode(b(0), b(1), b(2), b(3)) === "RIFF" && String.fromCharCode(b(8), b(9), b(10), b(11)) === "WEBP") return { ext: "webp", mime: "image/webp" };
  return null;
}

export const MIME_OF: Record<string, ImageType["mime"]> = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" };

export function imageKey(kind: "avatar" | "logo", ownerId: string, ext: ImageType["ext"]): string {
  return `${kind === "avatar" ? "avatars" : "logos"}/${ownerId}/${crypto.randomUUID()}.${ext}`;
}

/** Response headers for a served image: private, short cache, no type guessing, no script. */
export function imageHeaders(mime: string): HeadersInit {
  return { "Content-Type": mime, "Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox" };
}
