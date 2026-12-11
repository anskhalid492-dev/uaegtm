const emirates = [
  "Abu Dhabi",
  "Dubai",
  "Sharjah",
  "Ajman",
  "Umm Al Quwain",
  "Ras Al Khaimah",
  "Fujairah",
];

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-24 bg-white text-zinc-900">
      <div className="w-full max-w-2xl">
        <p className="text-sm font-medium uppercase tracking-widest text-emerald-700">
          uaegtm.com · coming soon
        </p>
        <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
          B2B sales intelligence built for the UAE.
        </h1>
        <p className="mt-6 text-lg leading-8 text-zinc-600">
          Verified companies and decision-makers across every emirate, with
          mainland licence and free zone data, Arabic name matching and live
          hiring signals.
        </p>
        <ul className="mt-10 flex flex-wrap gap-2">
          {emirates.map((e) => (
            <li
              key={e}
              className="rounded-full border border-zinc-200 px-3 py-1 text-sm text-zinc-700"
            >
              {e}
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
