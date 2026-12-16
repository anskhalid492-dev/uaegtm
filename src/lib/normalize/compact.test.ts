import { describe, expect, it } from "vitest";
import { decodeHours, decodeSocials, encodeHours, encodeSocials } from "./compact";

const day = (weekday: number, opens: string | null, closes: string | null, is24h = false, closed = false) => ({ weekday, opens, closes, is24h, closed });

describe("compact hours and socials", () => {
  it("merges identical consecutive days and round-trips every case", () => {
    const hours = [day(1, "09:00", "22:00"), day(2, "09:00", "22:00"), day(3, "09:00", "22:00"), day(4, "09:00", "22:00"), day(5, "09:00", "22:00"), day(6, "10:00", "14:00"), day(6, "16:00", "02:00"), day(7, null, null, false, true)];
    const enc = encodeHours(hours)!;
    expect(JSON.parse(enc)).toEqual(["1-5 09:00-22:00", "6 10:00-14:00", "6 16:00-02:00", "7 closed"]);
    expect(decodeHours(enc)).toEqual(hours.map((h) => ({ ...h })));
    expect(JSON.parse(encodeHours([1, 2, 3, 4, 5, 6, 7].map((d) => day(d, null, null, true)))!)).toEqual(["1-7 24h"]);
    expect(decodeHours(encodeHours([day(2, null, null)]))).toEqual([day(2, null, null)]); // open, times unknown
    expect(encodeHours([])).toBeNull();
    // A gap breaks a run: Monday and Wednesday stay separate.
    expect(JSON.parse(encodeHours([day(1, "08:00", "09:00"), day(3, "08:00", "09:00")])!)).toEqual(["1 08:00-09:00", "3 08:00-09:00"]);
  });

  it("still reads rows written in the earlier object format", () => {
    expect(decodeHours(JSON.stringify([{ d: 1, o: "06:00", c: "23:00", h24: 0, x: 0 }, { d: 2, o: null, c: null, h24: 1, x: 0 }]))).toEqual([day(1, "06:00", "23:00"), day(2, null, null, true)]);
    expect(decodeSocials(JSON.stringify([{ n: "instagram", u: "https://instagram.com/x", h: "x" }]))).toEqual([{ network: "instagram", url: "https://instagram.com/x", handle: "x" }]);
  });

  it("socials keep their full URL and handle, and are smaller", () => {
    const s = [{ network: "instagram", url: "https://instagram.com/falcon.gym", handle: "falcon.gym" }, { network: "facebook", url: "http://facebook.com/falcon", handle: null }];
    const enc = encodeSocials(s)!;
    expect(decodeSocials(enc)).toEqual(s);
    expect(enc.length).toBeLessThan(JSON.stringify(s.map((x) => ({ n: x.network, u: x.url, h: x.handle }))).length);
  });
});
