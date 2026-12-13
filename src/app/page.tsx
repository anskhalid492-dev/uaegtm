const emirates = [
  "Abu Dhabi",
  "Dubai",
  "Sharjah",
  "Ajman",
  "Umm Al Quwain",
  "Ras Al Khaimah",
  "Fujairah",
];

import { Logo } from "@/components/ui";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-white px-6 py-24 text-ink">
      <div className="w-full max-w-2xl">
        <Logo size={22} />
        <p className="mt-12 text-sm font-medium text-brand-green">Coming soon</p>
        <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
          Market intelligence built for the UAE.
        </h1>
        <p className="mt-6 text-lg leading-8 text-muted">
          We&apos;re building a UAE-focused platform for B2B, local business and
          creator intelligence, covering all seven emirates.
        </p>
        <ul className="mt-10 flex flex-wrap gap-2">
          {emirates.map((e) => (
            <li
              key={e}
              className="rounded-full border border-line px-3 py-1 text-sm text-muted"
            >
              {e}
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
