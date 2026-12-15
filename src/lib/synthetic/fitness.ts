// Synthetic Local Business dataset with the structure of the UAE Fitness Centers export (C-49).
// Entirely fictional: no value is copied from any real file. Only the 83 column headers and the
// kinds of quirks seen in aggregate profiling are reproduced. Used by the CLI
// (scripts/synthetic/fitness-structure.mjs) and by the Phase 3.2 benchmark inside the Worker.
//
// Contact values:
// - Emails and websites use reserved domains only (RFC 2606: example.com/.net/.org and *.example).
// - Phones: officially fictional international ranges (US 555-01xx; UK Ofcom drama 07700 900xxx and
//   020 7946 0xxx), plus UAE-format values from one fixed pattern (+971 5x 555 0xxx, 0x 555 01xx,
//   600 555 01x, 800 555 01) because the UAE publishes no fictional range and the UAE rules need
//   testing. They are never dialled or messaged: the platform has no calling or SMS feature, and
//   synthetic sources can never be published to customers.
// - Social handles all start with "uaegtm.synthetic." / "uaegtm_synthetic_".
// `idPrefix` keeps place ids unique when several files are generated for one dataset.
/* eslint-disable @typescript-eslint/no-explicit-any -- a direct port of the untyped generator script; output is plain strings */

export type FitnessManifest = { seed: number; rows: number; chains: { brand: string; branches: number; sharedCentralNumber: boolean }[]; duplicatePairs: number; sharedUnrelatedPhones: number; arabicNames: number; damagedInternationalPhones: number; emirates: Record<string, number>; note: string };

/**
 * `distinct: true` (for runs larger than the 240-row fixture): the filler businesses get their own
 * invented names (instead of 160 name combinations repeated thousands of times), each fictional phone
 * number is kept only on its first row, and every email is unique on a reserved domain. Chains and
 * the designed duplicate/branch cases stay. No new phone values or patterns are introduced.
 */
