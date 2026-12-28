import { getCloudflareContext } from "@opennextjs/cloudflare";
import { notFound } from "next/navigation";
import { AccessDenied } from "@/components/admin/access-denied";
import { SectionGroups, SettingsNav } from "@/components/admin/settings-center";
import { getAdminAccess } from "@/lib/admin/guard";
import { getAppEnv } from "@/lib/app-env";
import { getCoreDb } from "@/lib/db/core";
import { formatUaeTime } from "@/lib/format";
import { isSection, readSettingsCenter, type CenterEnv } from "@/lib/settings/center";
import { getContactEmail } from "@/lib/settings/contact";
import { ContactEmailForm } from "../form";

export const dynamic = "force-dynamic";

export default async function SettingsSectionPage({ params }: PageProps<"/admin/settings/[section]">) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const { section: id } = await params;
  if (!isSection(id)) notFound();
  const { env } = await getCloudflareContext({ async: true });
  const appEnv = getAppEnv(env as { APP_ENV?: string });
  const core = await getCoreDb();
  const center = await readSettingsCenter(core, env as unknown as CenterEnv, appEnv);
  const section = center.sections.find((s) => s.id === id)!;

  // The only setting edited on this page: the official contact email (its existing service and audit).
  let contact: React.ReactNode = null;
  if (id === "platform") {
    const [email, saved] = await Promise.all([
      getContactEmail(core),
      core.prepare("SELECT updated_at, updated_by FROM app_settings WHERE key = 'contact_email'").first<{ updated_at: string; updated_by: string }>(),
    ]);
    contact = <ContactEmailForm initial={email} lastSaved={saved ? `${formatUaeTime(saved.updated_at)} by ${saved.updated_by}` : "Default, never changed"} />;
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[13.5rem_minmax(0,1fr)]">
      <SettingsNav active={id} />
      <div className="min-w-0">
        <div className="mb-6">
          <h1 className="text-[1.375rem] font-semibold leading-7 tracking-tight">{section.title}</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">{section.summary}</p>
        </div>
        {contact && <div className="mb-5">{contact}</div>}
        {id === "branding" && <BrandPreview />}
        <SectionGroups section={section} />
      </div>
    </div>
  );
}

const SWATCHES = [
  ["Olive Forest", "#244B3B", "#F5EFE3"],
  ["Sage", "#DCE5D5", "#30342D"],
  ["Warm Charcoal", "#30342D", "#F5EFE3"],
  ["Cream", "#F5EFE3", "#30342D"],
  ["White", "#FFFFFF", "#30342D"],
] as const;

const LOGOS = [
  ["Primary logo", "/brand/lockup.svg", "#FFFFFF"],
  ["Light background, mono", "/brand/lockup-black.svg", "#F5EFE3"],
  ["Dark background", "/brand/lockup-on-dark.svg", "#244B3B"],
  ["Brand symbol", "/brand/app-icon.svg", "#FFFFFF"],
  ["Favicon", "/brand/favicon.svg", "#FFFFFF"],
] as const;

function BrandPreview() {
  return (
    <div className="mb-5 space-y-5">
      <section aria-label="Logo set" className="ui-panel overflow-hidden rounded-lg border border-line bg-white">
        <h2 className="border-b border-line bg-surface/50 px-5 py-2.5 text-[13px] font-semibold">Logo set</h2>
        <ul className="grid gap-px bg-line sm:grid-cols-2 xl:grid-cols-5">
          {LOGOS.map(([label, src, bg]) => (
            <li key={src} className="bg-white">
              <div className="flex h-28 items-center justify-center px-6" style={{ background: bg }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- static brand files from /public, shown at their own size */}
                <img src={src} alt={label} className="max-h-12 max-w-full" />
              </div>
              <p className="flex items-center justify-between gap-2 px-4 py-2 text-xs">
                <span className="font-medium">{label}</span>
                <a href={src} className="text-brand-green underline underline-offset-2">File</a>
              </p>
            </li>
          ))}
        </ul>
        <p className="border-t border-line px-5 py-2.5 text-xs text-muted">Logo files come from the brand scripts (C-102, C-143); upload or replace them through a reviewed change, never here.</p>
      </section>
      <section aria-label="Palette" className="ui-panel overflow-hidden rounded-lg border border-line bg-white">
        <h2 className="border-b border-line bg-surface/50 px-5 py-2.5 text-[13px] font-semibold">Approved palette</h2>
        <ul className="grid grid-cols-2 gap-px bg-line sm:grid-cols-5">
          {SWATCHES.map(([name, hex, fg]) => (
            <li key={hex} className="bg-white">
              <div className="flex h-20 items-end px-4 pb-2 text-xs font-medium" style={{ background: hex, color: fg }}>
                Aa
              </div>
              <p className="px-4 py-2 text-xs">
                <span className="block font-medium">{name}</span>
                <span className="font-mono text-muted">{hex}</span>
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
