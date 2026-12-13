/** Small inline progress indicator. Decorative: pair it with visible text or aria-busy. */
export function Spinner({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return <span aria-hidden className={`${className} inline-block animate-spin rounded-full border-2 border-current border-e-transparent`} />;
}
