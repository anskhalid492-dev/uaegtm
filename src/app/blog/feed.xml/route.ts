// RSS feed of the newest published articles (C-141), for readers and tools that follow the Blog.
import { blogContext, SITE } from "@/lib/blog/public";
import { listing } from "@/lib/blog/service";

export const dynamic = "force-dynamic";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function GET() {
  const c = await blogContext();
  if (!c.open || !c.core) return new Response(null, { status: 404 });
  const { cards } = await listing(c.core);
  const items = cards.map((a) => `<item><title>${esc(a.title)}</title><link>${SITE}/blog/${a.slug}</link><guid isPermaLink="true">${SITE}/blog/${a.slug}</guid><pubDate>${new Date(a.date).toUTCString()}</pubDate><description>${esc(a.excerpt)}</description>${a.category ? `<category>${esc(a.category.title)}</category>` : ""}</item>`).join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>UAEGTM Blog</title><link>${SITE}/blog</link><description>Articles on selling into the UAE from UAEGTM.</description><language>en</language>${items}</channel></rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=600" } });
}
