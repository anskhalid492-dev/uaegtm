// Calls to the two AI providers allowed for Habibi (C-70): OpenAI (Chat Completions with Structured
// Outputs) and Google Gemini (generateContent with a JSON response schema). Request formats checked
// against the providers' docs on 2026-12-18:
//   https://developers.openai.com/api/docs/guides/structured-outputs
//   https://ai.google.dev/gemini-api/docs/structured-output
// Every call has a timeout; every failure becomes one of a few plain codes. The API key goes only in
// the request header to the provider; it is never part of an error message or a log line.
import type { AiProvider } from "./settings";

export type AiFailure = "invalid_key" | "bad_model" | "rate_limited" | "timeout" | "unavailable" | "malformed" | "refused";
/** `detail`: the provider's status and short error text, for the admin's diagnostics. Never holds the key or any customer text. */
export type AiResult = { ok: true; json: unknown } | { ok: false; code: AiFailure; detail?: string };

/** The provider's own error message, shortened, with anything key-like removed. */
export function errorDetail(status: number, body: string): string {
  let msg = "";
  try {
    const e = (JSON.parse(body) as { error?: { message?: unknown; status?: unknown } | unknown }).error;
    if (e && typeof e === "object") msg = [(e as { status?: unknown }).status, (e as { message?: unknown }).message].filter((x) => typeof x === "string").join(": ");
  } catch {
    /* not JSON */
  }
  const clean = (msg || body).replace(/AIza[\w-]{10,}|sk-[\w-]{10,}|Bearer\s+\S+/g, "[key]").replace(/\s+/g, " ").trim().slice(0, 240);
  return `HTTP ${status}${clean ? `: ${clean}` : ""}`;
}
export type Fetcher = (input: string, init: RequestInit) => Promise<Response>;

export const AI_TIMEOUT_MS = 15_000;

const OPENAI = "https://api.openai.com/v1";
const GEMINI = "https://generativelanguage.googleapis.com/v1beta";

async function timed(fetcher: Fetcher, url: string, init: RequestInit, ms: number): Promise<Response | "timeout" | "network"> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    return await fetcher(url, { ...init, signal: ctl.signal });
  } catch (e) {
    return (e as Error)?.name === "AbortError" ? "timeout" : "network";
  } finally {
    clearTimeout(t);
  }
}

function failureOf(status: number, body: string): AiFailure {
  if (status === 401 || status === 403 || /API_KEY_INVALID|invalid_api_key|API key not valid/i.test(body)) return "invalid_key";
  if (status === 404 || /model_not_found|is not found for API version|does not exist/i.test(body)) return "bad_model";
  if (status === 429) return "rate_limited";
  if (status === 400 && /api key/i.test(body)) return "invalid_key";
  return "unavailable";
}

