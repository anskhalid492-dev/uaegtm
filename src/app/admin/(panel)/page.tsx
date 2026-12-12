import { getCloudflareContext } from "@opennextjs/cloudflare";
import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import { getAdminAccess } from "@/lib/admin/guard";
import { ADMIN_NAV, adminHref } from "@/lib/admin/nav";
import { shallowHealth, type HealthEnv } from "@/lib/health";

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;

  const { env } = await getCloudflareContext({ async: true });
  const health = await shallowHealth(env as unknown as HealthEnv);

  return (
    <>
      <PageHeader title="Dashboard" description="What's running in this environment and which parts of the admin panel are ready." />

      <section aria-labelledby="env-h" className="mb-10">
        <h2 id="env-h" className="mb-3 text-sm font-medium">This environment</h2>
        <dl className="grid max-w-2xl grid-cols-[10rem_1fr] gap-x-6 gap-y-2 text-sm">
          <dt className="text-muted">Environment</dt>
          <dd className="capitalize">{health.env}</dd>
          <dt className="text-muted">Database</dt>
          <dd>
            {health.ok ? <StatusBadge tone="ok">Responding</StatusBadge> : <StatusBadge tone="error">Not responding</StatusBadge>}{" "}
            <Link href="/admin/system-health" className="ml-2 text-brand-green underline-offset-2 hover:underline">
              Run full checks
            </Link>
          </dd>
          <dt className="text-muted">Build</dt>
          <dd>
            {health.build.target} from <span className="font-mono text-xs">{health.build.branch ?? "local"}</span>
            {health.build.commit && (
              <>
                {" "}at <span className="font-mono text-xs">{health.build.commit}</span>
              </>
            )}
          </dd>
        </dl>
      </section>

      <section aria-labelledby="sections-h">
        <h2 id="sections-h" className="mb-3 text-sm font-medium">Admin sections</h2>
        <div className="grid gap-x-10 gap-y-6 md:grid-cols-2 xl:grid-cols-3">
          {ADMIN_NAV.map((s) => (
            <div key={s.label}>
              <p className="mb-1.5 text-xs text-subtle">{s.label}</p>
              <ul className="space-y-1 text-sm">
                {s.items.map((i) => (
                  <li key={i.slug || "dashboard"} className="flex items-baseline justify-between gap-3">
                    <Link href={adminHref(i.slug)} className={i.status === "available" ? "text-ink hover:text-brand-green" : "text-muted hover:text-ink"}>
                      {i.label}
                    </Link>
                    {i.status === "available" ? (
                      <StatusBadge tone="ok">Ready</StatusBadge>
                    ) : (
                      <span className="text-xs text-subtle">{i.phase}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
