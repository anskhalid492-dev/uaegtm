import { describe, expect, it } from "vitest";
import type { GeoIndex } from "@/lib/reference/geography";
import { normalizeName } from "@/lib/reference/normalize";
import type { CategoryIndex } from "@/lib/reference/taxonomy";
import { parseCombined, parseDay, parsePerDay } from "./hours";
import { lineType, normalizeLocal } from "./local";
import { RULES, RULESET_VERSION } from "./rules";
import { social, whatsapp } from "./social";

const NNBSP = " ";

describe("opening hours", () => {
  it("reads Google-style times with narrow no-break spaces", () => {
    expect(parseDay(1, `6${NNBSP}AM–11${NNBSP}PM`)).toEqual([{ weekday: 1, opens: "06:00", closes: "23:00", is24h: false, closed: false }]);
    expect(parseDay(1, `6:30${NNBSP}AM–10:30${NNBSP}PM`)?.[0]).toMatchObject({ opens: "06:30", closes: "22:30" });
  });
  it("shared AM/PM, several ranges, past midnight, midnight close, 24h clock", () => {
    expect(parseDay(2, "6–11 AM, 4–10 PM")?.map((h) => [h.opens, h.closes])).toEqual([["06:00", "11:00"], ["16:00", "22:00"]]);
    expect(parseDay(2, "10–1 PM")?.[0]).toMatchObject({ opens: "10:00", closes: "13:00" });
    expect(parseDay(2, "6 PM–2 AM")?.[0]).toMatchObject({ opens: "18:00", closes: "02:00" });
    expect(parseDay(2, "6 AM–12 AM")?.[0]).toMatchObject({ opens: "06:00", closes: "24:00" });
    expect(parseDay(2, "06:00-23:00")?.[0]).toMatchObject({ opens: "06:00", closes: "23:00" });
  });
  it("Open 24 hours and Closed", () => {
    expect(parseDay(3, "Open 24 hours")).toEqual([{ weekday: 3, opens: null, closes: null, is24h: true, closed: false }]);
    expect(parseDay(5, "Closed")?.[0].closed).toBe(true);
  });
  it("never guesses: unreadable days are reported, other days kept", () => {
    expect(parseDay(1, "by appointment")).toBeNull();
    expect(parseDay(1, "6 AM–11")).toBeNull();
    const r = parsePerDay({ monday: "6 AM–11 PM", tuesday: "ask reception", wednesday: "" });
    expect(r.hours).toHaveLength(1);
    expect(r.unreadable).toEqual([2]);
  });
  it("combined text with day names and ranges", () => {
    const r = parseCombined("Monday: 6 AM–11 PM; Tuesday: Closed | Wed-Fri: 9 AM–5 PM, Saturday: Open 24 hours");
    expect(r.unreadable).toEqual([]);
    expect(r.hours.map((h) => h.weekday)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(parseCombined("Open 24 hours").hours).toHaveLength(7);
    expect(parseCombined("Fri-Mon: 8 AM–8 PM").hours.map((h) => h.weekday)).toEqual([5, 6, 7, 1]);
  });
});

describe("social profiles", () => {
  it("classifies by host, strips tracking, canonicalises", () => {
    expect(social("instagram.com/GymOne/?igshid=abc&utm_source=x")).toEqual({ ok: true, value: { network: "instagram", url: "https://www.instagram.com/gymone", handle: "gymone" } });
    expect(social("https://twitter.com/GymOne")).toMatchObject({ ok: true, value: { network: "x", url: "https://x.com/gymone" } });
    expect(social("https://www.tiktok.com/@gym.one?lang=en")).toMatchObject({ ok: true, value: { url: "https://www.tiktok.com/@gym.one" } });
    expect(social("https://m.facebook.com/profile.php?id=1234&ref=x")).toMatchObject({ ok: true, value: { url: "https://www.facebook.com/profile.php?id=1234" } });
    expect(social("https://www.youtube.com/@GymOne/videos")).toMatchObject({ ok: true, value: { url: "https://www.youtube.com/@gymone" } });
    expect(social("https://ae.linkedin.com/company/gym-one/about")).toMatchObject({ ok: true, value: { url: "https://www.linkedin.com/company/gym-one" } });
  });
  it("posts, reels and shares are not profiles", () => {
    expect(social("https://www.instagram.com/p/Cx123/")).toEqual({ ok: false, problem: "not_a_profile" });
    expect(social("https://x.com/gymone/status/123")).toEqual({ ok: false, problem: "not_a_profile" });
    expect(social("https://www.facebook.com/sharer/sharer.php?u=x")).toEqual({ ok: false, problem: "not_a_profile" });
    expect(social("https://example.com/gym")).toEqual({ ok: false, problem: "unknown_network" });
  });
});

describe("WhatsApp and phones", () => {
  it("takes the number from WhatsApp links", () => {
    expect(whatsapp("https://wa.me/971501234567?text=hi")).toEqual({ ok: true, value: "+971501234567" });
    expect(whatsapp("https://api.whatsapp.com/send?phone=971501234567")).toEqual({ ok: true, value: "+971501234567" });
    expect(whatsapp("whatsapp://send?phone=+971501234567")).toEqual({ ok: true, value: "+971501234567" });
    expect(whatsapp("050 123 4567")).toEqual({ ok: true, value: "+971501234567" });
  });
  it("links without a number are reported, not invented", () => {
    expect(whatsapp("https://chat.whatsapp.com/AbCdEf")).toEqual({ ok: false, problem: "group_link" });
    expect(whatsapp("https://wa.me/message/ABC123")).toEqual({ ok: false, problem: "no_number" });
    expect(whatsapp("9.71501E+11")).toEqual({ ok: false, problem: "invalid_url" });
  });
  it("UAE line types from the prefix", () => {
    expect(lineType("+971501234567")).toBe("mobile");
    expect(lineType("+97143001234")).toBe("landline");
    expect(lineType("+971800123")).toBe("toll_free");
    expect(lineType("+971600522222")).toBe("shared_cost");
    expect(lineType("+12125551234")).toBe("unknown");
  });
});

describe("Local Business record normalisation (synthetic)", () => {
  const geo: GeoIndex = new Map([
    [normalizeName("Al Karama"), [{ placeId: "p-karama", emirateCode: "AE-DU", kind: "area", name: "Al Karama" }]],
    [normalizeName("Al Barsha"), [{ placeId: "p-barsha-du", emirateCode: "AE-DU", kind: "area", name: "Al Barsha" }]],
  ]);
  const cats: CategoryIndex = new Map([
    ["gym", { action: "map", nodeId: "cat-gyms" }],
    ["yoga studio", { action: "map", nodeId: "cat-yoga" }],
    ["fitness center", { action: "map", nodeId: "cat-gyms" }],
    ["shopping", { action: "ignore", nodeId: null }],
  ]);
  const ctx = { geo, categories: cats, synthetic: true, attributeColumns: { "Ladies Only": "ladies_only", "Has Pool": "has_pool" } };

  const record = {
    "business.name": "GYM ONE FITNESS LLC",
    "business.category": "Yoga studio",
    "business.categories": ["Gym", "Fitness center", "Shopping", "Martial arts school"],
    "business.emirate": "AE-DU",
    "business.area": "Al Karama",
    "business.website": { url: "https://gymone.example/home", domain: "gymone.example" },
    "business.domain": "other.example",
    "business.email": "INFO@GymOne.example",
    "business.emails_all": ["info@gymone.example", "sales@gymone.example", "not-an-email"],
    "business.phone": "+97143001234",
    "business.phone_international": "+971 4 300 1234",
    "business.whatsapp": "https://wa.me/971501234567",
    "business.instagram_url": "https://instagram.com/GymOne?igshid=1",
    "business.facebook_url": "https://facebook.com/sharer/sharer.php?u=x",
    "business.status": "CLOSED_TEMPORARILY",
    "business.latitude": 25.24,
    "business.longitude": 55.3,
    "business.place_id": "ChIJsynthetic",
    "business.cid": "1.23457E+19",
    "business.country": "United Arab Emirates",
  };
  const extra = { Monday: `6${NNBSP}AM–11${NNBSP}PM`, Tuesday: "Open 24 hours", Wednesday: "call us", "Ladies Only": "Yes", "Has Pool": "TRUE" };

  it("produces a complete draft and reports problems without values", () => {
    const d = normalizeLocal(record, extra, ctx);
    expect(d.ruleVersion).toBe(RULESET_VERSION);
    expect(d.name).toBe("GYM ONE FITNESS LLC"); // display kept as written
    expect(d.nameNormalized).toBe("gym 1 fitness"); // matching key only: "One" and "1" match
    expect(d).toMatchObject({ emirateCode: "AE-DU", placeId: "p-karama", placeStatus: "matched", website: "https://gymone.example/home", domain: "gymone.example", businessStatus: "temporarily_closed", lat: 25.24 });
    expect(d.categories).toEqual([
      { nodeId: "cat-yoga", isPrimary: true, sourceTerm: "Yoga studio" },
      { nodeId: "cat-gyms", isPrimary: false, sourceTerm: "Gym" },
    ]);
    expect(d.unmappedTerms).toEqual(["Martial arts school"]);
    expect(d.contacts.map((c) => [c.kind, c.value])).toEqual([
      ["email", "info@gymone.example"],
      ["email", "sales@gymone.example"],
      ["phone", "+97143001234"],
      ["whatsapp", "+971501234567"],
    ]);
    expect(d.contacts[0].fields).toEqual(["business.email", "business.emails_all"]);
    expect(d.contacts.find((c) => c.kind === "phone")).toMatchObject({ lineType: "landline", country: "AE", fields: ["business.phone", "business.phone_international"] });
    expect(d.socials).toEqual([{ network: "instagram", url: "https://www.instagram.com/gymone", handle: "gymone" }]);
    expect(d.hours.map((h) => [h.weekday, h.opens, h.is24h])).toEqual([[1, "06:00", false], [2, null, true]]);
    expect(d.externalIds).toEqual([{ system: "google_place_id", value: "ChIJsynthetic" }]);
    expect(d.attributes).toEqual([{ key: "ladies_only", value: "true", type: "boolean" }]);
    expect(d.problems.map((p) => `${p.field}:${p.code}`).sort()).toEqual(
      ["business.name:upper_case_name", "business.category:unmapped_category", "business.domain:domain_conflict", "business.emails_all:invalid_email", "business.facebook_url:social_not_a_profile", "hours:unreadable_days", "business.cid:scientific_notation"].sort(),
    );
    // No problem ever carries the source value.
    expect(JSON.stringify(d.problems)).not.toMatch(/gymone|1234|sharer/i);
    expect(d.origins.find((o) => o.field === "place_id")).toEqual({ field: "place_id", from: "business.area", rule: "place" });
  });

  it("unknown places, outside coordinates, social website and missing data stay empty", () => {
    const d = normalizeLocal(
      { "business.name": "Studio", "business.emirate": "Dubai", "business.area": "Nowhere Town", "business.website": "https://www.instagram.com/studio", "business.latitude": 40, "business.longitude": 55, "business.status": "something", "business.country": "Oman" },
      null,
      ctx,
    );
    expect(d).toMatchObject({ emirateCode: "AE-DU", placeId: null, placeStatus: "unknown", website: null, domain: null, lat: null, lng: null, businessStatus: "unknown", hours: [], categories: [] });
    expect(d.socials).toEqual([{ network: "instagram", url: "https://www.instagram.com/studio", handle: "studio" }]);
    expect(d.problems.map((p) => p.code).sort()).toEqual(["country_not_uae", "outside_uae", "place_unknown"]);
  });

  it("every rule is documented once", () => {
    expect(new Set(RULES.map((r) => r.id)).size).toBe(RULES.length);
    expect(RULES.every((r) => r.description.length > 20 && r.version >= 1)).toBe(true);
  });
});