/** One structured-JSON request. `schema` is the JSON schema the answer must follow. */
export async function callJson(
  provider: AiProvider,
  o: { apiKey: string; model: string; system: string; user: string; schema: Record<string, unknown>; fetcher?: Fetcher; timeoutMs?: number; noRetry?: boolean; retryDelayMs?: number },
): Promise<AiResult> {
  const fetcher = o.fetcher ?? ((u, i) => fetch(u, i));
  const ms = o.timeoutMs ?? AI_TIMEOUT_MS;
  let res: Response | "timeout" | "network";
  if (provider === "openai") {
    res = await timed(
      fetcher,
      `${OPENAI}/chat/completions`,
      {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${o.apiKey}` },
        body: JSON.stringify({
          model: o.model,
          messages: [
            { role: "system", content: o.system },
            { role: "user", content: o.user },
          ],
          response_format: { type: "json_schema", json_schema: { name: "habibi_filters", schema: o.schema, strict: true } },
        }),
      },
      ms,
    );
  } else {
    res = await timed(
      fetcher,
      `${GEMINI}/models/${encodeURIComponent(o.model)}:generateContent`,
      {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": o.apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: o.system }] },
          contents: [{ role: "user", parts: [{ text: o.user }] }],
          // mimeType is an enum here (TextResponseFormat.MimeType: APPLICATION_JSON | TEXT_PLAIN), not an
          // IANA string: "application/json" is refused with HTTP 400 INVALID_ARGUMENT (production, 2026-12-30).
          generationConfig: { responseFormat: { text: { mimeType: "APPLICATION_JSON", schema: o.schema } } },
        }),
      },
      ms,
    );
  }
  if (res === "timeout") return { ok: false, code: "timeout", detail: `No answer within ${Math.round(ms / 1000)} seconds` };
  if (res === "network") return { ok: false, code: "unavailable", detail: "The provider couldn't be reached (network error)" };
  const text = await res.text().catch(() => "");
  // A busy or briefly failing provider (500, 502, 503) gets one more try after a short pause.
  if ([500, 502, 503].includes(res.status) && !o.noRetry) {
    await new Promise((r) => setTimeout(r, o.retryDelayMs ?? 800));
    return callJson(provider, { ...o, noRetry: true });
  }
  if (!res.ok) return { ok: false, code: failureOf(res.status, text), detail: errorDetail(res.status, text) };
  try {
    const body = JSON.parse(text) as Record<string, unknown>;
    let content: unknown;
    if (provider === "openai") {
      const msg = (body.choices as { message?: { content?: unknown; refusal?: unknown } }[] | undefined)?.[0]?.message;
      if (msg?.refusal) return { ok: false, code: "refused" };
      content = msg?.content;
    } else {
      const cand = (body.candidates as { content?: { parts?: { text?: unknown }[] }; finishReason?: string }[] | undefined)?.[0];
      if (cand?.finishReason === "SAFETY") return { ok: false, code: "refused" };
      content = cand?.content?.parts?.[0]?.text;
    }
    if (typeof content !== "string") return { ok: false, code: "malformed", detail: "The provider's answer had no text" };
    return { ok: true, json: JSON.parse(content) };
  } catch {
    return { ok: false, code: "malformed" };
  }
}

/**
 * Connection test: lists the models the key can use (no tokens are spent) and checks that the chosen
 * model is among them.
 */
export async function testConnection(provider: AiProvider, o: { apiKey: string; model: string; fetcher?: Fetcher; timeoutMs?: number }): Promise<{ ok: boolean; message: string; models: string[] }> {
  const fetcher = o.fetcher ?? ((u, i) => fetch(u, i));
  const res =
    provider === "openai"
      ? await timed(fetcher, `${OPENAI}/models`, { method: "GET", headers: { authorization: `Bearer ${o.apiKey}` } }, o.timeoutMs ?? AI_TIMEOUT_MS)
      : await timed(fetcher, `${GEMINI}/models?pageSize=1000`, { method: "GET", headers: { "x-goog-api-key": o.apiKey } }, o.timeoutMs ?? AI_TIMEOUT_MS);
  if (res === "timeout") return { ok: false, message: "The provider didn't answer in time.", models: [] };
  if (res === "network") return { ok: false, message: "Couldn't reach the provider.", models: [] };
  const text = await res.text().catch(() => "");
  if (!res.ok) {
    const code = failureOf(res.status, text);
    return { ok: false, message: code === "invalid_key" ? "The provider refused the API key." : code === "rate_limited" ? "The provider is rate-limiting this key. Try again later." : `The provider answered with an error (HTTP ${res.status}).`, models: [] };
  }
  let models: string[] = [];
  try {
    const b = JSON.parse(text) as { data?: { id?: unknown }[]; models?: { name?: unknown; supportedGenerationMethods?: unknown }[] };
    models =
      provider === "openai"
        ? (b.data ?? []).map((m) => m.id).filter((x): x is string => typeof x === "string")
        : (b.models ?? [])
            .filter((m) => !Array.isArray(m.supportedGenerationMethods) || (m.supportedGenerationMethods as unknown[]).includes("generateContent"))
            .map((m) => (typeof m.name === "string" ? m.name.replace(/^models\//, "") : null))
            .filter((x): x is string => !!x);
  } catch {
    return { ok: false, message: "The provider's answer couldn't be read.", models: [] };
  }
  models.sort();
  if (!o.model) return { ok: true, message: "The key works. Choose a model.", models };
  if (!models.includes(o.model)) return { ok: false, message: `The key works, but the model "${o.model}" isn't available to it.`, models };
  return { ok: true, message: `Connected. Model "${o.model}" is available.`, models };
}
