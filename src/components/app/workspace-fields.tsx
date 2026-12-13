"use client";
// Workspace details used by onboarding, "New workspace" and workspace settings.
// Only the name (and, when creating, the main use) is required; optional fields never block.
import { Choice, Field, Input, Select } from "@/components/ui";
import { COMPANY_SIZES, INDUSTRIES, PRIMARY_USES, type PrimaryUse } from "@/lib/workspaces/model";

export type WorkspaceDraft = { name: string; website: string; industry: string; companySize: string; primaryUse: PrimaryUse | "" };
export const emptyDraft: WorkspaceDraft = { name: "", website: "", industry: "", companySize: "", primaryUse: "" };

export function WorkspaceFields({
  value,
  onChange,
  errors = {},
  askPrimaryUse = true,
}: {
  value: WorkspaceDraft;
  onChange: (v: WorkspaceDraft) => void;
  errors?: Partial<Record<keyof WorkspaceDraft, string>>;
  askPrimaryUse?: boolean;
}) {
  const set = <K extends keyof WorkspaceDraft>(k: K, v: WorkspaceDraft[K]) => onChange({ ...value, [k]: v });
  return (
    <div className="space-y-4">
      <Field label="Workspace name" hint="Usually your company or team name. You can change it later." error={errors.name} required>
        <Input value={value.name} onChange={(e) => set("name", e.target.value)} maxLength={80} autoComplete="organization" />
      </Field>
      <Field label="Website" optional error={errors.website}>
        <Input value={value.website} onChange={(e) => set("website", e.target.value)} placeholder="company.ae" inputMode="url" autoComplete="url" maxLength={200} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Industry" optional>
          <Select value={value.industry} onChange={(e) => set("industry", e.target.value)}>
            <option value="">Not specified</option>
            {INDUSTRIES.map((i) => (
              <option key={i}>{i}</option>
            ))}
          </Select>
        </Field>
        <Field label="Company size" optional>
          <Select value={value.companySize} onChange={(e) => set("companySize", e.target.value)}>
            <option value="">Not specified</option>
            {COMPANY_SIZES.map((s) => (
              <option key={s} value={s}>
                {s} people
              </option>
            ))}
          </Select>
        </Field>
      </div>
      {askPrimaryUse && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-ink">What will you mainly use UAEGTM for?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {(Object.entries(PRIMARY_USES) as [PrimaryUse, string][]).map(([k, label]) => (
              <Choice key={k} type="radio" name="primaryUse" label={label} checked={value.primaryUse === k} onChange={() => set("primaryUse", k)} />
            ))}
          </div>
          {errors.primaryUse && <p className="text-xs font-medium text-danger">{errors.primaryUse}</p>}
        </fieldset>
      )}
    </div>
  );
}

/** Client-side checks that mirror the server's, so people see problems before submitting. */
export function draftErrors(v: WorkspaceDraft, askPrimaryUse: boolean): Partial<Record<keyof WorkspaceDraft, string>> {
  const e: Partial<Record<keyof WorkspaceDraft, string>> = {};
  const n = v.name.trim();
  if (n.length < 2 || n.length > 80) e.name = "Enter a workspace name of 2 to 80 characters.";
  if (v.website.trim() && !/^(https?:\/\/)?[^\s/]+\.[^\s]+$/i.test(v.website.trim())) e.website = "Enter a website like company.ae, or leave it empty.";
  if (askPrimaryUse && !v.primaryUse) e.primaryUse = "Choose what you'll mainly use UAEGTM for.";
  return e;
}

export const draftBody = (v: WorkspaceDraft) => ({ name: v.name, website: v.website, industry: v.industry, companySize: v.companySize, primaryUse: v.primaryUse || null });
