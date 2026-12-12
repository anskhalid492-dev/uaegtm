// Server-only: the PRIVATE R2 bucket (binding FILES) for the current environment.
// Objects are only ever read through admin-checked routes, never via public URLs.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { BucketLike } from "./imports/uploads";

export type FilesBucket = BucketLike & {
  get(key: string): Promise<{ body: ReadableStream; size: number } | null>;
};

export async function getFilesBucket(): Promise<FilesBucket> {
  const { env } = await getCloudflareContext({ async: true });
  return (env as unknown as { FILES: FilesBucket }).FILES;
}
