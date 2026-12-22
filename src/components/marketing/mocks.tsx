// Product previews for the public homepage (C-97, C-99). Every company, person and domain here is
// fictional (reserved .example domains, people shown by first name and initial) and each preview is
// labelled as sample data. They mirror real UAEGTM behaviour: channels on file, contacts hidden until revealed.

import { Globe, Lock, Mail, MessageCircle, Phone, Share2 } from "lucide-react";
import { cx } from "@/components/ui";

type Channel = "website" | "phone" | "email" | "whatsapp" | "social";
const CHANNEL: Record<Channel, { icon: typeof Globe; label: string }> = {
  website: { icon: Globe, label: "Website" },
  phone: { icon: Phone, label: "Phone" },
  email: { icon: Mail, label: "Email" },
  whatsapp: { icon: MessageCircle, label: "WhatsApp" },
  social: { icon: Share2, label: "Social profiles" },
};
const ALL: Channel[] = ["website", "phone", "email", "whatsapp", "social"];

/** Which contact channels are on file: green when present, faint when not. */
export function Channels({ on, size = 13 }: { on: Channel[]; size?: number }) {
  const label = `On file: ${on.map((c) => CHANNEL[c].label).join(", ") || "none"}`;
  return (
    <span className="inline-flex items-center gap-1.5" role="img" aria-label={label}>
      {ALL.map((c) => {
        const Glyph = CHANNEL[c].icon;
        return <Glyph key={c} size={size} aria-hidden className={on.includes(c) ? "text-brand-green" : "text-line-strong"} />;
      })}
    </span>
  );
}

export function SampleTag({ className }: { className?: string }) {
  return <span className={cx("rounded border border-line bg-white px-1.5 py-0.5 text-[11px] font-medium text-muted", className)}>Sample data</span>;
}

const ROWS: { name: string; person: string; title: string; industry: string; emirate: string; site: string; on: Channel[] }[] = [
  { name: "Marsa Key Realty", person: "Khalid A.", title: "Managing Director", industry: "Real estate", emirate: "Dubai", site: "marsakey.example", on: ["website", "phone", "email", "social"] },
  { name: "Qamar Build Partners", person: "Sara M.", title: "Founder", industry: "Construction", emirate: "Abu Dhabi", site: "qamarbuild.example", on: ["website", "phone", "social"] },
  { name: "Falaj Family Clinics", person: "Aisha R.", title: "Chief Operating Officer", industry: "Healthcare", emirate: "Sharjah", site: "falajclinics.example", on: ["website", "phone", "whatsapp"] },
  { name: "Sahil Freightworks", person: "Omar H.", title: "Head of Operations", industry: "Logistics", emirate: "Dubai", site: "sahilfreight.example", on: ["website", "email"] },
  { name: "Mirqab Cloud Systems", person: "Rahul S.", title: "Chief Technology Officer", industry: "Technology", emirate: "Dubai", site: "mirqab.example", on: ["website", "email", "social"] },
  { name: "Dune Harbour Hotels", person: "Mariam K.", title: "Sales Director", industry: "Hospitality", emirate: "Ras Al Khaimah", site: "duneharbour.example", on: ["website", "phone", "email", "whatsapp", "social"] },
];

/** "Look inside before you buy": what a free result page shows, with contact values hidden. */
export function DataPreview() {
  return (
    <figure className="overflow-hidden rounded-xl border border-ink/15 bg-white shadow-[0_2px_0_0_rgb(23_23_23/0.06)]">
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3 text-xs">
        <span className="font-semibold text-ink">People · Dubai, Abu Dhabi, Sharjah, Ras Al Khaimah</span>
        <span className="text-muted">· preview, nothing charged</span>
        <SampleTag className="ml-auto" />
      </div>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Sample preview table, scrolls sideways">
        <table className="w-full min-w-[720px] text-left text-[13px]">
          <caption className="sr-only">Sample preview with fictional companies and people. Contact details are hidden until revealed.</caption>
          <thead className="border-b border-line bg-ivory text-xs text-muted">
            <tr>
              {["Person", "Company", "Industry", "Emirate", "Website", "Email", "Phone", "On file"].map((h) => (
                <th key={h} scope="col" className="px-4 py-2.5 font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.name} className="border-b border-line last:border-0 hover:bg-ivory">
                <td className="px-4 py-3">
                  <span className="block font-medium text-ink">{r.person}</span>
                  <span className="block text-xs text-muted">{r.title}</span>
                </td>
                <td className="px-4 py-3 text-ink">{r.name}</td>
                <td className="px-4 py-3 text-muted">{r.industry}</td>
                <td className="px-4 py-3 text-muted">{r.emirate}</td>
                <td className="px-4 py-3 text-forest">{r.site}</td>
                <td className="px-4 py-3">
                  {r.on.includes("email") ? <span className="inline-flex items-center gap-1 rounded border border-line px-1.5 py-0.5 text-xs text-muted"><Lock size={11} aria-hidden />Hidden</span> : <span className="text-xs text-muted">Not on file</span>}
                </td>
                <td className="px-4 py-3">
                  {r.on.includes("phone") ? <span className="inline-flex items-center gap-1 rounded border border-line px-1.5 py-0.5 text-xs text-muted"><Lock size={11} aria-hidden />Hidden</span> : <span className="text-xs text-muted">Not on file</span>}
                </td>
                <td className="px-4 py-3"><Channels on={r.on} size={12} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <figcaption className="sr-only">Sample data with fictional businesses and people.</figcaption>
    </figure>
  );
}
