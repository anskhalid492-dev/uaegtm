"use client";

import { useState } from "react";
import {
  Button,
  buttonClass,
  Choice,
  ConfirmDialog,
  DataTable,
  EmptyState,
  ErrorState,
  Field,
  Input,
  LoadingRows,
  Logo,
  LogoSymbol,
  Notice,
  Panel,
  Select,
  StatusBadge,
  Textarea,
  type ButtonVariant,
  type Column,
} from "@/components/ui";
import { AA, COLOUR_TOKENS, contrast } from "@/lib/design/tokens";


const TYPE: { name: string; className: string; spec: string; use: string }[] = [
  { name: "Page title", className: "text-2xl font-semibold tracking-tight", spec: "24 / 32 · 600", use: "One per page (h1)" },
  { name: "Section title", className: "text-base font-semibold", spec: "16 / 24 · 600", use: "Panels and form sections (h2)" },
  { name: "Body", className: "text-sm", spec: "14 / 20 · 400", use: "Default for the app: tables, forms, copy" },
  { name: "Small", className: "text-xs text-muted", spec: "12 / 16 · 400", use: "Hints, table headers, metadata" },
  { name: "Identifier", className: "font-mono text-xs", spec: "12 / 16 · Plex Mono", use: "IDs, hashes and codes only" },
];

type ComponentRow = { name: string; file: string; use: string };
const COMPONENTS: ComponentRow[] = [
  { name: "Button / buttonClass", file: "ui/button.tsx", use: "Every action. buttonClass styles links that look like buttons" },
  { name: "Field", file: "ui/field.tsx", use: "Label, hint and error around one control, wired for screen readers" },
  { name: "Input, Select, Textarea", file: "ui/controls.tsx", use: "Text, choice and long-text entry; inherit errors from Field" },
  { name: "Choice", file: "ui/controls.tsx", use: "Checkbox or radio with its own label and description" },
  { name: "Notice", file: "ui/notice.tsx", use: "Inline message about the page: info, success, warning, error" },
  { name: "StatusBadge", file: "ui/badge.tsx", use: "Status in tables, always dot + text" },
  { name: "Panel", file: "ui/panel.tsx", use: "Titled page section" },
  { name: "DataTable", file: "ui/data-table.tsx", use: "Sortable table with sticky header and empty, loading and error states" },
  { name: "EmptyState, ErrorState, LoadingRows", file: "ui/states.tsx", use: "What to show when there is nothing, a failure, or a wait" },
  { name: "ConfirmDialog", file: "ui/confirm-dialog.tsx", use: "Asks before destructive or irreversible actions" },
  { name: "PageHeader", file: "ui/page-header.tsx", use: "Page title, description and main actions" },
];

const componentColumns: Column<ComponentRow>[] = [
  { key: "name", header: "Component", sortValue: (r) => r.name, render: (r) => <span className="font-medium">{r.name}</span> },
  { key: "use", header: "Use it for", render: (r) => r.use },
  { key: "file", header: "File", sortValue: (r) => r.file, mono: true, render: (r) => r.file },
];

function Section({ id, title, rule, children }: { id: string; title: string; rule: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-4 border-t border-line pt-8 first:border-t-0 first:pt-0">
      <div>
        <h2 id={id} className="text-base font-semibold">
          {title}
        </h2>
        <p className="mt-1 max-w-prose text-sm text-muted">{rule}</p>
      </div>
      {children}
    </section>
  );
}