export function generateFitness({ rows: ROWS, seed, idPrefix = "", distinct = false }: { rows: number; seed: number; idPrefix?: string; distinct?: boolean }): { csv: string; manifest: FitnessManifest } {
  // Deterministic PRNG (mulberry32): the same seed always gives the same file.
  let s = seed >>> 0;
  const rnd = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = <T,>(a: T[]): T => a[Math.floor(rnd() * a.length)];
  const chance = (p: number) => rnd() < p;
  const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));

  const HEADERS = ["Name", "Full Address", "Street Address", "Neighborhood", "City", "Zip", "Municipality", "State", "Country", "Phone", "Phone Type", "Is Mobile", "Phone Country", "International Phone", "Phone URI", "Website", "Clean Website URL", "Domain", "Email 1", "Email 2", "All Emails", "Phone (Website 1)", "Phone (Website 2)", "About Page", "Contact Page", "Team Page", "Facebook", "Instagram", "LinkedIn", "Twitter", "YouTube", "TikTok", "Pinterest", "WhatsApp", "Telegram", "Skype", "Snapchat", "Meta Description", "Meta Keywords", "Facebook Pixel ID", "GTM Container ID", "Has Email", "Category", "Second Category", "All Categories", "Google Category IDs", "Claimed", "Average Rating", "Reviews Count", "Review URL", "Business Status", "Open Now", "Hours", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday", "Latitude", "Longitude", "Coordinates", "Timezone", "Place ID", "GMB URL", "CID", "KGMID", "Google Feature ID", "Google Knowledge URL", "Logo URL", "Main Photo URL", "Photos Page URL", "Owner Name", "Owner ID", "Favicon URL", "Result Type", "Language", "Locale", "Has Website", "Has Phone", "Has Hours", "Has Reviews"];

  // Public place names (not personal data) with rough centres; spelling variants as seen in real exports.
  const AREAS: [string, string, string, number, number, string[]][] = [
    ["Dubai", "AE-DU", "Al Barsha", 25.11, 55.2, ["Al Barsha", "Al-Barsha", "Barsha", "البرشاء"]],
    ["Dubai", "AE-DU", "Al Karama", 25.245, 55.305, ["Al Karama", "Karama", "Al Karamah"]],
    ["Dubai", "AE-DU", "Dubai Marina", 25.08, 55.14, ["Dubai Marina", "Marina"]],
    ["Dubai", "AE-DU", "Jumeirah Lake Towers", 25.07, 55.145, ["Jumeirah Lake Towers", "Jumeirah Lakes Towers", "JLT"]],
    ["Dubai", "AE-DU", "Business Bay", 25.185, 55.27, ["Business Bay"]],
    ["Dubai", "AE-DU", "Al Quoz", 25.14, 55.23, ["Al Quoz", "Al Quoz Industrial Area 3", "القوز"]],
    ["Dubai", "AE-DU", "Deira", 25.27, 55.32, ["Deira", "ديرة"]],
    ["Dubai", "AE-DU", "Mirdif", 25.22, 55.42, ["Mirdif", "Mirdiff", "Mizhar"]],
    ["Abu Dhabi", "AE-AZ", "Al Reem Island", 24.5, 54.4, ["Al Reem Island", "Reem Island"]],
    ["Abu Dhabi", "AE-AZ", "Khalifa City", 24.42, 54.58, ["Khalifa City", "Khalifa City A", "مدينة خليفة"]],
    ["Abu Dhabi", "AE-AZ", "Al Khalidiyah", 24.47, 54.35, ["Al Khalidiyah", "Al Khalidiya"]],
    ["Abu Dhabi", "AE-AZ", "Mussafah", 24.35, 54.5, ["Mussafah", "Musaffah", "ICAD"]],
    ["Sharjah", "AE-SH", "Al Nahda", 25.3, 55.37, ["Al Nahda", "Al Nahda Sharjah"]],
    ["Sharjah", "AE-SH", "Al Majaz", 25.325, 55.385, ["Al Majaz", "Al Majaz 2", "المجاز"]],
    ["Sharjah", "AE-SH", "Muwaileh", 25.29, 55.45, ["Muwaileh", "Muwailih Commercial"]],
    ["Ajman", "AE-AJ", "Al Nuaimiya", 25.39, 55.45, ["Al Nuaimiya", "Al Nuaimia", "النعيمية"]],
    ["Ajman", "AE-AJ", "Al Rashidiya", 25.4, 55.44, ["Al Rashidiya"]],
    ["Ras Al Khaimah", "AE-RK", "Al Nakheel", 25.79, 55.95, ["Al Nakheel", "Nakheel"]],
    ["Ras Al Khaimah", "AE-RK", "Al Hamra", 25.69, 55.78, ["Al Hamra Village", "Al Hamra"]],
    ["Fujairah", "AE-FU", "Fujairah City", 25.12, 56.33, ["Fujairah City", "Fujairah"]],
    ["Fujairah", "AE-FU", "Dibba", 25.6, 56.26, ["Dibba", "Dibba Al Fujairah"]],
    ["Umm Al Quwain", "AE-UQ", "Al Salamah", 25.5, 55.58, ["Al Salamah", "Al Salama"]],
  ];
  const STATE_VARIANTS: Record<string, string[]> = { Dubai: ["Dubai", "Dubai", "Dubai", "دبي", "DXB"], "Abu Dhabi": ["Abu Dhabi", "Abu Dhabi", "أبوظبي"], Sharjah: ["Sharjah", "الشارقة"], Ajman: ["Ajman"], "Ras Al Khaimah": ["Ras Al Khaimah", "Ras al-Khaimah", "RAK"], Fujairah: ["Fujairah", "Al Fujairah"], "Umm Al Quwain": ["Umm Al Quwain", "Umm al-Quwain"] };
  const CATS = ["Gym", "Gym", "Gym", "Fitness center", "Fitness center", "Yoga studio", "Boxing gym", "Martial arts school", "Personal trainer", "Pilates studio", "CrossFit gym", "Swimming pool", "Dance school", "Sports club", "Weight loss service", "Medical Center", "Education center", "Business center", "Children's camp"];
  const WORDS_EN = ["Falcon", "Oasis", "Dune", "Pearl", "Palm", "Saffron", "Horizon", "Mirage", "Cedar", "Lotus", "Summit", "Harbour", "Crescent", "Atlas", "Sandstone", "Coral"];
  const KIND_EN = ["Fitness", "Fit", "Strength Club", "Gym", "Yoga Studio", "Boxing Club", "Athletics", "Performance Lab", "Wellness Club", "Training Hub"];
  const NAMES_AR = ["نادي الواحة للياقة", "صالة الصقر الرياضية", "مركز النخلة للتدريب", "نادي اللؤلؤة الرياضي", "استوديو الهلال لليوغا", "مركز الأفق للياقة البدنية"];
  const SUFFIX = ["", "", "", "", " LLC", " L.L.C", " FZ-LLC", " Est."];
  const OWNER_PEOPLE = ["Layla Haddad", "Omar Al Fahim", "Sara Nasser", "Yusuf Rahman"]; // fictional
  const NNBSP = " ";

  const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 24) || "studio";
  const sci = (digits: string) => `${digits[0]}.${digits.slice(1, 6)}E+${digits.length - 1}`;
  let uaeSeq = 100;
  const fict = {
    uaeMobile: () => `+971 ${pick(["50", "52", "54", "55", "56", "58"])} 555 0${uaeSeq++ % 900 + 100}`.slice(0, 19),
    uaeLand: (code: string) => `+971 ${code} 555 01${String(uaeSeq++ % 100).padStart(2, "0")}`,
    uae600: () => `+971 600 555 01${int(0, 9)}`,
    uae800: () => `+971 800 555 01`,
    us: () => `+1 ${pick(["212", "415", "646"])} 555 01${String(int(0, 99)).padStart(2, "0")}`,
    ukMobile: () => `+44 7700 900${String(int(0, 999)).padStart(3, "0")}`,
    ukLand: () => `+44 20 7946 0${String(int(0, 999)).padStart(3, "0")}`,
  };
  const LAND_CODE: Record<string, string> = { "AE-DU": "4", "AE-AZ": "2", "AE-SH": "6", "AE-AJ": "6", "AE-UQ": "6", "AE-RK": "7", "AE-FU": "9" };
  const digits = (p: string) => p.replace(/\D/g, "");

  function time(h: number, m = 0) {
    const ap = h < 12 || h === 24 ? "AM" : "PM";
    const hh = h % 12 === 0 ? 12 : h % 12;
    return `${hh}${m ? `:${String(m).padStart(2, "0")}` : ""}${NNBSP}${ap}`;
  }
  function hoursFor(open24: boolean) {
    const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    const base = open24 ? "Open 24 hours" : `${time(int(5, 8), pick([0, 0, 30]))}–${time(int(21, 23))}`;
    const out: Record<string, string> = {};
    for (const d of DAYS) out[d] = base;
    if (!open24) {
      if (chance(0.4)) out.Friday = `${time(6)}–${time(12)}, 2–11${NNBSP}PM`; // shared AM/PM, two ranges
      if (chance(0.15)) out.Sunday = "Closed";
      if (chance(0.1)) out.Saturday = `${time(18)}–${time(2)}`; // past midnight
      if (chance(0.03)) out.Wednesday = "By appointment"; // unreadable on purpose
    }
    return out;
  }

  const rows: Record<string, string>[] = [];
  const manifest: FitnessManifest = { seed, rows: 0, chains: [], duplicatePairs: 0, sharedUnrelatedPhones: 0, arabicNames: 0, damagedInternationalPhones: 0, emirates: {}, note: "Entirely fictional. See header of src/lib/synthetic/fitness.ts." };
  let placeSeq = 1;

  function makeRow(o: any) {
    const [state, code, , lat0, lng0, variants] = o.area;
    const lat = +(lat0 + (rnd() - 0.5) * 0.02).toFixed(6);
    const lng = +(lng0 + (rnd() - 0.5) * 0.02).toFixed(6);
    const hood = o.hood ?? pick(variants);
    const phone = o.phone ?? (chance(0.82) ? fict.uaeMobile() : chance(0.6) ? fict.uaeLand(LAND_CODE[code]) : chance(0.5) ? fict.uae600() : fict.uae800());
    const isMobile = /^\+971 5/.test(phone);
    const domain = o.domain !== undefined ? o.domain : chance(0.62) ? `${slug(o.brand ?? o.name)}.example` : null;
    const email1 = o.email1 !== undefined ? o.email1 : domain && chance(0.45) ? `info@${domain}` : chance(0.08) ? `${slug(o.name)}@example.com` : null;
    const email2 = email1 && chance(0.4) ? `bookings@${domain ?? "example.net"}` : null;
    const ig = o.instagram !== undefined ? o.instagram : chance(0.29) ? `https://www.instagram.com/uaegtm.synthetic.${slug(o.brand ?? o.name)}/${chance(0.3) ? "?igshid=SYNTHETIC" : ""}` : "";
    const open24 = chance(0.2);
    const h = hoursFor(open24);
    const [cat1, cat2] = o.cats ?? [pick(CATS), chance(0.38) ? pick(CATS) : ""];
    const all = [cat1, cat2, ...(chance(0.5) ? [pick(CATS)] : [])].filter(Boolean);
    const intl = digits(phone);
    const damaged = chance(0.85);
    if (damaged) manifest.damagedInternationalPhones++;
    const wa = o.whatsapp !== undefined ? o.whatsapp : chance(0.21) ? pick([`https://wa.me/${digits(isMobile ? phone : fict.uaeMobile())}`, `https://api.whatsapp.com/send?phone=${digits(fict.uaeMobile())}`, "https://wa.me/message/SYNTHETIC01", "https://chat.whatsapp.com/SYNTHETICGROUP"]) : "";
    const placeId = o.placeId ?? `SYN_ChIJ${idPrefix}${String(placeSeq++).padStart(6, "0")}${slug(o.name).slice(0, 6)}`;
    const cidDigits = `1${String(int(100000000, 999999999))}${String(int(100000000, 999999999))}`;
    const reviews = chance(0.95) ? int(1, 4000) : 0;
    manifest.emirates[code] = (manifest.emirates[code] ?? 0) + 1;
    const r: Record<string, string> = {
      Name: o.name,
      "Full Address": `${o.unit ?? `Unit ${int(1, 40)}`}, ${hood}, ${state}, United Arab Emirates`,
      "Street Address": `${o.unit ?? `Unit ${int(1, 40)}`}, Example Street ${int(1, 99)}`,
      Neighborhood: hood,
      City: "",
      Zip: "",
      Municipality: chance(0.4) ? "United Arab Emirates" : `Opposite Example ${pick(["Mall", "Tower", "Hotel", "Park"])} - ${state}`,
      State: pick(STATE_VARIANTS[state]),
      Country: chance(0.95) ? "AE" : "United Arab Emirates",
      Phone: chance(0.03) ? `'${phone}` : phone,
      "Phone Type": isMobile ? "mobile" : "landline",
      "Is Mobile": isMobile ? "TRUE" : "FALSE",
      "Phone Country": "AE",
      "International Phone": damaged ? sci(intl) : intl,
      "Phone URI": `tel:${phone.replace(/\s/g, "")}`,
      Website: domain ? `https://www.${domain}/${chance(0.3) ? "?utm_source=synthetic" : ""}` : "",
      "Clean Website URL": domain ? `https://www.${domain}` : "",
      Domain: domain ?? "",
      "Email 1": email1 ?? "",
      "Email 2": email2 ?? "",
      "All Emails": [email1, email2].filter(Boolean).join(", "),
      "Phone (Website 1)": domain && chance(0.5) ? (chance(0.4) ? sci(digits(fict.uaeMobile())) : fict.us()) : "",
      "Phone (Website 2)": domain && chance(0.3) ? fict.ukLand() : "",
      "About Page": domain && chance(0.5) ? `https://www.${domain}/about` : "",
      "Contact Page": domain && chance(0.6) ? `https://www.${domain}/contact` : "",
      "Team Page": domain && chance(0.2) ? `https://www.${domain}/team` : "",
      Facebook: o.facebook ?? (chance(0.21) ? pick([`https://www.facebook.com/uaegtm.synthetic.${slug(o.brand ?? o.name)}`, "https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fexample.com"]) : ""),
      Instagram: ig,
      LinkedIn: chance(0.12) ? `https://ae.linkedin.com/company/uaegtm-synthetic-${slug(o.brand ?? o.name)}` : "",
      Twitter: chance(0.12) ? `https://twitter.com/uaegtm_synthetic_${slug(o.name).slice(0, 8)}` : "",
      YouTube: chance(0.09) ? `https://www.youtube.com/@uaegtm.synthetic.${slug(o.name).slice(0, 10)}` : "",
      TikTok: chance(0.15) ? `https://www.tiktok.com/@uaegtm.synthetic.${slug(o.name).slice(0, 10)}` : "",
      Pinterest: chance(0.03) ? `https://www.pinterest.com/uaegtm_synthetic_${slug(o.name).slice(0, 8)}` : "",
      WhatsApp: wa,
      Telegram: "",
      Skype: "",
      Snapchat: chance(0.03) ? `https://www.snapchat.com/add/uaegtm_synthetic_${slug(o.name).slice(0, 8)}` : "",
      "Meta Description": domain && chance(0.6) ? `Fictional training studio in ${hood} (synthetic test record).` : "",
      "Meta Keywords": chance(0.06) ? "gym, fitness, synthetic" : "",
      "Facebook Pixel ID": "",
      "GTM Container ID": domain && chance(0.4) ? `GTM-SYN${int(1000, 9999)}` : "",
      "Has Email": email1 ? "Yes" : chance(0.5) ? "No" : "",
      Category: cat1,
      "Second Category": cat2,
      "All Categories": all.join(" | "),
      "Google Category IDs": all.map((c) => `gcid:${c.toLowerCase().replace(/[^a-z]+/g, "_")}`).join(", "),
      Claimed: chance(0.9) ? "TRUE" : "FALSE",
      "Average Rating": reviews ? (3.5 + rnd() * 1.5).toFixed(1) : "",
      "Reviews Count": reviews ? String(reviews) : "",
      "Review URL": reviews ? `https://example.com/reviews/${placeId}` : "",
      "Business Status": o.status ?? pick(["OPERATIONAL", "OPERATIONAL", "OPERATIONAL", "OPERATIONAL", "OPERATIONAL", "OPERATIONAL", "CLOSED_TEMPORARILY", "CLOSED_PERMANENTLY"]),
      "Open Now": pick(["Open now", "Closed now", "Open 24 hours"]),
      Hours: Object.entries(h).map(([d, v]) => `${d}: ${v}`).join(" | "),
      ...h,
      Latitude: String(lat),
      Longitude: String(lng),
      Coordinates: `${lat},${lng}`,
      Timezone: "Asia/Dubai",
      "Place ID": placeId,
      "GMB URL": `https://example.com/maps/place/${placeId}`,
      CID: sci(cidDigits), // damaged by "Excel", as in the real export
      KGMID: `/g/11syn${int(10000, 99999)}`,
      "Google Feature ID": `0x3e5f:0xsyn${int(1000, 9999)}`,
      "Google Knowledge URL": "",
      "Logo URL": chance(0.7) ? `https://example.com/logo/${placeId}.png` : "",
      "Main Photo URL": `https://example.com/photo/${placeId}.jpg`,
      "Photos Page URL": `https://example.com/photos/${placeId}`,
      "Owner Name": chance(0.9) ? `${o.brand ?? o.name} (Owner)` : pick(OWNER_PEOPLE),
      "Owner ID": sci(`1${String(int(10000000, 99999999))}${String(int(10000000, 99999999))}`),
      "Favicon URL": domain ? `https://www.${domain}/favicon.ico` : "",
      "Result Type": "place",
      Language: "en",
      Locale: "en-AE",
      "Has Website": domain ? "Yes" : "No",
      "Has Phone": "Yes",
      "Has Hours": "Yes",
      "Has Reviews": reviews ? "Yes" : "No",
    };
    rows.push(r);
    return { r, lat, lng };
  }

  // 1. Chains: several branches sharing a domain, socials and sometimes one central number.
  for (let c = 0; c < 6; c++) {
    const brand = `${WORDS_EN[c]} ${pick(KIND_EN)}`;
    const domain = `${slug(brand)}.example`;
    const central = c % 2 === 0 ? (c === 0 ? fict.uae600() : fict.uae800()) : null;
    const n = int(3, 6);
    const branches: string[] = [];
    for (let b = 0; b < n; b++) {
      const area = c < 3 ? AREAS[int(0, 7)] : pick(AREAS);
      const name = `${chance(0.2) ? brand.toUpperCase() : brand} - ${area[2]}${pick(SUFFIX)}`;
      makeRow({ name, brand, area, domain, phone: central ?? undefined, instagram: `https://www.instagram.com/uaegtm.synthetic.${slug(brand)}/`, cats: [pick(["Gym", "Fitness center"]), ""] });
      branches.push(name);
    }
    manifest.chains.push({ brand, branches: n, sharedCentralNumber: !!central });
  }
  // 2. Independents, including Arabic and bilingual names.
  while (rows.length < ROWS - 16) {
    const ar = chance(0.1);
    const base = ar ? pick(NAMES_AR) : `${pick(WORDS_EN)} ${pick(KIND_EN)}`;
    const name = ar && chance(0.5) ? `${pick(WORDS_EN)} ${pick(KIND_EN)} | ${base}` : `${chance(0.08) ? base.toUpperCase() : base}${pick(SUFFIX)}`;
    if (ar) manifest.arabicNames++;
    makeRow({ name, area: pick(AREAS) });
  }
  // 3. Duplicate listings: the same business twice, name written differently, a few metres apart.
  for (let d = 0; d < 6 && rows.length < ROWS - 4; d++) {
    const src = rows[int(0, rows.length - 1)];
    const area = AREAS.find((a) => a[5].includes(src.Neighborhood)) ?? AREAS[0];
    const copy: Record<string, string> = { ...src, Name: src.Name.toUpperCase().replace(/ - /, " "), "Place ID": `SYN_ChIJ${idPrefix}dup${d}${slug(src.Name).slice(0, 6)}`, KGMID: `/g/11syn${idPrefix}dup${d}`, "Google Feature ID": `0x3e5f:0xsyn${idPrefix}dup${d}`, Latitude: String(+src.Latitude + 0.0002), Longitude: String(+src.Longitude + 0.0002) };
    copy.Coordinates = `${copy.Latitude},${copy.Longitude}`;
    rows.push(copy);
    manifest.duplicatePairs++;
    manifest.emirates[area[1]]++;
  }
  // 4. Unrelated businesses sharing one number (e.g. a shared reception in a business centre).
  for (let u = 0; u < 2; u++) {
    const phone = fict.uaeLand("4");
    const area = AREAS[4];
    makeRow({ name: `${pick(WORDS_EN)} Boxing Club`, area, phone, domain: null, cats: ["Boxing gym", ""] });
    makeRow({ name: `${pick(WORDS_EN)} Children's Camp`, area, phone, domain: null, cats: ["Children's camp", "Education center"] });
    manifest.sharedUnrelatedPhones++;
  }
  // 5. Fill to the requested size.
  const SYL = ["ba", "da", "ka", "la", "ma", "na", "ra", "sa", "ta", "za", "fa", "ha", "ja", "qa", "wa", "ya", "bi", "di", "ki", "li", "mi", "ni", "ri", "si", "ti", "bo", "do", "ko", "lo", "mo", "no", "ro", "so", "to", "bur", "dar", "kan", "lam", "mar", "nur", "ras", "sal", "tal", "zan"];
  const coined = () => {
    const w = Array.from({ length: 2 + int(0, 1) }, () => pick(SYL)).join("");
    return w[0].toUpperCase() + w.slice(1);
  };
  while (rows.length < ROWS) makeRow({ name: distinct ? `${coined()} ${pick(KIND_EN)}` : `${pick(WORDS_EN)} ${pick(KIND_EN)}`, area: pick(AREAS) });
  if (distinct) {
    const phoneCols = HEADERS.filter((h) => /phone|whatsapp/i.test(h) && !/type|country|uri|has /i.test(h));
    const seen = new Set<string>();
    rows.forEach((r, n) => {
      for (const h of phoneCols) {
        const v = (r[h] ?? "").replace(/\D/g, "");
        if (!v) continue;
        if (seen.has(v)) r[h] = "";
        else seen.add(v);
      }
      for (const h of ["Email 1", "Email 2"]) if (r[h]) r[h] = `biz${idPrefix}${n}-${h.slice(-1)}@example.com`;
      if (r["All Emails"]) r["All Emails"] = [r["Email 1"], r["Email 2"]].filter(Boolean).join(", ");
    });
  }
  manifest.rows = rows.length;

  const esc = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const csv = "\uFEFF" + [HEADERS.join(","), ...rows.map((r) => HEADERS.map((h) => esc(String(r[h] ?? ""))).join(","))].join("\r\n") + "\r\n";
  return { csv, manifest };
}
