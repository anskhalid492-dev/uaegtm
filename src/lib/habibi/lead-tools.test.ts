import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { trackLeads } from "@/lib/leads/service";
import { addItems, createList } from "@/lib/lists/service";
import { acceptInvitation, inviteToWorkspace } from "@/lib/workspaces/invitations";
import type { Actor } from "@/lib/workspaces/model";
import { createWorkspace } from "@/lib/workspaces/service";
import type { Interpretation } from "./interpret";
import { parseFollowUp, proposeLeadUpdate, showLeads } from "./lead-tools";
import type { ToolCtx } from "./tools";

let core: ReturnType<typeof createTestDb>;
let owner: Actor, member: Actor, ws: string;
const TODAY = "2026-12-19"; // a Saturday
const ct = (n: number) => `b2b:ct_${n.toString(16).padStart(24, "0")}`;
function user(email: string, name: string): Actor {
  const now = new Date().toISOString();
  const id = `u-${email.replace(/[^a-z0-9]/gi, "")}`;
  core.raw.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 1, ?, ?)`).run(id, name, email, now, now);
  return { userId: id, email, emailVerified: true };
}
const ctx = (a: Actor): ToolCtx => ({ core, b2b: core, local: core, guard: async () => new Set(), actor: a, role: "owner", workspaceId: ws, vocab: { emirates: [], industries: [], categories: [] }, today: TODAY });
const interp = (lead: Partial<Interpretation["lead"]>, target = ""): Interpretation => ({ action: "search", product: "people", reply: "", params: "", ignored: [], task: "lead_update", target, newName: "", fields: [], compareParams: "", lead: { status: null, followUp: "", view: null, ...lead } });

beforeEach(async () => {
  core = createTestDb("core");
  owner = user("anus@example.com", "Anus Khalid");
  member = user("ali@example.com", "Ali Hassan");
  const alia = user("ali2@example.com", "Alia Noor");
  const w = await createWorkspace(core, owner, { name: "Acme", website: null, industry: null, companySize: null, primaryUse: "sales" });
  if (!w.ok) throw new Error();
  ws = w.workspace.id;
  const inv = await inviteToWorkspace(core, owner, ws, "ali@example.com", "member");
  if (!inv.ok) throw new Error();
  await acceptInvitation(core, member, { id: inv.invitation.id });
  const inv2 = await inviteToWorkspace(core, owner, ws, "ali2@example.com", "member");
  if (!inv2.ok) throw new Error();
  await acceptInvitation(core, alia, { id: inv2.invitation.id });
  const l = await createList(core, owner, ws, { name: "Team", kind: "people", visibility: "workspace" });
  if (!l.ok) throw new Error();
  await addItems(core, owner, ws, l.list.id, [ct(1), ct(2)], async (r) => new Set(r));
  await trackLeads(core, owner, ws, [ct(1)]);
});

describe("Habibi lead tools", () => {
  it("reads follow-up dates relative to today, never in the past", () => {
    expect(parseFollowUp("next Monday", TODAY)).toEqual({ day: "2026-12-21" });
    expect(parseFollowUp("monday", TODAY)).toEqual({ day: "2026-12-21" });
    expect(parseFollowUp("saturday", TODAY)).toEqual({ day: "2026-12-26" });
    expect(parseFollowUp("tomorrow", TODAY)).toEqual({ day: "2026-12-20" });
    expect(parseFollowUp("in 2 weeks", TODAY)).toEqual({ day: "2027-01-02" });
    expect(parseFollowUp("2026-12-28", TODAY)).toEqual({ day: "2026-12-28" });
    expect(parseFollowUp("2026-12-01", TODAY)).toBeNull();
    expect(parseFollowUp("2026-02-30", TODAY)).toBeNull();
    expect(parseFollowUp("clear", TODAY)).toEqual({ clear: true });
    expect(parseFollowUp("whenever", TODAY)).toBeNull();
  });

  it("proposes, with counts, and changes nothing until confirmed", async () => {
    const a = await proposeLeadUpdate(ctx(owner), interp({ status: "contacted" }), [ct(1), ct(2), ct(3)], TODAY);
    expect(a.reply).toContain("For 2 leads: mark as Contacted.");
    expect(a.reply).toContain("1 isn't tracked yet");
    expect(a.reply).toContain("1 isn't in any list you can see");
    expect(a.cards[0]).toMatchObject({ kind: "confirm", request: { action: "lead.apply", refs: [ct(1), ct(2), ct(3)], status: "contacted" } });
    const s = core.raw.prepare("SELECT status FROM leads").all() as { status: string }[];
    expect(s.map((x) => x.status)).toEqual(["new"]);
  });

  it("assigns by teammate name; asks when several match; refuses strangers", async () => {
    const one = await proposeLeadUpdate(ctx(owner), interp({}, "Ali Hassan"), [ct(1)], TODAY);
    expect(one.cards[0]).toMatchObject({ kind: "confirm", request: { ownerId: member.userId } });
    const many = await proposeLeadUpdate(ctx(owner), interp({}, "Ali"), [ct(1)], TODAY);
    expect(many.cards[0]).toMatchObject({ kind: "options", items: [{ label: "Ali Hassan" }, { label: "Alia Noor" }] });
    const none = await proposeLeadUpdate(ctx(owner), interp({}, "Zed"), [ct(1)], TODAY);
    expect(none.reply).toContain("couldn't find a teammate");
    const me = await proposeLeadUpdate(ctx(owner), interp({ followUp: "next Monday" }, "me"), [ct(1)], TODAY);
    expect(me.cards[0]).toMatchObject({ request: { ownerId: owner.userId, followUpOn: "2026-12-21" } });
    expect(me.reply).toContain("For 1 lead: assign to you, follow up on Mon, 21 Dec 2026.");
    expect((await proposeLeadUpdate(ctx(owner), interp({ status: "won" }), [], TODAY)).reply).toContain("Select the records first");
  });

  it("shows leads as a pipeline link with a real count", async () => {
    const a = await showLeads(ctx(owner), { ...interp({ view: "overdue" }, "me"), task: "lead_show" }, TODAY);
    expect(a.reply).toBe("You have no overdue follow-ups assigned to you.");
    expect(a.cards[0]).toEqual({ kind: "link", label: "Open the pipeline with these filters", href: "/app/lists/pipeline?owner=me&followUp=overdue" });
    const b = await showLeads(ctx(owner), { ...interp({ status: "new" }), task: "lead_show" }, TODAY);
    expect(b.reply).toBe("You have 1 lead in New.");
  });
});
