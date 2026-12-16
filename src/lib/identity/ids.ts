// Deterministic ids (ADR-0009 §3): the same inputs always give the same id, so a retried step finds
// and reuses what an earlier attempt wrote instead of creating a duplicate. Ids are opaque: a hash,
// never the inputs themselves (a contact point id is derived from its keyed fingerprint, not its value).

export async function sha256Hex(s: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function deterministicId(prefix: "org" | "loc" | "cp" | "cl" | "el" | "mc" | "nb" | "rel" | "mg" | "co" | "ct", ...parts: string[]): Promise<string> {
  return `${prefix}_${(await sha256Hex(parts.join("\u0000"))).slice(0, 24)}`;
}
