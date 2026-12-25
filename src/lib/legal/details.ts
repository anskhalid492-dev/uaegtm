/**
 * Company details the legal pages may show (C-138). Every field is null until the founder confirms it; a null
 * field is simply left out of the page, never replaced with an invented value or a visible placeholder.
 * Open items: docs/legal/launch-checklist.md.
 */
export const LEGAL_DETAILS = {
  /** Full legal name of the operating company (checklist #1). */
  entity: null as string | null,
  /** Where the company is licensed (checklist #2, L1). */
  jurisdiction: null as string | null,
  /** Registered postal address (checklist #3). */
  address: null as string | null,
  /** Governing law and venue (checklist #4). */
  governingLaw: null as string | null,
};

/** The date the current text was published (shown as "Last updated"). */
export const LEGAL_UPDATED = "2026-12-25";

/**
 * False until the checklist's blockers are closed: the pages carry noindex and stay out of the sitemap, so draft
 * terms aren't indexed as final.
 */
export const LEGAL_REVIEWED = false;

/** "UAEGTM" or "UAEGTM (operated by X)" once the entity is confirmed. */
export const operator = () => (LEGAL_DETAILS.entity ? `UAEGTM, operated by ${LEGAL_DETAILS.entity}` : "UAEGTM");
