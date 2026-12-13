import { Logo } from "@/components/ui";

// Shared frame for the admin sign-in and setup pages (outside the admin shell).
export function AuthFrame({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen bg-white">
      <div aria-hidden className="w-1.5 shrink-0 bg-brand-red" />
      <div className="mx-auto w-full max-w-md px-6 py-16">
        <p className="flex items-center gap-2">
          <Logo size={16} />
          <span className="text-sm text-muted">Admin</span>
        </p>
        <h1 className="mt-6 text-xl font-semibold">{title}</h1>
        {description && <p className="mt-2 text-sm text-muted">{description}</p>}
        <div className="mt-8">{children}</div>
      </div>
    </main>
  );
}

export const inputClass =
  "block w-full rounded border border-line-strong bg-white px-3 py-2 text-sm text-ink placeholder:text-subtle focus:border-brand-green focus:outline-none";
export const primaryButtonClass =
  "inline-flex items-center justify-center rounded bg-brand-green px-4 py-2 text-sm font-medium text-white hover:bg-brand-green-hover disabled:cursor-not-allowed disabled:opacity-60";
export const secondaryButtonClass =
  "inline-flex items-center justify-center rounded border border-line-strong px-3 py-1.5 text-sm text-ink hover:border-ink disabled:opacity-60";
