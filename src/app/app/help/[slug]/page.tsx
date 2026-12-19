import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ARTICLES, articleBySlug } from "@/lib/help/articles";
import { requireWorkspacePage } from "@/lib/workspaces/server";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const a = articleBySlug((await params).slug);
  return { title: `${a?.title ?? "Documentation"} · UAEGTM` };
}

export default async function HelpArticle({ params }: { params: Promise<{ slug: string }> }) {
  await requireWorkspacePage();
  const a = articleBySlug((await params).slug);
  if (!a) notFound();
  const i = ARTICLES.indexOf(a);
  const next = ARTICLES[i + 1];
  return (
    <article className="mx-auto max-w-2xl">
      <nav aria-label="Breadcrumb" className="mb-3 text-sm">
        <Link href="/app/help" className="font-medium text-brand-green hover:underline">
          Documentation
        </Link>
        <span className="text-muted"> / {a.group}</span>
      </nav>
      <h1 className="text-2xl font-semibold tracking-tight">{a.title}</h1>
      <p className="mt-2 text-muted">{a.summary}</p>
      <div className="mt-6 space-y-4 text-[15px] leading-7">
        {a.body.map((b, k) =>
          b.h ? (
            <h2 key={k} className="pt-2 text-lg font-semibold">
              {b.h}
            </h2>
          ) : b.list ? (
            <ul key={k} className="list-disc space-y-1.5 ps-5">
              {b.list.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          ) : (
            <p key={k}>{b.p}</p>
          ),
        )}
      </div>
      {next && (
        <p className="mt-10 border-t border-line pt-4 text-sm">
          Next:{" "}
          <Link className="font-medium text-brand-green hover:underline" href={`/app/help/${next.slug}`}>
            {next.title}
          </Link>
        </p>
      )}
    </article>
  );
}
