import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { clientIp, json, readJson } from "@/lib/http";
import { saveClass } from "@/lib/reference/classify";
import { addAlias, importPlaces, removeAlias, savePlace, setPlaceStatus, type PlaceImport, type PlaceInput } from "@/lib/reference/geography";
import { addNodeAlias, deleteMapping, mergeNode, nodeHistory, removeNodeAlias, saveNode, setMapping, setNodeStatus, type NodeInput } from "@/lib/reference/taxonomy";

export const dynamic = "force-dynamic";

// Reference data (Phase 3.0): places and aliases, taxonomy, term mappings, column classifications.
// Every change is validated here and audit-logged in the library.
export async function POST(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const b = ((await readJson(request)) ?? {}) as Record<string, unknown>;
  const core = await getCoreDb();
  const actor = { email: auth.email, ip: clientIp(request) };
  const id = typeof b.id === "string" ? b.id : "";
  const r = await (async () => {
    switch (b.action) {
      case "place.save":
        return savePlace(core, b.place as PlaceInput, actor);
      case "place.status":
        return setPlaceStatus(core, id, b.status as "active" | "inactive", actor);
      case "alias.add":
        return addAlias(core, id, b.alias, actor);
      case "alias.remove":
        return removeAlias(core, id, actor);
      case "places.import":
        return importPlaces(core, b.import as PlaceImport, actor);
      case "node.save":
        return saveNode(core, b.node as NodeInput, actor);
      case "node.status":
        return setNodeStatus(core, id, b.status as "active" | "inactive", actor);
      case "node.merge":
        return mergeNode(core, id, typeof b.into === "string" ? b.into : "", actor);
      case "mapping.set":
        return setMapping(core, b.term, typeof b.nodeId === "string" && b.nodeId ? b.nodeId : null, actor);
      case "mapping.delete":
        return deleteMapping(core, id, actor);
      case "node.alias.add":
        return addNodeAlias(core, id, b.alias, actor);
      case "node.alias.remove":
        return removeNodeAlias(core, id, actor);
      case "node.history":
        return { ok: true as const, history: await nodeHistory(core, id) };
      case "class.save":
        return saveClass(core, typeof b.sourceId === "string" ? b.sourceId : "", b.header, b.privacy, b.licence, b.note, actor);
      default:
        return { ok: false as const, status: 400, error: "Unknown action." };
    }
  })();
  return r.ok ? json(r) : json({ error: r.error }, r.status);
}
