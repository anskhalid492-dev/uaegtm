"use client";

import { buttonClass } from "@/components/ui";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Product } from "@/lib/data-sources/model";
import { api } from "@/lib/imports/browser/client";
import type { CatalogField } from "@/lib/imports/catalog";
import type { JobMapping } from "@/lib/imports/mapping";
import { isFinal, type ImportStatus } from "@/lib/imports/state";
import type { MappingTemplate } from "@/lib/imports/workflow";
import type { ImportReport, Profile } from "@/lib/imports/runs";
import { AnalysisPanel } from "./analysis-panel";
import { MappingPanel } from "./mapping-panel";
import { FailedPanel, ProfilePanel, ReportPanel, RunningPanel, type Progress } from "./run-panels";
import { type WorkspaceFile } from "./shared";
import { Stepper } from "./stepper";
import { UploadPanel } from "./upload-panel";

export function ImportWorkspace(props: {
  jobId: string;
  status: ImportStatus;
  statusReason: string | null;
  updatedAt: string;
  source: { id: string; name: string; product: Product };
  files: WorkspaceFile[];
  mapping: JobMapping | null;
  templates: MappingTemplate[];
  catalog: CatalogField[];
  profile: Profile | null;
  report: ImportReport | null;
  progress: Progress;
}) {
  const { jobId, status } = props;
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  async function cancelImport() {
    try {
      await api(`/api/admin/imports/${jobId}/cancel`, { method: "POST" });
      router.refresh();
    } catch (e) {
      setCancelError(e instanceof Error ? e.message : "Couldn't cancel.");
    }
  }

  return (
    <div>
      <Stepper status={status} />

      {status === "draft" && <UploadPanel jobId={jobId} files={props.files} />}
      {(status === "uploaded" || status === "analyzing") && <AnalysisPanel jobId={jobId} status={status} files={props.files} />}
      {status === "mapping" && (
        <MappingPanel
          jobId={jobId}
          sourceId={props.source.id}
          product={props.source.product}
          catalog={props.catalog}
          files={props.files}
          saved={props.mapping}
          templates={props.templates}
          updatedAt={props.updatedAt}
          statusReason={props.statusReason}
        />
      )}
      {status === "validating" && (
        <RunningPanel
          title="Profiling and validating"
          body="Every row of the stored file is being cleaned and checked on the server: identities, duplicates, phones, emails, websites and emirates. Nothing is imported in this step."
          progress={props.progress}
        />
      )}
      {status === "ready" && props.profile && <ProfilePanel jobId={jobId} product={props.source.product} catalog={props.catalog} profile={props.profile} />}
      {status === "processing" && (
        <RunningPanel title="Importing" body="Records are written in chunks as staged, unpublished records. A failed chunk is retried automatically; an interrupted import resumes where it stopped." progress={props.progress} />
      )}
      {status === "completed" && props.report && <ReportPanel jobId={jobId} report={props.report} />}
      {status === "failed" && <FailedPanel jobId={jobId} reason={props.statusReason} />}
      {status === "cancelled" && <p className="text-sm text-muted">This import was cancelled{props.statusReason ? `: ${props.statusReason}` : ""}.</p>}

      {!isFinal(status) && (
        <div className="mt-12 flex flex-wrap items-center gap-3 border-t border-line pt-4 text-sm">
          {confirming ? (
            <>
              <span>
                {status === "processing" || status === "failed"
                  ? "Stop this import? Records already imported stay staged; the uploaded files are kept."
                  : "Cancel this import and delete its uploaded files?"}
              </span>
              <button type="button" className={`${buttonClass({ variant: "secondary", size: "sm" })} border-danger text-danger hover:border-danger`} onClick={cancelImport}>
                Yes, cancel import
              </button>
              <button type="button" className={buttonClass({ variant: "quiet", size: "sm" })} onClick={() => setConfirming(false)}>
                Keep it
              </button>
            </>
          ) : (
            <button type="button" className={buttonClass({ variant: "quiet", size: "sm" })} onClick={() => setConfirming(true)}>
              Cancel import
            </button>
          )}
          {cancelError && <span className="text-danger">{cancelError}</span>}
        </div>
      )}
    </div>
  );
}
