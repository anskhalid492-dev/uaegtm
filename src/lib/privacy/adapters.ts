// Connects the suppression service to the credit service's unlocks (ADR-0007 + ADR-0008).
// A record is identified by its reference ("b2b:person:<id>"); Phase 3 adds the record's own
// identifiers (email, phone, LinkedIn) through `identify`, so an identifier-level suppression
// also covers every record that carries it, in every workspace.

import { refKey, type PrivacyPort, type RecordRef } from "@/lib/credits/unlocks";
import { checkSubjects, guardStatement, type PrivacyCtx, type Subject } from "./suppression";

export const recordRef = (r: RecordRef) => `${r.product}:${r.recordType}:${r.recordId}`;

export function unlockPrivacy(ctx: Pick<PrivacyCtx, "core" | "keys">, identify?: (refs: RecordRef[]) => Promise<Map<string, Subject["identifiers"]>>): PrivacyPort {
  async function subjects(refs: RecordRef[]) {
    const ids = identify ? await identify(refs) : new Map();
    return new Map(refs.map((r) => [refKey(r), { contactIds: [recordRef(r)], identifiers: ids.get(refKey(r)) ?? [] } satisfies Subject]));
  }
  return {
    check: async (refs) => checkSubjects(ctx, await subjects(refs)),
    guard: async (items) => {
      const s = await subjects(items.map((i) => i.ref));
      return guardStatement(ctx, items.map((i) => ({ subject: s.get(refKey(i.ref))!, fields: i.fields })));
    },
  };
}