export function DesignSystemReference() {
  const [dialog, setDialog] = useState(false);
  const [busy, setBusy] = useState(false);
  const variants: ButtonVariant[] = ["primary", "secondary", "quiet", "danger"];

  return (
    <div className="max-w-5xl space-y-10 pb-16">
      <Section id="ds-logo" title="Logo" rule="The Hoist Monogram symbol (C-37) with the custom lowercase uaegtm wordmark (C-42): uae in ink, gtm in green, a red triangle inside the open a. Use the files as they are: never recolour, stretch, retype, outline, add effects or rebuild them.">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex h-36 items-center justify-center rounded border border-line">
            <Logo size={30} />
          </div>
          <div className="flex h-36 items-center justify-center rounded bg-ink">
            <Logo size={30} tone="dark" />
          </div>
          <div className="flex h-28 items-center justify-center rounded border border-line">
            {/* eslint-disable-next-line @next/next/no-img-element -- static brand file shown as-is */}
            <img src="/brand/lockup-black.svg" alt="UAEGTM, one colour black" className="h-8 w-auto" />
          </div>
          <div className="flex h-28 items-center justify-center rounded bg-ink">
            {/* eslint-disable-next-line @next/next/no-img-element -- static brand file shown as-is */}
            <img src="/brand/lockup-white.svg" alt="UAEGTM, one colour white" className="h-8 w-auto" />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex h-28 items-end justify-center gap-5 rounded border border-line pb-6">
            <LogoSymbol size={16} title="Symbol at 16px" />
            <LogoSymbol size={32} title="Symbol at 32px" />
            <LogoSymbol size={64} title="Symbol at 64px" />
          </div>
          <div className="flex h-28 items-center justify-center gap-6 rounded border border-line">
            <Logo size={13} />
            <Logo size={17} />
          </div>
        </div>
        <ul className="grid gap-x-8 gap-y-1.5 text-sm text-muted sm:grid-cols-2">
          <li>Construction: the symbol is as tall as the t&apos;s ascender to just below the baseline; the gap to the u is one third of the symbol&apos;s height.</li>
          <li>Colours: ink #171717 (uae), green #00843D (gtm), red #FF0000 (triangle). On dark, ink turns white; red and green stay.</li>
          <li>Clear space on every side: at least the width of the red stem.</li>
          <li>Smallest sizes: full logo 96px wide on screen (25mm in print), symbol 16px. Smaller than that, use the symbol alone.</li>
          <li>One-colour versions (black, white) only where colour isn&apos;t possible.</li>
          <li>The symbol may stand alone (favicon, app icon, avatar); the wordmark never appears without the symbol in product UI.</li>
        </ul>
        <div>
          <p className="mb-2 text-sm font-medium text-ink">Don&apos;t</p>
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              { label: "Stretch or squash it", el: <span className="inline-block origin-center scale-x-125"><Logo size={14} /></span> },
              { label: "Recolour it", el: <span className="inline-block hue-rotate-90"><Logo size={14} /></span> },
              { label: "Retype it in a font", el: <span className="flex items-center gap-2"><LogoSymbol size={22} /><span className="text-xl font-semibold text-ink">uaegtm</span></span> },
              { label: "Add shadows or effects", el: <span className="inline-block drop-shadow-[2px_3px_2px_rgba(0,0,0,0.45)]"><Logo size={14} /></span> },
            ].map((d) => (
              <figure key={d.label} className="rounded border border-line">
                <div className="flex h-20 items-center justify-center overflow-hidden opacity-80" aria-hidden>{d.el}</div>
                <figcaption className="border-t border-line px-3 py-2 text-xs text-danger">✕ {d.label}</figcaption>
              </figure>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            "lockup.svg", "lockup-on-dark.svg", "lockup-black.svg", "lockup-white.svg",
            "lockup-1200.png", "lockup-on-dark-1200.png", "lockup-black-1200.png", "lockup-white-1200.png",
            "wordmark.svg", "wordmark-on-dark.svg", "wordmark-black.svg", "wordmark-white.svg",
            "symbol.svg", "symbol-on-dark.svg", "symbol-black.svg", "symbol-white.svg",
            "app-icon.svg", "favicon.svg", "lockup-email@2x.png", "social-avatar.png", "og-image.png",
          ].map((f) => (
            <a key={f} href={`/brand/${f}`} download className={buttonClass({ variant: "secondary", size: "sm" })}>
              {f}
            </a>
          ))}
        </div>
      </Section>

      <Section id="ds-colours" title="Colour" rule="White dominates. Green means 'you can act here'. Brand red is a signature, not a signal: errors use the separate danger red.">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {COLOUR_TOKENS.map((c) => {
            const ratio = contrast(c.hex, "#ffffff");
            return (
              <li key={c.token} className="flex gap-3 rounded border border-line p-3">
                <span aria-hidden className="h-12 w-12 shrink-0 rounded border border-line" style={{ background: c.hex }} />
                <div className="min-w-0 text-sm">
                  <p className="font-medium">{c.token}</p>
                  <p className="font-mono text-xs text-muted">
                    {c.hex.toUpperCase()} · {ratio.toFixed(2)}:1 on white
                    {c.text !== "none" && (ratio >= AA[c.text] ? (c.text === "large" ? " · AA large text only" : " · AA") : " · fails AA")}
                  </p>
                  <p className="mt-1 text-xs text-muted">{c.use}</p>
                  {c.rule && <p className="mt-1 text-xs font-medium text-ink">{c.rule}</p>}
                </div>
              </li>
            );
          })}
        </ul>
      </Section>

      <Section id="ds-type" title="Type" rule="IBM Plex Sans for everything, Plex Mono only for identifiers. Figures are tabular so numbers line up in columns.">
        <dl className="divide-y divide-line rounded border border-line">
          {TYPE.map((t) => (
            <div key={t.name} className="grid gap-1 px-4 py-3 sm:grid-cols-[1fr_10rem_14rem] sm:items-baseline sm:gap-4">
              <dt className={t.className}>{t.name}</dt>
              <dd className="font-mono text-xs text-muted">{t.spec}</dd>
              <dd className="text-xs text-muted">{t.use}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section id="ds-buttons" title="Buttons" rule="One primary action per area. Labels say what happens ('Save changes', not 'Submit'). Danger only for actions that delete or can't be undone, and those always confirm first.">
        <div className="space-y-3">
          {(["md", "sm"] as const).map((size) => (
            <div key={size} className="flex flex-wrap items-center gap-3">
              <span className="w-10 font-mono text-xs text-muted">{size}</span>
              {variants.map((v) => (
                <Button key={v} variant={v} size={size}>
                  {v[0].toUpperCase() + v.slice(1)}
                </Button>
              ))}
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-3">
            <span className="w-10 font-mono text-xs text-muted">state</span>
            <Button disabled>Disabled</Button>
            <Button busy>Saving</Button>
            <a href="#ds-buttons" className={buttonClass({ variant: "secondary" })}>
              Link styled as button
            </a>
          </div>
        </div>
      </Section>

      <Section id="ds-forms" title="Forms" rule="Every control has a visible label. Mark the few optional fields, not the many required ones. Errors appear under the field and say how to fix it.">
        <div className="grid max-w-3xl gap-5 sm:grid-cols-2">
          <Field label="Company name" hint="As shown on the trade licence.">
            <Input placeholder="Example Trading LLC" />
          </Field>
          <Field label="Work email" error="Enter an email address like name@company.ae.">
            <Input type="email" defaultValue="name@" />
          </Field>
          <Field label="Emirate">
            <Select defaultValue="">
              <option value="">Choose an emirate…</option>
              <option>Abu Dhabi</option>
              <option>Dubai</option>
              <option>Sharjah</option>
            </Select>
          </Field>
          <Field label="Reference" optional>
            <Input disabled defaultValue="Locked after creation" />
          </Field>
          <Field label="Notes" optional className="sm:col-span-2">
            <Textarea placeholder="Anything the team should know" />
          </Field>
          <div className="space-y-2.5 sm:col-span-2">
            <Choice label="Email me when an import finishes" description="Sent to your sign-in address." defaultChecked />
            <Choice label="Unavailable option" description="Disabled options explain why nearby." disabled />
          </div>
        </div>
      </Section>

      <Section id="ds-feedback" title="Messages and status" rule="Say what happened and what to do next, in the interface's voice. Status always pairs a word with the colour, never colour alone.">
        <div className="grid gap-3 sm:grid-cols-2">
          <Notice tone="info" title="Information">Neutral context about this page.</Notice>
          <Notice tone="success" title="Saved">Confirms an action finished.</Notice>
          <Notice tone="warn" title="Check before continuing">Something may need attention; work can continue.</Notice>
          <Notice tone="error" title="Couldn't save the source">The name is already used. Choose a different name and try again.</Notice>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusBadge tone="ok">Succeeded</StatusBadge>
          <StatusBadge tone="warn">Needs review</StatusBadge>
          <StatusBadge tone="error">Failed</StatusBadge>
          <StatusBadge tone="neutral">Queued</StatusBadge>
          <StatusBadge tone="planned">Planned</StatusBadge>
        </div>
      </Section>

      <Section id="ds-tables" title="Tables" rule="Tables are the product's main surface: dense, sortable, sticky headers, numbers right-aligned. Every table has an empty, loading and error state.">
        <Panel title="Components in the system" description="Click a header to sort.">
          <DataTable caption="Design system components" columns={componentColumns} rows={COMPONENTS} rowKey={(r) => r.name} empty={{ title: "No components" }} />
        </Panel>
        <div className="grid gap-3 lg:grid-cols-3">
          <div className="rounded border border-line">
            <EmptyState title="No imports yet" body="Upload a file to start your first import." action={<Button size="sm">Start import</Button>} />
          </div>
          <div className="rounded border border-line">
            <ErrorState title="Couldn't load imports" body="The connection was interrupted." onRetry={() => undefined} />
          </div>
          <div className="rounded border border-line">
            <LoadingRows rows={3} cols={3} />
          </div>
        </div>
      </Section>

      <Section id="ds-dialog" title="Confirmation" rule="Ask before anything destructive or irreversible. Name the action on the button and say what will be lost.">
        <Button variant="danger" onClick={() => setDialog(true)}>
          Delete example
        </Button>
        <ConfirmDialog
          open={dialog}
          title="Delete this example?"
          confirmLabel="Delete example"
          busy={busy}
          onCancel={() => setDialog(false)}
          onConfirm={() => {
            setBusy(true);
            setTimeout(() => {
              setBusy(false);
              setDialog(false);
            }, 800);
          }}
        >
          This is a specimen: nothing is deleted. A real dialog says exactly what will be removed and whether it can be undone.
        </ConfirmDialog>
      </Section>
    </div>
  );
}
