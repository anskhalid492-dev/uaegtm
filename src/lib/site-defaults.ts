// Website-wide defaults used by the root layout's metadata, and shown read-only in Admin → General settings.
// One source, so the settings page always shows exactly what the site sends.
export const SITE_DEFAULTS = {
  name: "UAEGTM",
  origin: "https://uaegtm.com",
  title: "UAEGTM — UAE business intelligence",
  description: "UAE business intelligence: companies, local businesses and decision-makers across the seven emirates.",
  ogImage: "/brand/og-image.png",
  ogImageAlt: "UAEGTM: sales and market intelligence for the UAE",
} as const;
