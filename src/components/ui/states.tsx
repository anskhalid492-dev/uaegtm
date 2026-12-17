// Shared empty / error / loading states. Copy rule: say what happened and what to do next.
import { Skeleton } from "./skeleton";

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2 px-4 py-10">
      <p className="text-sm font-medium text-ink">{title}</p>
      {body && <p className="max-w-prose text-sm text-muted">{body}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ title, body, onRetry }: { title: string; body?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-2 border-l-2 border-danger bg-danger-tint/50 px-4 py-4">
      <p className="text-sm font-medium text-danger">{title}</p>
      {body && <p className="max-w-prose text-sm text-ink">{body}</p>}
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-1 rounded border border-line-strong bg-white px-2.5 py-1 text-sm font-medium text-ink hover:bg-surface"
        >
          Try again
        </button>
      )}
    </div>
  );
}

export function LoadingRows({ rows = 4, cols = 3 }: { rows?: number; cols?: number }) {
  return (
    <div role="status" aria-busy="true" aria-label="Loading" className="divide-y divide-line">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex gap-6 px-4 py-3">
          {Array.from({ length: cols }).map((__, c) => (
            <Skeleton key={c} className="h-3 flex-1" />
          ))}
        </div>
      ))}
    </div>
  );
}
