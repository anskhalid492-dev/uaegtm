import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { json } from "@/lib/http";
import { uploadPart } from "@/lib/imports/uploads";
import { getFilesBucket } from "@/lib/storage";

export const dynamic = "force-dynamic";

declare const FixedLengthStream: (new (length: number) => TransformStream<Uint8Array, Uint8Array>) | undefined;

// Store one part of a file. The body is streamed straight into private R2 storage.
export async function PUT(request: Request, ctx: RouteContext<"/api/admin/imports/[id]/files/[fileId]/parts/[part]">) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const { id, fileId, part } = await ctx.params;
  const partNumber = Number(part);
  if (!Number.isInteger(partNumber)) return json({ error: "Invalid part number." }, 400);
  const length = Number(request.headers.get("content-length"));
  if (!Number.isInteger(length) || length <= 0 || !request.body) return json({ error: "Missing part data." }, 400);

  // R2 needs streams of known length; FixedLengthStream (Workers runtime) also rejects bodies of the wrong size.
  let body: ReadableStream | ArrayBuffer;
  if (typeof FixedLengthStream === "function") {
    const fixed = new FixedLengthStream(length);
    void request.body.pipeTo(fixed.writable).catch(() => undefined);
    body = fixed.readable;
  } else {
    body = await request.arrayBuffer();
  }

  const res = await uploadPart(await getCoreDb(), await getFilesBucket(), id, fileId, partNumber, body, length);
  return res.ok ? json({ ok: true }) : json({ error: res.error }, res.status);
}
