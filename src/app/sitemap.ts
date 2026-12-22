import type { MetadataRoute } from "next";

// Public pages only. Add each new marketing page here when it ships (C-97).
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: "https://uaegtm.com/", changeFrequency: "weekly", priority: 1 }];
}
