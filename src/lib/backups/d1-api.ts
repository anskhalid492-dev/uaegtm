// Cloudflare's D1 REST API: export a database to SQL and import SQL into one.
// Used only by backups and restore drills, with the CF_API_TOKEN Worker secret
// (Account → D1 → Edit). The token is never logged or returned to a browser.
// Docs (checked 2026-12-13): https://developers.cloudflare.com/api/resources/d1/subresources/database/methods/export/
//                            https://developers.cloudflare.com/api/resources/d1/subresources/database/methods/import/

export type ExportPoll = { status: "active" | "complete" | "error"; bookmark?: string; signedUrl?: string; error?: string };
export type ImportPoll = { status: "active" | "complete" | "error"; bookmark?: string; error?: string; numQueries?: number };

export interface D1Api {
  exportStep(databaseId: string, bookmark?: string): Promise<ExportPoll>;
  importInit(databaseId: string, md5: string): Promise<{ uploadUrl: string; filename: string }>;
  importIngest(databaseId: string, md5: string, filename: string): Promise<ImportPoll>;
  importPoll(databaseId: string, bookmark: string): Promise<ImportPoll>;
}

type Envelope<T> = { success: boolean; errors?: Array<{ message?: string }>; result?: T };

export function cloudflareD1Api(accountId: string, token: string, fetchFn: typeof fetch = (input, init) => fetch(input, init)): D1Api {
  const base = `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database`;
  async function call<T>(databaseId: string, action: "export" | "import", body: unknown): Promise<T> {
    const res = await fetchFn(`${base}/${databaseId}/${action}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => null)) as Envelope<T> | null;
    if (!res.ok || !data?.success || !data.result) {
      const msg = data?.errors?.map((e) => e.message).filter(Boolean).join("; ") || `HTTP ${res.status}`;
      throw new Error(`D1 ${action} API: ${msg}`);
    }
    return data.result;
  }
  type Poll = { status?: string; at_bookmark?: string; error?: string; result?: { signed_url?: string; num_queries?: number } };
  const status = (s?: string) => (s === "complete" || s === "error" ? s : "active");
  return {
    async exportStep(databaseId, bookmark) {
      const r = await call<Poll>(databaseId, "export", { output_format: "polling", ...(bookmark ? { current_bookmark: bookmark } : {}) });
      return { status: status(r.status), bookmark: r.at_bookmark, signedUrl: r.result?.signed_url, error: r.error };
    },
    async importInit(databaseId, md5) {
      const r = await call<{ upload_url?: string; filename?: string }>(databaseId, "import", { action: "init", etag: md5 });
      if (!r.upload_url || !r.filename) throw new Error("D1 import API: no upload URL returned.");
      return { uploadUrl: r.upload_url, filename: r.filename };
    },
    async importIngest(databaseId, md5, filename) {
      const r = await call<Poll>(databaseId, "import", { action: "ingest", etag: md5, filename });
      return { status: status(r.status), bookmark: r.at_bookmark, error: r.error, numQueries: r.result?.num_queries };
    },
    async importPoll(databaseId, bookmark) {
      const r = await call<Poll>(databaseId, "import", { action: "poll", current_bookmark: bookmark });
      return { status: status(r.status), bookmark: r.at_bookmark, error: r.error, numQueries: r.result?.num_queries };
    },
  };
}
