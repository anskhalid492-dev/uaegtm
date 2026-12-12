// Small helpers for JSON API routes.

export const noStore = { "Cache-Control": "no-store" } as const;

export const json = (body: unknown, status = 200) => Response.json(body, { status, headers: noStore });

/** Reads a JSON body with a size cap. Returns undefined for anything invalid. */
export async function readJson(request: Request, maxBytes = 32_768): Promise<unknown> {
  const type = request.headers.get("content-type") ?? "";
  if (!type.includes("application/json")) return undefined;
  const text = await request.text();
  if (text.length > maxBytes) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

export const clientIp = (request: Request) => request.headers.get("cf-connecting-ip");
