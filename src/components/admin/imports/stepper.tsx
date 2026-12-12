import type { ImportStatus } from "@/lib/imports/state";

// The 8-step import workflow.
const STEPS = [
  { label: "Product & source" },
  { label: "Upload" },
  { label: "Analysis" },
  { label: "Column mapping" },
  { label: "Profiling" },
  { label: "Validation & preview" },
  { label: "Import" },
  { label: "Report" },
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
    case "validating":
      return 4;
    case "ready":
      return 5;
    case "processing":
    case "failed":
      return 6;
    case "completed":
      return 8;
    default:
      return 3;
  }
}

export function Stepper({ status }: { status: ImportStatus }) {
  const current = currentStep(status);
  return (
    <ol className="mb-8 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4 lg:grid-cols-8" aria-label="Import steps">
      {STEPS.map((s, i) => {
        const state = i < current ? "done" : i === current ? "current" : "upcoming";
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
          </li>
        );
      })}
    </ol>
  );
}
