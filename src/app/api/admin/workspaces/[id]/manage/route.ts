import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { clientIp, json, readJson } from "@/lib/http";
import { adminChangeRole, adminRemoveMember, adminRevokeInvitation, adminTransferOwnership, setRestriction, setWorkspaceCap } from "@/lib/workspaces/admin-manage";

export const dynamic = "force-dynamic";

const id = (v: unknown) => (typeof v === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(v) ? v : "");

// Workspace management (core/0032): restriction, member roles and removal, invitation revocation,
// ownership transfer and the monthly spending cap. Platform admins only; every change needs a reason
// and is audit-logged together with a workspace activity event.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const ws = id((await params).id);
  if (!ws) return json({ error: "Workspace not found." }, 404);
  const b = ((await readJson(request)) ?? {}) as Record<string, unknown>;
  const core = await getCoreDb();
  const a = { email: auth.email, ip: clientIp(request) };
  let r;
  switch (b.op) {
    case "restrict":
      r = await setRestriction(core, a, ws, true, b.reason);
      break;
    case "lift_restriction":
      r = await setRestriction(core, a, ws, false, b.reason);
      break;
    case "change_role":
      r = await adminChangeRole(core, a, ws, id(b.userId), b.role, b.reason);
      break;
    case "remove_member":
      r = await adminRemoveMember(core, a, ws, id(b.userId), b.reason);
      break;
    case "revoke_invitation":
      r = await adminRevokeInvitation(core, a, ws, id(b.invitationId), b.reason);
      break;
    case "transfer_ownership":
      r = await adminTransferOwnership(core, a, ws, id(b.fromUserId), id(b.toUserId), b.reason);
      break;
    case "set_cap":
      r = await setWorkspaceCap(core, a, ws, b.monthlyLimit ?? null, b.reason);
      break;
    default:
      return json({ error: "Unknown action." }, 400);
  }
  return r.ok ? json({ ok: true }) : json({ error: r.error }, r.status);
}
