"use client";

// Header actions on a person's profile: Save, Add to list (existing lists this person can add to), and a
// More menu (open the company, copy the profile link, track as a lead or open the pipeline). Every change
// goes through the actions API, which checks the session, workspace and list rights.
import { Ellipsis, ListPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { act } from "@/components/app/act";
import { SaveButton } from "@/components/lists/list-controls";
import { Icon, Menu, useToast } from "@/components/ui";

const BTN = "h-10 border border-line bg-white px-3 font-semibold text-ink shadow-[0_1px_2px_rgb(16_40_28/0.05)] hover:border-mint-line hover:bg-mint";

export function ProfileActions({ workspaceId, refId, saved, options, companyHref, tracked, inAList }: { workspaceId: string; refId: string; saved: boolean; options: { id: string; name: string }[]; companyHref: string | null; tracked: boolean; inAList: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const add = async (l: { id: string; name: string }) => {
    const r = await act({ action: "list.add", workspaceId, listId: l.id, refs: [refId] });
    toast({ title: r.ok ? `Added to "${l.name}"` : r.error, tone: "info" });
    if (r.ok) router.refresh();
  };
  const track = async () => {
    const r = await act({ action: "lead.track", workspaceId, refs: [refId] });
    toast({ title: r.ok ? "Tracking as a lead" : r.error, tone: "info" });
    if (r.ok) router.refresh();
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <SaveButton workspaceId={workspaceId} refId={refId} saved={saved} />
      <Menu
        label="Add to list"
        align="end"
        buttonClassName={BTN}
        trigger={
          <span className="inline-flex items-center gap-2 text-sm">
            <Icon icon={ListPlus} className="h-4 w-4" />
            Add to list
          </span>
        }
        items={options.length ? options.map((l) => ({ label: l.name, onSelect: () => void add(l) })) : [{ label: "No other lists: make one in Saved lists", href: "/app/lists" }]}
      />
      <Menu
        label="More actions"
        align="end"
        buttonClassName={`${BTN} w-10 px-0`}
        trigger={<Icon icon={Ellipsis} className="h-5 w-5" />}
        items={[
          ...(companyHref ? [{ label: "Open company profile", href: companyHref }] : []),
          tracked ? { label: "Open in pipeline", href: "/app/lists/pipeline" } : { label: inAList ? "Track as lead" : "Track as lead (add to a list first)", disabled: !inAList, onSelect: () => void track() },
          {
            label: "Copy profile link",
            onSelect: () => {
              void navigator.clipboard?.writeText(window.location.href).then(
                () => toast({ title: "Link copied" }),
                () => toast({ title: "Couldn't copy the link", tone: "info" }),
              );
            },
          },
        ]}
      />
    </div>
  );
}
