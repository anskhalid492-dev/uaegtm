// Help Center authors (founder, 2026-12-25): UAEGTM's own guides show as "UAEGTM" with the logo; any other
// author name an admin types shows with its initials. Author pages live at /help/authors/<slug>.
export const isTeam = (name: string) => /^uaegtm( team)?$/i.test(name.trim());
export const authorName = (name: string) => (isTeam(name) ? "UAEGTM" : name.trim());
export const authorSlug = (name: string) =>
  isTeam(name) ? "uaegtm" : name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "author";
