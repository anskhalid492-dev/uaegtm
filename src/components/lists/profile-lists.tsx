// A profile's lists panel: which of your lists hold this record, and adding it to another.
// Saving (the per-person "Saved" list) sits in the record header.
import Link from "next/link";
import { Panel } from "@/components/ui";
import { AddToList, type ListOption } from "./list-controls";

export function ProfileLists({ workspaceId, refId, kind, inLists, options }: { workspaceId: string; refId: string; kind: "people" | "companies" | "businesses"; inLists: ListOption[]; options: ListOption[] }) {
  return (
    <Panel title="Lists">
      <div className="space-y-3 text-sm">
        {inLists.length > 0 ? (
          <p>
            In{" "}
            {inLists.map((l, i) => (
              <span key={l.id}>
                {i > 0 && ", "}
                <Link href={`/app/lists/${l.id}`} className="text-brand-green hover:underline">
                  {l.name}
                </Link>
              </span>
            ))}
          </p>
        ) : (
          <p className="text-muted">Not in any of your lists yet.</p>
        )}
        <AddToList workspaceId={workspaceId} kind={kind} refs={[refId]} lists={options} />
      </div>
    </Panel>
  );
}
