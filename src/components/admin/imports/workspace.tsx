"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Product } from "@/lib/data-sources/model";
import { api } from "@/lib/imports/browser/client";
import type { CatalogField } from "@/lib/imports/catalog";
import type { JobMapping } from "@/lib/imports/mapping";
import { isFinal, type ImportStatus } from "@/lib/imports/state";
import type { MappingTemplate } from "@/lib/imports/workflow";
import { AnalysisPanel } from "./analysis-panel";
import { MappingPanel } from "./mapping-panel";
import { buttonQuiet, buttonSecondary, type WorkspaceFile } from "./shared";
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
        />
      )}
      {status === "cancelled" && <p className="text-sm text-muted">This import was cancelled{props.statusReason ? `: ${props.statusReason}` : ""}. Its stored files were deleted.</p>}
      {!["draft", "uploaded", "analyzing", "mapping", "cancelled"].includes(status) && (
        <p className="text-sm text-muted">This import is past column mapping. Validation, the import itself and its report arrive in Phase 1B.4.</p>
      )}

      {!isFinal(status) && (
        <div className="mt-12 flex flex-wrap items-center gap-3 border-t border-line pt-4 text-sm">
          {confirming ? (
            <>
              <span>Cancel this import and delete its uploaded files?</span>
              <button type="button" className={`${buttonSecondary} border-danger text-danger hover:border-danger`} onClick={cancelImport}>
                Yes, cancel import
              </button>
              <button type="button" className={buttonQuiet} onClick={() => setConfirming(false)}>
                Keep it
              </button>
            </>
          ) : (
            <button type="button" className={buttonQuiet} onClick={() => setConfirming(true)}>
              Cancel import
            </button>
          )}
          {cancelError && <span className="text-danger">{cancelError}</span>}
        </div>
      )}
    </div>
  );
}
