"use client";
/* eslint-disable @next/next/no-img-element -- private, authenticated images; next/image's optimiser would need a paid service on Workers */

// Five-step first-time setup. Each Continue saves that step on the server (POST /api/app/actions),
// so leaving and coming back resumes where the person stopped. Back keeps what was entered.
// Step 5 introduces Habibi with example prompts only: no AI request is made here.

import { ArrowLeft, ArrowRight, Check, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { act } from "@/components/app/act";
import { draftErrors, WorkspaceFields, type WorkspaceDraft } from "@/components/app/workspace-fields";
import { Button, cx, Field, Icon, Input, Notice } from "@/components/ui";
import { ALL_UAE, OBJECTIVES, type Objective } from "@/lib/account/preferences-shared";

type Invite = { id: string; workspaceName: string; role: string };
type Ws = { id: string; name: string; website: string; industry: string; companySize: string; role: string; canEdit: boolean };
type Option = { id: string; label: string };

const STEPS = ["About you", "Company", "Goals", "Markets", "Meet Habibi"];
const PROMPTS = ["Find CEOs in Dubai.", "Show me construction companies in Abu Dhabi.", "Find marketing managers in UAE.", "Find restaurants in Sharjah."];

export function OnboardingWizard({
  email,
  initial,
  workspace,
  invites,
  canCreate,
  emirates,
}: {
  email: string;
  initial: { step: number; name: string; jobTitle: string; hasAvatar: boolean; userId: string; objectives: Objective[]; targetEmirates: string[] };
  workspace: Ws | null;
  invites: Invite[];
  canCreate: boolean;
  emirates: Option[];
}) {
  const router = useRouter();
  const [step, setStep] = useState(initial.step);
  const [name, setName] = useState(initial.name);
  const [jobTitle, setJobTitle] = useState(initial.jobTitle);
  const [avatar, setAvatar] = useState<{ has: boolean; v: number }>({ has: initial.hasAvatar, v: 0 });
  const [ws, setWs] = useState<Ws | null>(workspace);
  const [draft, setDraft] = useState<WorkspaceDraft>({ name: workspace?.name ?? "", website: workspace?.website ?? "", industry: workspace?.industry ?? "", companySize: workspace?.companySize ?? "", primaryUse: "" });
  const [objectives, setObjectives] = useState<Objective[]>(initial.objectives);
  const [markets, setMarkets] = useState<string[]>(initial.targetEmirates);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  // With a pending invitation, joining is the default; creating another workspace is a deliberate choice.
  const [createInstead, setCreateInstead] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const go = (n: number) => {
    setError(null);
    setErrors({});
    setStep(n);
    // Move focus to the new step's heading for keyboard and screen-reader users.
    setTimeout(() => heading.current?.focus(), 0);
  };
  const run = async (key: string, fn: () => Promise<{ ok: boolean; error?: string }>, next: number | "home") => {
    setError(null);
    setBusy(key);
    const r = await fn();
    setBusy(null);
    if (!r.ok) return setError(r.error ?? "Something went wrong. Try again.");
    if (next === "home") {
      router.replace("/app");
      router.refresh();
    } else go(next);
  };

  // ---------- step 1 ----------
  const saveProfile = () => {
    const n = name.trim();
    if (n.length < 2 || n.length > 80) return setErrors({ name: "Enter your full name." });
    if (jobTitle.trim().length > 80) return setErrors({ jobTitle: "Keep the job title under 80 characters." });
    void run("1", () => act({ action: "onboarding.save", step: 1, fullName: n, jobTitle: jobTitle.trim() }) as Promise<{ ok: boolean; error?: string }>, 2);
  };
  const upload = async (file: File | null) => {
    if (!file) return;
    if (file.size > 1_000_000) return setErrors({ avatar: "Choose an image under 1 MB." });
    setBusy("avatar");
    setErrors({});
    const fd = new FormData();
    fd.set("kind", "avatar");
    fd.set("file", file);
    const res = await fetch("/api/app/images", { method: "POST", body: fd }).catch(() => null);
    setBusy(null);
    if (!res?.ok) return setErrors({ avatar: ((await res?.json().catch(() => null)) as { error?: string } | null)?.error ?? "Couldn't upload the photo. Try again." });
    setAvatar((a) => ({ has: true, v: a.v + 1 }));
  };

  // ---------- step 2 ----------
  const saveCompany = () => {
    if (ws && !ws.canEdit) return void run("2", () => act({ action: "onboarding.workspace" }) as Promise<{ ok: boolean; error?: string }>, 3);
    const e = draftErrors(draft, false);
    if (Object.keys(e).length) return setErrors(e as Record<string, string>);
    const body = { name: draft.name, website: draft.website, industry: draft.industry, companySize: draft.companySize, primaryUse: null };
    void run(
      "2",
      async () => {
        if (ws) {
          const u = await act({ action: "update_workspace", workspaceId: ws.id, workspace: body });
          if (!u.ok) return u;
          return act({ action: "onboarding.workspace" });
        }
        const r = await act({ action: "onboarding.workspace", workspace: body });
        if (r.ok) setWs({ id: String(r.workspaceId), name: draft.name, website: draft.website, industry: draft.industry, companySize: draft.companySize, role: "Owner", canEdit: true });
        return r;
      },
      3,
    );
  };
  const join = (inv: Invite) =>
    void run(
      inv.id,
      async () => {
        const r = await act({ action: "accept_invitation", invitationId: inv.id });
        if (!r.ok) return r;
        setWs({ id: String(r.workspaceId), name: inv.workspaceName, website: "", industry: "", companySize: "", role: inv.role, canEdit: false });
        return act({ action: "onboarding.workspace" });
      },
      3,
    );

  // ---------- steps 3 and 4 ----------
  const toggleObjective = (o: Objective) => setObjectives((s) => (s.includes(o) ? s.filter((x) => x !== o) : [...s, o]));
  // "All UAE" and single emirates exclude each other.
  const toggleMarket = (id: string) =>
    setMarkets((s) => (id === ALL_UAE ? (s.includes(ALL_UAE) ? [] : [ALL_UAE]) : s.includes(id) ? s.filter((x) => x !== id) : [...s.filter((x) => x !== ALL_UAE), id]));

  const titleFor = ["Tell us about yourself", "Where do you work?", "What are you looking to achieve?", "Where do you want to find businesses?", "Who are you looking for?"];
  const chip = (on: boolean) =>
    cx("inline-flex min-h-11 items-center gap-2 rounded-lg border px-3.5 text-[15px] font-medium transition-colors", on ? "border-brand-green bg-brand-green-tint text-[#0b5d2e]" : "border-line-strong bg-white hover:border-[#9aa39f]");

  return (
    <div className="mt-6">
      <ol aria-label="Setup progress" className="grid grid-cols-5 gap-1.5">
        {STEPS.map((label, i) => {
          const n = i + 1;
          return (
            <li key={label} aria-current={n === step ? "step" : undefined} className="min-w-0">
              <span className={cx("block h-1.5 rounded-full", n < step ? "bg-brand-green" : n === step ? "bg-brand-green/70" : "bg-line")} />
              <span className={cx("mt-1.5 block truncate text-xs", n === step ? "font-semibold text-ink" : "text-muted")}>
                <span className="sr-only">{n < step ? "Done: " : n === step ? "Current: " : ""}</span>
                {label}
              </span>
            </li>
          );
        })}
      </ol>

      <section aria-labelledby="step-title" className="mt-6 rounded-xl border border-line bg-white p-5 shadow-[0_18px_40px_-30px_rgb(23_23_23/0.35)] sm:p-8">
        <p className="text-xs font-semibold text-muted">
          Step {step} of {STEPS.length}
        </p>
        <h1 id="step-title" ref={heading} tabIndex={-1} className="mt-1 text-[24px] font-semibold tracking-tight outline-none sm:text-[28px]">
          {titleFor[step - 1]}
        </h1>

        <div className="mt-6">
          {step === 1 && (
            <form
              noValidate
              className="space-y-5"
              onSubmit={(e) => {
                e.preventDefault();
                saveProfile();
              }}
            >
              <div className="flex items-center gap-4">
                <span className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full bg-brand-green-tint text-xl font-semibold text-brand-green">
                  {avatar.has ? <img src={`/api/app/images/avatar/${initial.userId}?v=${avatar.v}`} alt="Your profile photo" className="h-full w-full object-cover" /> : (name.trim()[0] ?? "?").toUpperCase()}
                </span>
                <div>
                  <input ref={fileRef} id="avatar-file" type="file" aria-label="Profile photo" tabIndex={-1} accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => void upload(e.target.files?.[0] ?? null)} />
                  <Button type="button" variant="secondary" size="sm" busy={busy === "avatar"} onClick={() => fileRef.current?.click()}>
                    {avatar.has ? "Change photo" : "Add a photo"}
                  </Button>
                  <p className="mt-1 text-xs text-muted">Optional. PNG, JPEG or WebP, up to 1 MB.</p>
                  {errors.avatar && <p className="mt-1 text-xs font-medium text-danger">{errors.avatar}</p>}
                </div>
              </div>
              <Field label="Full name" error={errors.name} required>
                <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} />
              </Field>
              <Field label="Job title" optional error={errors.jobTitle}>
                <Input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} autoComplete="organization-title" maxLength={80} placeholder="e.g. Head of Sales" />
              </Field>
              <p className="text-xs text-muted">Signed in as {email}.</p>
              {error && <Notice tone="error">{error}</Notice>}
              <div className="flex justify-end">
                <Button type="submit" busy={busy === "1"}>
                  Continue
                  <Icon icon={ArrowRight} />
                </Button>
              </div>
            </form>
          )}

          {step === 2 && (
            <div className="space-y-5">
              {ws && !ws.canEdit ? (
                <div className="rounded-lg border border-line bg-surface px-4 py-3.5">
                  <p className="font-semibold">You&rsquo;re joining {ws.name}</p>
                  <p className="mt-0.5 text-sm text-muted">As {ws.role.toLowerCase()}. The workspace owner manages its company details.</p>
                </div>
              ) : (
                <>
                  {!ws && invites.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-sm font-semibold">You&rsquo;ve been invited</p>
                      <ul className="space-y-2">
                        {invites.map((inv) => (
                          <li key={inv.id} className="flex items-center justify-between gap-3 rounded-lg border border-line px-4 py-3">
                            <span>
                              <span className="block font-semibold">{inv.workspaceName}</span>
                              <span className="text-sm text-muted">as {inv.role.toLowerCase()}</span>
                            </span>
                            <Button size="sm" busy={busy === inv.id} onClick={() => join(inv)}>
                              Join workspace
                            </Button>
                          </li>
                        ))}
                      </ul>
                      {canCreate && !createInstead && (
                        <button type="button" onClick={() => setCreateInstead(true)} className="pt-1 text-sm font-medium text-brand-green hover:underline">
                          Set up a new workspace instead
                        </button>
                      )}
                    </div>
                  )}
                  {(ws || (canCreate && (invites.length === 0 || createInstead))) && <WorkspaceFields value={draft} onChange={setDraft} errors={errors} askPrimaryUse={false} />}
                  {!ws && !canCreate && invites.length === 0 && (
                    <Notice tone="info" title="You need an invitation">
                      UAEGTM is in private beta. Ask your company&rsquo;s UAEGTM owner to invite {email}.
                    </Notice>
                  )}
                </>
              )}
              {error && <Notice tone="error">{error}</Notice>}
              <div className="flex items-center justify-between gap-3">
                <Button variant="quiet" onClick={() => go(1)}>
                  <Icon icon={ArrowLeft} />
                  Back
                </Button>
                {(ws || (canCreate && (invites.length === 0 || createInstead))) && (
                  <Button busy={busy === "2"} onClick={saveCompany}>
                    Continue
                    <Icon icon={ArrowRight} />
                  </Button>
                )}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6">
              <fieldset>
                <legend className="text-sm text-muted">Choose any that apply.</legend>
                <div className="mt-3 flex flex-wrap gap-2.5">
                  {(Object.entries(OBJECTIVES) as [Objective, string][]).map(([k, label]) => {
                    const on = objectives.includes(k);
                    return (
                      <label key={k} className={cx(chip(on), "cursor-pointer")}>
                        <input type="checkbox" className="sr-only" checked={on} onChange={() => toggleObjective(k)} />
                        {on && <Icon icon={Check} className="h-4 w-4 text-brand-green" />}
                        {label}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
              {error && <Notice tone="error">{error}</Notice>}
              <StepButtons
                onBack={() => go(2)}
                onSkip={() => void run("skip3", () => act({ action: "onboarding.save", step: 3, skip: true }) as Promise<{ ok: boolean; error?: string }>, 4)}
                onNext={() => void run("3", () => act({ action: "onboarding.save", step: 3, objectives }) as Promise<{ ok: boolean; error?: string }>, 4)}
                busy={busy}
                id="3"
              />
            </div>
          )}

          {step === 4 && (
            <div className="space-y-6">
              <fieldset>
                <legend className="text-sm text-muted">UAEGTM covers the UAE. This only shapes Habibi&rsquo;s suggestions; you can always search everywhere.</legend>
                <div className="mt-3 flex flex-wrap gap-2.5">
                  {[{ id: ALL_UAE, label: "All UAE" }, ...emirates].map((e) => {
                    const on = markets.includes(e.id);
                    return (
                      <label key={e.id} className={cx(chip(on), "cursor-pointer")}>
                        <input type="checkbox" className="sr-only" checked={on} onChange={() => toggleMarket(e.id)} />
                        {on && <Icon icon={Check} className="h-4 w-4 text-brand-green" />}
                        {e.label}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
              {error && <Notice tone="error">{error}</Notice>}
              <StepButtons
                onBack={() => go(3)}
                onSkip={() => void run("skip4", () => act({ action: "onboarding.save", step: 4, skip: true }) as Promise<{ ok: boolean; error?: string }>, 5)}
                onNext={() => void run("4", () => act({ action: "onboarding.save", step: 4, targetEmirates: markets }) as Promise<{ ok: boolean; error?: string }>, 5)}
                busy={busy}
                id="4"
              />
            </div>
          )}

          {step === 5 && (
            <div className="space-y-6">
              <div className="flex items-center gap-4">
                <img src="/home/habibi-hero.webp" alt="Habibi, your UAE sales research assistant" width={378} height={630} className="h-28 w-[68px] shrink-0 object-cover object-top" />
                <p className="text-[15px] text-ink">
                  Meet <strong>Habibi</strong>, your UAE sales research assistant. Describe the people or businesses you want in plain words, and Habibi sets up the search for you.
                </p>
              </div>
              <ul aria-label="Example requests" className="grid gap-2 sm:grid-cols-2">
                {PROMPTS.map((p) => (
                  <li key={p} className="flex items-center gap-2.5 rounded-lg border border-line bg-surface px-3.5 py-3 text-[14.5px]">
                    <Icon icon={Sparkles} className="h-4 w-4 shrink-0 text-brand-green" />
                    {p}
                  </li>
                ))}
              </ul>
              {error && <Notice tone="error">{error}</Notice>}
              <div className="flex items-center justify-between gap-3">
                <Button variant="quiet" onClick={() => go(4)}>
                  <Icon icon={ArrowLeft} />
                  Back
                </Button>
                <Button busy={busy === "5"} onClick={() => void run("5", () => act({ action: "onboarding.complete" }) as Promise<{ ok: boolean; error?: string }>, "home")}>
                  Finish setup
                  <Icon icon={ArrowRight} />
                </Button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function StepButtons({ onBack, onSkip, onNext, busy, id }: { onBack: () => void; onSkip: () => void; onNext: () => void; busy: string | null; id: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <Button variant="quiet" onClick={onBack}>
        <Icon icon={ArrowLeft} />
        Back
      </Button>
      <span className="flex items-center gap-2">
        <Button variant="secondary" busy={busy === `skip${id}`} onClick={onSkip}>
          Skip
        </Button>
        <Button busy={busy === id} onClick={onNext}>
          Continue
          <Icon icon={ArrowRight} />
        </Button>
      </span>
    </div>
  );
}
