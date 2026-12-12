import type { ImportStatus } from "@/lib/imports/state";

// The 8-step import workflow. Steps 5–7 arrive in Phase 1B.4 and are shown as such.
const STEPS = [
  { label: "Product & source" },
  { label: "Upload" },
  { label: "Analysis" },
  { label: "Column mapping" },
  { label: "Profiling", later: true },
  { label: "Validation & preview", later: true },
  { label: "Import", later: true },
  { label: "Report", later: true },
] as const;

function currentStep(status: ImportStatus): number {
  switch (status) {
    case "draft":
      return 1;
    case "uploaded":
    case "analyzing":
      return 2;
    case "mapping":
      return 3;
    default:
      return 3;
  }
}

export function Stepper({ status }: { status: ImportStatus }) {
  const current = currentStep(status);
  return (
    <ol className="mb-8 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4 lg:grid-cols-8" aria-label="Import steps">
      {STEPS.map((s, i) => {
        const state = "later" in s && s.later ? "later" : i < current ? "done" : i === current ? "current" : "upcoming";
        return (
          <li key={s.label} aria-current={state === "current" ? "step" : undefined} className="flex flex-col gap-1">
            <span
              className={`h-1 rounded-full ${state === "done" ? "bg-brand-green" : state === "current" ? "bg-ink" : "bg-line"}`}
              aria-hidden
            />
            <span className={state === "current" ? "font-medium text-ink" : state === "done" ? "text-ink" : "text-subtle"}>
              <span className="mr-1 tabular-nums">{i + 1}.</span>
              {s.label}
            </span>
            {state === "later" && <span className="text-xs text-subtle">Phase 1B.4</span>}
          </li>
        );
      })}
    </ol>
  );
}
