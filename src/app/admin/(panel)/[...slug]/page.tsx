import Link from "next/link";
import { notFound } from "next/navigation";
import { AccessDenied } from "@/components/admin/access-denied";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import { getAdminAccess } from "@/lib/admin/guard";
import { findNavItem } from "@/lib/admin/nav";

export const dynamic = "force-dynamic";

// Planned sections: shows when the section arrives. Never placeholder data.
export default async function PlannedSection({ params }: PageProps<"/admin/[...slug]">) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;

  const { slug } = await params;
  const item = slug.length === 1 ? findNavItem(slug[0]) : undefined;
  if (!item || item.status !== "planned") notFound();

  return (
    <>
      <PageHeader title={item.label} description={item.purpose} />
      <div className="max-w-prose space-y-3 text-sm">
        <p>
          <StatusBadge tone="planned">Not available yet</StatusBadge>
          <span className="ml-2 text-muted">Planned for {item.phase}.</span>
        </p>
        <p className="text-muted">
          This section will appear here once it&apos;s built and tested. Progress is tracked in the development roadmap.
        </p>
        <Link href="/admin" className="text-brand-green underline-offset-2 hover:underline">
          Back to dashboard
        </Link>
      </div>
    </>
  );
}
