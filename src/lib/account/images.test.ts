import { describe, expect, it } from "vitest";
import { imageKey, sniffImage } from "./images";

describe("image uploads", () => {
  it("accepts PNG, JPEG and WebP by their bytes only", () => {
    expect(sniffImage(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))?.ext).toBe("png");
    expect(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))?.ext).toBe("jpg");
    expect(sniffImage(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 "))?.ext).toBe("webp");
    expect(sniffImage(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>'))).toBeNull();
    expect(sniffImage(new TextEncoder().encode("GIF89a"))).toBeNull();
  });
  it("keys images under their kind and owner", () => {
    expect(imageKey("avatar", "u1", "png")).toMatch(/^avatars\/u1\/[0-9a-f-]{36}\.png$/);
    expect(imageKey("logo", "ws_1", "webp")).toMatch(/^logos\/ws_1\/[0-9a-f-]{36}\.webp$/);
  });
});
