import { AccessDenied } from "@/components/admin/access-denied";
import { ItemManager } from "@/components/admin/press/press-admin";
import { PressTabs } from "@/components/admin/press/tabs";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import * as press from "@/lib/press/service";

// Admin → Marketing → Press & Media Kit → Videos (C-144).
export const dynamic = "force-dynamic";

export default async function Page() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const core = await getCoreDb();
  const items = await press.items(core, { kinds: ["video"] });
  return (
    <>
      <PageHeader title="Videos" description="Upload an MP4 or WebM file (up to 50 MB), or link a YouTube or Vimeo video. Linked videos are watched there and never downloaded from here." />
      <PressTabs current="videos" />
      <ItemManager kinds={["video"]} items={items} title="Videos" accept="video/mp4,video/webm" hint="MP4 or WebM up to 50 MB. Upload a thumbnail after adding it." />
    </>
  );
}
