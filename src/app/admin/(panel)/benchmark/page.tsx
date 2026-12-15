import { AccessDenied } from "@/components/admin/access-denied";
import { BenchmarkPanel } from "@/components/admin/benchmark-panel";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { benchView } from "@/lib/bench/admin";
import { benchCtx } from "@/lib/bench/env";

export const dynamic = "force-dynamic";

export default async function BenchmarkPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const view = await benchView(await benchCtx());
  return (
    <>
      <PageHeader title="Benchmark" description="Phase 3.2: search and pipeline performance and cost on synthetic data, measured on staging. Temporary: removed with the benchmark databases." />
      <BenchmarkPanel view={view} />
    </>
  );
}
