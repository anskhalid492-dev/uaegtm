// Blog image checks (C-141): the file type comes from its first bytes (never the name or the browser's claim)
// and the pixel size from its header, so pages can reserve the image's space before it loads. SVG is refused
// (it can carry script); anything that isn't a well-formed PNG, JPEG, WebP or GIF is refused.
export type ImageType = "image/png" | "image/jpeg" | "image/webp" | "image/gif";
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_IMAGE_SIDE = 12_000;

const u16be = (b: Uint8Array, o: number) => (b[o] << 8) | b[o + 1];
const u16le = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8);
const u24le = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8) | (b[o + 2] << 16);
const u32be = (b: Uint8Array, o: number) => ((b[o] << 24) >>> 0) + ((b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]);
const ascii = (b: Uint8Array, o: number, n: number) => String.fromCharCode(...b.slice(o, o + n));

/** Type and pixel size of an uploaded image, or null when it isn't one we accept. */
export function inspectImage(b: Uint8Array): { type: ImageType; width: number; height: number } | null {
  const ok = (type: ImageType, width: number, height: number) => (width > 0 && height > 0 && width <= MAX_IMAGE_SIDE && height <= MAX_IMAGE_SIDE ? { type, width, height } : null);
  if (b.length >= 24 && b[0] === 0x89 && ascii(b, 1, 3) === "PNG" && ascii(b, 12, 4) === "IHDR") return ok("image/png", u32be(b, 16), u32be(b, 20));
  if (b.length >= 10 && ascii(b, 0, 6).match(/^GIF8[79]a$/)) return ok("image/gif", u16le(b, 6), u16le(b, 8));
  if (b.length >= 30 && ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WEBP") {
    const chunk = ascii(b, 12, 4);
    if (chunk === "VP8X") return ok("image/webp", u24le(b, 24) + 1, u24le(b, 27) + 1);
    if (chunk === "VP8L" && b[20] === 0x2f) {
      const bits = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24);
      return ok("image/webp", (bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1);
    }
    if (chunk === "VP8 " && b[23] === 0x9d && b[24] === 0x01 && b[25] === 0x2a) return ok("image/webp", u16le(b, 26) & 0x3fff, u16le(b, 28) & 0x3fff);
    return null;
  }
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8) {
    // Walk the JPEG markers to the first start-of-frame (SOF0–SOF15 except DHT/JPG/DAC).
    let o = 2;
    while (o + 9 < b.length) {
      if (b[o] !== 0xff) return null;
      const marker = b[o + 1];
      if (marker === 0xff) { o++; continue; }
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { o += 2; continue; }
      const len = u16be(b, o + 2);
      if (len < 2) return null;
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) return ok("image/jpeg", u16be(b, o + 7), u16be(b, o + 5));
      o += 2 + len;
    }
  }
  return null;
}

/** A safe stored filename: letters, digits, dots, dashes and underscores. */
export const cleanFilename = (name: string) => (name.normalize("NFKD").replace(/[^\w.-]+/g, "-").replace(/-+/g, "-").replace(/-+\./g, ".").replace(/^[-.]+|-+$/g, "").slice(0, 120) || "image");
