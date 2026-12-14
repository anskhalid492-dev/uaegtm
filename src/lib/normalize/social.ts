// Social profile and WhatsApp links (rules "social", "whatsapp"). The network comes from the link
// itself, not from the column it was in. Links that aren't a profile are reported, not stored.

import { phone } from "@/lib/imports/normalize";

export const NETWORKS = ["facebook", "instagram", "linkedin", "x", "youtube", "tiktok", "pinterest", "snapchat", "telegram"] as const;
export type Network = (typeof NETWORKS)[number];
export type Social = { network: Network; url: string; handle: string | null };
export type SocialProblem = "not_a_profile" | "unknown_network" | "invalid_url";

const HOSTS: Array<[RegExp, Network]> = [
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, "facebook"],
  [/(^|\.)(instagram\.com|instagr\.am)$/, "instagram"],
  [/(^|\.)linkedin\.com$/, "linkedin"],
  [/(^|\.)(twitter\.com|x\.com)$/, "x"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"],
  [/(^|\.)tiktok\.com$/, "tiktok"],
  [/(^|\.)pinterest\.[a-z.]+$/, "pinterest"],
  [/(^|\.)snapchat\.com$/, "snapchat"],
  [/(^|\.)(t\.me|telegram\.me)$/, "telegram"],
];

// First path segments that are pages of the network itself, not someone's profile.
const NOT_PROFILE: Partial<Record<Network, RegExp>> = {
  instagram: /^(p|reel|reels|tv|explore|stories|accounts|direct)$/,
  x: /^(i|intent|share|search|hashtag|home|status)$/,
  facebook: /^(sharer|sharer\.php|share|events|watch|photo|photo\.php|permalink\.php|story\.php|search|hashtag|login|dialog|plugins|reel)$/,
  tiktok: /^(tag|music|discover|search|video)$/,
  youtube: /^(watch|shorts|results|playlist|embed|feed)$/,
};

function parse(raw: string): URL | null {
  let s = raw.trim().replace(/^'/, "");
  if (!s || /\s/.test(s)) return null;
  if (!/^[a-z]+:\/\//i.test(s)) s = `https://${s}`;
  try {
    return new URL(s);
  } catch {
    return null;
  }
}

export function networkOf(host: string): Network | null {
  const h = host.toLowerCase();
  return HOSTS.find(([re]) => re.test(h))?.[1] ?? null;
}

export function social(raw: string): { ok: true; value: Social } | { ok: false; problem: SocialProblem } {
  const u = parse(raw);
  if (!u) return { ok: false, problem: "invalid_url" };
  const network = networkOf(u.hostname);
  if (!network) return { ok: false, problem: "unknown_network" };
  const segs = u.pathname.split("/").filter(Boolean).map((p) => decodeURIComponent(p));
  if (!segs.length) return { ok: false, problem: "not_a_profile" };
  const first = segs[0].toLowerCase();
  if (NOT_PROFILE[network]?.test(first)) return { ok: false, problem: "not_a_profile" };
  if (network === "x" && segs[1]?.toLowerCase() === "status") return { ok: false, problem: "not_a_profile" };
  if (network === "tiktok" && segs[1]?.toLowerCase() === "video") return { ok: false, problem: "not_a_profile" };

  switch (network) {
    case "instagram":
      return ok(network, `https://www.instagram.com/${first}`, first);
    case "x":
      return ok(network, `https://x.com/${first}`, first);
    case "tiktok": {
      const h = first.replace(/^@/, "");
      return ok(network, `https://www.tiktok.com/@${h}`, h);
    }
    case "telegram":
      return ok(network, `https://t.me/${first}`, first);
    case "snapchat": {
      const h = first === "add" && segs[1] ? segs[1].toLowerCase() : first;
      return ok(network, `https://www.snapchat.com/add/${h}`, h);
    }
    case "linkedin": {
      if (!["in", "company", "school", "showcase"].includes(first) || !segs[1]) return { ok: false, problem: "not_a_profile" };
      return ok(network, `https://www.linkedin.com/${first}/${segs[1].toLowerCase()}`, segs[1].toLowerCase());
    }
    case "youtube": {
      if (u.hostname.endsWith("youtu.be")) return { ok: false, problem: "not_a_profile" };
      if (first.startsWith("@")) return ok(network, `https://www.youtube.com/${first}`, first.slice(1));
      if (["channel", "c", "user"].includes(first) && segs[1]) return ok(network, `https://www.youtube.com/${first}/${segs[1]}`, segs[1]);
      return ok(network, `https://www.youtube.com/${segs[0]}`, segs[0]);
    }
    case "facebook": {
      if (first === "profile.php") {
        const id = u.searchParams.get("id");
        return id && /^\d+$/.test(id) ? ok(network, `https://www.facebook.com/profile.php?id=${id}`, id) : { ok: false, problem: "not_a_profile" };
      }
      if (first === "pages" && segs.length >= 2) return ok(network, `https://www.facebook.com/${segs.slice(0, 3).join("/")}`, segs[segs.length - 1]);
      if (first === "groups" && segs[1]) return ok(network, `https://www.facebook.com/groups/${segs[1]}`, segs[1]);
      return ok(network, `https://www.facebook.com/${segs[0]}`, segs[0].toLowerCase());
    }
    case "pinterest":
      return ok(network, `https://www.pinterest.com/${first}`, first);
  }
}

const ok = (network: Network, url: string, handle: string | null) => ({ ok: true as const, value: { network, url, handle } });

export type WhatsAppProblem = "group_link" | "no_number" | "invalid_phone" | "invalid_url" | "scientific_notation";

/** The phone number behind a WhatsApp link (E.164), or why there isn't one. A bare number is accepted too. */
export function whatsapp(raw: string): { ok: true; value: string } | { ok: false; problem: WhatsAppProblem } {
  const s = raw.trim().replace(/^'/, "");
  if (/^[+\d][\d\s().-]{5,}$/.test(s)) return phoneOf(s);
  const u = s.startsWith("whatsapp://") ? (() => { try { return new URL(s); } catch { return null; } })() : parse(s);
  if (!u) return { ok: false, problem: "invalid_url" };
  const host = u.hostname.toLowerCase();
  if (host === "chat.whatsapp.com") return { ok: false, problem: "group_link" };
  if (host === "wa.me" || host === "www.wa.me") {
    const seg = u.pathname.split("/").filter(Boolean);
    if (seg[0] === "message" || !seg.length) return { ok: false, problem: "no_number" };
    return phoneOf(`+${seg[0].replace(/^\+/, "")}`);
  }
  if (u.protocol === "whatsapp:" || /(^|\.)whatsapp\.com$/.test(host)) {
    const p = u.searchParams.get("phone");
    return p ? phoneOf(`+${p.replace(/^\+/, "").trim()}`) : { ok: false, problem: "no_number" };
  }
  return { ok: false, problem: "invalid_url" };
}

function phoneOf(v: string): { ok: true; value: string } | { ok: false; problem: WhatsAppProblem } {
  const p = phone(v);
  return p.ok ? { ok: true, value: p.value } : { ok: false, problem: p.problem === "scientific_notation" ? "scientific_notation" : "invalid_phone" };
}
