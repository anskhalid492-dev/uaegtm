"use client";

import { Download, Info, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { DetailLayout, FlowLayout, ListLayout, SettingsSection } from "@/components/patterns";
import {
  Amount,
  Banner,
  Breadcrumbs,
  Button,
  buttonClass,
  Card,
  Choice,
  ConfirmDialog,
  CopyValue,
  Credits,
  DataTable,
  DescriptionList,
  Dialog,
  Drawer,
  EmptyState,
  ErrorState,
  Field,
  FilterBar,
  FilterChip,
  Icon,
  Input,
  LoadingRows,
  Logo,
  LogoSymbol,
  Menu,
  Notice,
  PageHeader,
  Pagination,
  Panel,
  SearchInput,
  Select,
  SkeletonBlock,
  StatCard,
  StatusBadge,
  Steps,
  Tabs,
  Textarea,
  Tooltip,
  useToast,
  type ButtonVariant,
  type Column,
} from "@/components/ui";
import { AA, BREAKPOINTS, COLOUR_TOKENS, contrast, LAYERS, SPACING } from "@/lib/design/tokens";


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
  { name: "Icon", file: "ui/icon.tsx", use: "Lucide icons, one set everywhere; decorative unless labelled (W0)" },
  { name: "Field", file: "ui/field.tsx", use: "Label, hint and error around one control, wired for screen readers" },
  { name: "Input, Select, Textarea", file: "ui/controls.tsx", use: "Text, choice and long-text entry; inherit errors from Field" },
  { name: "Choice", file: "ui/controls.tsx", use: "Checkbox or radio with its own label and description" },
  { name: "SearchInput", file: "ui/search-input.tsx", use: "Search box with clear and pending states (W0)" },
  { name: "Notice", file: "ui/notice.tsx", use: "Inline message about the page: info, success, warning, error" },
  { name: "Banner", file: "ui/banner.tsx", use: "Page-wide state: test mode, maintenance, spending paused (W0)" },
  { name: "Toast (useToast)", file: "ui/toast.tsx", use: "Short confirmation after an action; never for errors (W0)" },
  { name: "StatusBadge", file: "ui/badge.tsx", use: "Status in tables, always dot + text; W0 adds pending and info" },
  { name: "Panel", file: "ui/panel.tsx", use: "Titled page section" },
  { name: "Card", file: "ui/card.tsx", use: "Choices and summaries side by side; one action (W0)" },
  { name: "StatCard", file: "ui/stat-card.tsx", use: "A headline figure with label and hint (W0)" },
  { name: "DescriptionList", file: "ui/description-list.tsx", use: "Label → value pairs (W0)" },
  { name: "Amount, Credits", file: "ui/amount.tsx", use: "Money from minor units and credit counts, one format (W0)" },
  { name: "CopyValue", file: "ui/copy-value.tsx", use: "Identifiers with a copy button (W0)" },
  { name: "DataTable", file: "ui/data-table.tsx", use: "Sortable table with sticky header and empty, loading and error states" },
  { name: "FilterBar, FilterChip", file: "ui/filter.tsx", use: "Filters above a list; include/exclude in words (W0)" },
  { name: "Pagination", file: "ui/pagination.tsx", use: "Cursor-based Previous / Next (W0)" },
  { name: "EmptyState, ErrorState, LoadingRows", file: "ui/states.tsx", use: "What to show when there is nothing, a failure, or a wait" },
  { name: "Skeleton, SkeletonBlock", file: "ui/skeleton.tsx", use: "First-load placeholders shaped like the content (W0)" },
  { name: "PageHeader", file: "ui/page-header.tsx", use: "Page title, description and main actions" },
  { name: "Breadcrumbs", file: "ui/breadcrumbs.tsx", use: "Location in deep pages (W0; used by the admin top bar)" },
  { name: "Tabs", file: "ui/tabs.tsx", use: "Sections within one page; arrow keys (W0)" },
  { name: "Steps", file: "ui/steps.tsx", use: "A short sequence such as checkout or import (W0)" },
  { name: "Dialog", file: "ui/dialog.tsx", use: "Modal for forms and details (W0)" },
  { name: "ConfirmDialog", file: "ui/confirm-dialog.tsx", use: "Asks before destructive or irreversible actions (now built on Dialog)" },
  { name: "Drawer", file: "ui/drawer.tsx", use: "Side sheet: previews, filters on phones, mobile navigation (W0)" },
  { name: "Menu", file: "ui/menu.tsx", use: "Row and overflow actions; arrow keys (W0)" },
  { name: "Tooltip", file: "ui/tooltip.tsx", use: "Short explanation on hover and focus (W0)" },
  { name: "AppShell, NavItem", file: "patterns/app-shell.tsx", use: "Customer app shell: sidebar on desktop, drawer below 1024px (W0)" },
  { name: "ListLayout, DetailLayout, SettingsSection, FlowLayout", file: "patterns/page-layouts.tsx", use: "Page templates (W0)" },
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
      <Section id="ds-logo" title="Logo" rule="The Arch symbol (C-102) with the custom lowercase uaegtm wordmark (C-42 letters): uae in Warm Charcoal, gtm and the triangle inside the open a in Olive Forest. Use the files as they are: never recolour, stretch, retype, outline, add effects or rebuild them.">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex h-36 items-center justify-center rounded border border-line">
            <Logo size={30} />
          </div>
          <div className="flex h-36 items-center justify-center rounded bg-[#244B3B]">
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
          <li>Construction: the arch sits on the baseline and rises just above the t; the gap to the u is 0.3 of the arch&apos;s height. A stacked version centres a larger arch above the wordmark.</li>
          <li>Colours: Olive Forest #244B3B (arch, gtm, triangle), Sage #DCE5D5 (point), Warm Charcoal #30342D (uae). On Olive Forest or charcoal: Sage arch, Cream uae, Sage gtm.</li>
          <li>Clear space on every side: at least half the arch&apos;s width.</li>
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
            "lockup-stacked.svg", "lockup-stacked-on-dark.svg", "lockup-stacked-black.svg", "lockup-stacked-white.svg", "lockup-stacked-800.png", "lockup-stacked-on-dark-800.png",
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

      <Section id="ds-tokens" title="Spacing, radius, layers and breakpoints" rule="One 4px spacing scale, 4px corners on controls, panels, cards and dialogs (squared and precise), one shadow for floating layers only. These are Tailwind's defaults on purpose, so there is one system.">
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded border border-line p-4">
            <p className="mb-3 text-sm font-medium">Spacing (px)</p>
            <ul className="space-y-1.5">
              {SPACING.map((n) => (
                <li key={n} className="flex items-center gap-3 text-xs text-muted">
                  <span className="w-8 font-mono">{n}</span>
                  <span aria-hidden className="h-2 rounded-sm bg-brand-green" style={{ width: n * 2 }} />
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-3">
            <div className="flex flex-wrap gap-3">
              <div className="flex h-16 w-28 items-center justify-center rounded border border-line-strong text-xs text-muted">4px controls</div>
              <div className="flex h-16 w-28 items-center justify-center rounded-full border border-line-strong text-xs text-muted">full: pills</div>
              <div className="flex h-16 w-28 items-center justify-center rounded bg-white text-xs text-muted shadow-overlay">overlay shadow</div>
            </div>
            <DescriptionList
              columns={2}
              items={[
                { term: "Breakpoints", value: Object.entries(BREAKPOINTS).map(([k, v]) => `${k} ${v}`).join(" · ") },
                { term: "Layers", value: Object.entries(LAYERS).map(([k, v]) => `${k} ${v}`).join(" · ") },
                { term: "App content width", value: "1200px max" },
                { term: "Touch targets", value: "40px or more on phones" },
              ]}
            />
          </div>
        </div>
      </Section>

      <Section id="ds-icons" title="Icons" rule="Lucide, one set everywhere, 16px with a 1.75 stroke beside text. Icons are decorative unless they stand alone: an icon-only button always has a label.">
        <div className="flex flex-wrap items-center gap-3">
          <Button>
            <Icon icon={Plus} /> Add source
          </Button>
          <Button variant="secondary">
            <Icon icon={Download} /> Download CSV
          </Button>
          <Tooltip content="Credits are shared by everyone in the workspace">
            <button type="button" aria-label="About credits" className="rounded p-1.5 text-muted hover:bg-surface hover:text-ink">
              <Icon icon={Info} />
            </button>
          </Tooltip>
          <Menu
            label="Actions for Example Trading LLC"
            trigger={<Icon icon={MoreHorizontal} size={18} />}
            items={[{ label: "Open profile", onSelect: () => undefined }, { label: "Add to list", onSelect: () => undefined }, { label: "Copy record ID", onSelect: () => undefined }, { label: "Remove from list", danger: true, onSelect: () => undefined }]}
          />
        </div>
      </Section>

      <Section id="ds-search" title="Search and filters" rule="Filters sit above the list. Active filters show as chips that say what they do, including exclusions, and each can be removed.">
        <SearchFilterDemo />
      </Section>

      <Section id="ds-cards" title="Cards and figures" rule="StatCard for a headline number; Card for choices side by side with one action each (the recommended one marked, not shouted); DescriptionList for details. Money comes from minor units and credits are always grouped.">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Available" value={<Credits value={1240} unit={false} />} hint="Shared by everyone in the workspace" />
          <StatCard label="Reserved" value={<Credits value={0} unit={false} />} hint="Held for running jobs" />
          <StatCard label="Used" value={<Credits value={260} unit={false} />} hint="By the whole workspace" />
          <StatCard label="Exports this month" value="3" />
        </div>
        <ul className="grid gap-3 md:grid-cols-3">
          <Card as="li" title="CSV" description="Opens in any spreadsheet" footer={<Button variant="secondary" className="w-full">Choose CSV</Button>}>
            <p className="text-sm text-muted">One row per record, UTF-8.</p>
          </Card>
          <Card as="li" selected title="Excel" description="Recommended for most teams" footer={<Button className="w-full">Choose Excel</Button>}>
            <p className="text-sm text-muted">Formatted columns, frozen header.</p>
          </Card>
          <Card as="li" title="CRM import" description="Matches common CRM fields" footer={<Button variant="secondary" className="w-full">Choose CRM import</Button>}>
            <p className="text-sm text-muted">Column names ready to map.</p>
          </Card>
        </ul>
        <p className="text-xs text-muted">Specimens only: the formats, figures and reference below are examples.</p>
        <Panel title="Details">
          <DescriptionList
            columns={2}
            items={[
              { term: "Reference", value: <CopyValue value="ord_example_000001" /> },
              { term: "Created", value: "17 Dec 2026, 15:54 UAE" },
              { term: "Status", value: <StatusBadge tone="pending">Being confirmed</StatusBadge> },
              { term: "Amount", value: <Amount minor={4500} /> },
            ]}
          />
        </Panel>
      </Section>

      <Section id="ds-status" title="States" rule="Every view has loading, empty, error and no-permission states. 'Pending' is calm and neutral: nothing turns green until the server confirms it.">
        <div className="flex flex-wrap gap-2">
          <StatusBadge tone="pending">Confirming</StatusBadge>
          <StatusBadge tone="info">Information</StatusBadge>
          <StatusBadge tone="ok">Done</StatusBadge>
          <StatusBadge tone="warn">Needs review</StatusBadge>
          <StatusBadge tone="error">Failed</StatusBadge>
        </div>
        <div className="grid gap-3 lg:grid-cols-3">
          <div className="rounded border border-line p-4">
            <SkeletonBlock lines={4} label="Loading example" />
          </div>
          <div className="rounded border border-line">
            <EmptyState title="No results for these filters" body="Remove a filter or widen the search." action={<Button size="sm" variant="secondary">Clear filters</Button>} />
          </div>
          <div className="rounded border border-line">
            <EmptyState title="Only owners can do this" body="Ask a workspace owner to make this change." />
          </div>
        </div>
      </Section>

      <Section id="ds-banners" title="Banners and toasts" rule="A banner is a page-wide state that stays until it changes (test mode, spending paused). A toast confirms an action and disappears by itself; errors are never toasts.">
        <div className="space-y-2">
          <Banner tone="warn" title="Test mode">No real money is taken. Purchases use Stripe test cards.</Banner>
          <Banner tone="info" title="Scheduled maintenance">Search may be slow on Friday from 02:00 to 03:00 UAE.</Banner>
          <Banner tone="error" title="Credit spending is paused">Contact support to resolve it.</Banner>
        </div>
        <ToastDemo />
      </Section>

      <Section id="ds-navigation" title="Navigation" rule="Breadcrumbs for deep pages, Tabs for sections of one page, Steps for a short sequence, Pagination for long lists. On phones and tablets the app's sidebar moves into a drawer behind the menu button.">
        <Breadcrumbs items={[{ label: "Admin", href: "/admin" }, { label: "Data management", href: "/admin/data-overview" }, { label: "Duplicates & branches" }]} />
        <Tabs
          label="Example sections"
          tabs={[
            { id: "overview", label: "Overview", content: <p className="text-sm text-muted">Overview content. Use ← and → to move between tabs.</p> },
            { id: "people", label: "People", content: <p className="text-sm text-muted">People content.</p> },
            { id: "activity", label: "Activity", content: <p className="text-sm text-muted">Activity content.</p> },
          ]}
        />
        <Steps steps={["Choose credits", "Pay with Stripe", "Credits added"]} current={1} label="Example purchase steps" />
        <Pagination summary="Showing 51–100" previous={{ enabled: true, onClick: () => undefined }} next={{ enabled: false }} />
      </Section>

      <Section id="ds-overlays" title="Dialogs and drawers" rule="Dialogs for a focused task; drawers for previews and filters beside the page. Both trap focus, close on Esc and return focus to where you were.">
        <OverlayDemo />
      </Section>

      <Section id="ds-templates" title="Page templates" rule="Four layouts every page starts from. They only arrange the header, content and actions; pages fill them with components.">
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded border border-dashed border-line-strong p-4">
            <ListLayout
              header={<PageHeader level={2} title="List page" description="Header, filters, table, pagination." />}
              filters={<FilterBar chips={<FilterChip label="Emirate" value="Dubai" />} />}
              pagination={<Pagination summary="1–25" previous={{ enabled: false }} next={{ enabled: true, onClick: () => undefined }} />}
            >
              <LoadingRows rows={2} cols={3} />
            </ListLayout>
          </div>
          <div className="rounded border border-dashed border-line-strong p-4">
            <DetailLayout header={<PageHeader level={2} title="Detail page" description="Header, figures, tabs." />} summary={<><StatCard label="People" value="12" /><StatCard label="Lists" value="3" /></>}>
              <SkeletonBlock lines={2} label="Loading detail example" />
            </DetailLayout>
          </div>
          <div className="rounded border border-dashed border-line-strong p-4">
            <SettingsSection title="Settings section" description="Title and help on the left, one save per section." footer={<Button size="sm">Save changes</Button>}>
              <Field label="Workspace name">
                <Input defaultValue="LeadsMunch" />
              </Field>
            </SettingsSection>
          </div>
          <div className="rounded border border-dashed border-line-strong p-4">
            <FlowLayout steps={<Steps steps={["Details", "Review"]} current={0} label="Example flow steps" />} header={<PageHeader level={2} title="Flow page" description="One narrow column." />} actions={<Button size="sm">Continue</Button>}>
              <SkeletonBlock lines={2} label="Loading flow example" />
            </FlowLayout>
          </div>
        </div>
      </Section>
    </div>
  );
}

function SearchFilterDemo() {
  const [q, setQ] = useState("");
  const [chips, setChips] = useState([
    { id: "e", label: "Emirate", value: "Dubai, Abu Dhabi", mode: "include" as const },
    { id: "z", label: "Jurisdiction", value: "Free zone", mode: "exclude" as const },
  ]);
  return (
    <FilterBar
      chips={chips.length ? chips.map((c) => <FilterChip key={c.id} label={c.label} value={c.value} mode={c.mode} onRemove={() => setChips((x) => x.filter((y) => y.id !== c.id))} />) : undefined}
      onClearAll={() => setChips([])}
    >
      <SearchInput label="Search companies" placeholder="Company or person" value={q} onChange={setQ} className="w-72 max-w-full" />
      <Button variant="secondary" size="sm" onClick={() => setChips((x) => (x.length ? x : [{ id: "e", label: "Emirate", value: "Dubai, Abu Dhabi", mode: "include" }]))}>
        Add example filter
      </Button>
    </FilterBar>
  );
}

function ToastDemo() {
  const { toast } = useToast();
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="secondary" onClick={() => toast({ title: "Saved 24 companies to Dubai logistics" })}>
        Show a success toast
      </Button>
      <Button variant="secondary" onClick={() => toast({ title: "Export ready", body: "The download starts in your browser.", tone: "info" })}>
        Show an info toast
      </Button>
    </div>
  );
}

function OverlayDemo() {
  const [dialog, setDialog] = useState(false);
  const [drawer, setDrawer] = useState(false);
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="secondary" onClick={() => setDialog(true)}>
        Rename list
      </Button>
      <Button variant="secondary" onClick={() => setDrawer(true)}>
        Preview company
      </Button>
      <Dialog
        open={dialog}
        title="Rename list"
        description="Everyone in the workspace sees the new name."
        onClose={() => setDialog(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog(false)}>
              Cancel
            </Button>
            <Button onClick={() => setDialog(false)}>Save name</Button>
          </>
        }
      >
        <Field label="List name">
          <Input defaultValue="Dubai logistics" />
        </Field>
      </Dialog>
      <Drawer
        open={drawer}
        title="Example Trading LLC"
        onClose={() => setDrawer(false)}
        footer={
          <Button variant="secondary" onClick={() => setDrawer(false)}>
            <Icon icon={Trash2} /> Remove from list
          </Button>
        }
      >
        <DescriptionList
          items={[
            { term: "Emirate", value: "Dubai" },
            { term: "Jurisdiction", value: "Free zone" },
            { term: "Industry", value: "Logistics" },
          ]}
        />
        <p className="mt-4 text-xs text-muted">Specimen record.</p>
      </Drawer>
    </div>
  );
}
