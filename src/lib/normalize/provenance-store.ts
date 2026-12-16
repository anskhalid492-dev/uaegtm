// Per-field provenance detail in private R2 (storage plan B, C-51; migration local/0009).
// One gzip-compressed NDJSON object per Normalise chunk; D1 keeps the attribution row and points at
// the object with `detail_part`. Objects are never overwritten by a later run with other content:
// the key includes job and rule version, and a retry of the same chunk writes the same content.

export type ProvenanceField = { c: string | null; h: string; l: string; p: string; v: string };
export type DetailRow = { location_id: string; source_id: string; staged_record_id: number; fields: Record<string, ProvenanceField> };
/** Private R2 (FILES) as these modules use it. */
export type DetailStore = {
  put(key: string, value: string | Uint8Array): Promise<unknown>;
  get?(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer> } | null>;
};

export function detailKey(sourceId: string, jobId: string, ruleVersion: number, part: number): string {
  return `provenance/local/${sourceId}/${jobId}/r${ruleVersion}/${part}.ndjson.gz`;
}

async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([data as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

export async function encodeDetail(rows: DetailRow[]): Promise<Uint8Array> {
  return pipe(new TextEncoder().encode(rows.map((r) => JSON.stringify(r)).join("\n") + "\n"), new CompressionStream("gzip"));
}

export async function decodeDetail(data: ArrayBuffer | Uint8Array): Promise<DetailRow[]> {
  const text = new TextDecoder().decode(await pipe(data instanceof Uint8Array ? data : new Uint8Array(data), new DecompressionStream("gzip")));
  return text
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as DetailRow);
}

/** The detail of one record's provenance rows, read from R2; null if storage can't be read. */
export async function readDetail(store: DetailStore | undefined, key: string, locationId: string, sourceId: string, stagedRecordId: number): Promise<Record<string, ProvenanceField> | null> {
  if (!store?.get) return null;
  try {
    const obj = await store.get(key);
    if (!obj) return null;
    const row = (await decodeDetail(await obj.arrayBuffer())).find((r) => r.location_id === locationId && r.source_id === sourceId && r.staged_record_id === stagedRecordId);
    return row?.fields ?? null;
  } catch {
    return null;
  }
}
