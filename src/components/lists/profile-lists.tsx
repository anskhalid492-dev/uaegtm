// Server part of a profile's list controls: loads the person's list state, renders the client controls.
import Link from "next/link";
import { Panel } from "@/components/ui";
import type { Db } from "@/lib/db/types";
import { listContext } from "@/lib/lists/service";
import type { Actor } from "@/lib/workspaces/model";
import { AddToList, SaveButton } from "./list-controls";

export async function ProfileLists({
  core,
  actor,
  workspaceId,
  refId,
  kind,
}: {
  core: Db;
  actor: Actor;
  workspaceId: string;
  refId: string;
  kind: "people" | "companies" | "businesses";
}) {
  const c = await listContext(core, actor, workspaceId, refId);
  return (
    <Panel
      title="Lists"
      actions={
        <SaveButton workspaceId={workspaceId} refId={refId} saved={c.saved} />
      }
    >
      <div className="space-y-3 text-sm">
        {c.inLists.length > 0 ? (
          <p>
            In{" "}
            {c.inLists.map((l, i) => (
              <span key={l.id}>
                {i > 0 && ", "}
                <Link
                  href={`/app/lists/${l.id}`}
                  className="text-brand-green hover:underline"
                >
                  {l.name}
                </Link>
              </span>
            ))}
          </p>
        ) : (
          <p className="text-muted">Not in any of your lists yet.</p>
        )}
        <AddToList
          workspaceId={workspaceId}
          kind={kind}
          refs={[refId]}
          lists={c.options}
        />
      </div>
    </Panel>
  );
}
