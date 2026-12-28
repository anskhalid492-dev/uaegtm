"use client";

// First-time setup v2: five steps, one at a time. Each Continue saves that step on the server
// (POST /api/app/actions), so a refresh or a new sign-in resumes where the person stopped, and Back
// keeps what was entered. Skip opens the app once a workspace exists; nothing saved is lost.

import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { act } from "@/components/app/act";
import { DoneTick, KeywordInput } from "@/components/onboarding/targeting";
import { Button, cx, Field, Icon, Input, Logo, Notice, Select } from "@/components/ui";
import { ALL_UAE } from "@/lib/account/preferences-shared";
import { APP_PALETTE as PALETTE } from "@/lib/design/approved-palette";
import { outfit } from "@/app/fonts";
import { Lattice, PanelSkyline } from "@/app/sign-in/auth-shell";
import { COMPANY_SIZES, INDUSTRIES } from "@/lib/workspaces/model";
import { COMPANY_ROLES, CONTACT_LEVELS } from "@/lib/workspaces/preferences-shared";

type Invite = { id: string; workspaceName: string; role: string };
/** owner: may set company details; canEdit: may set targeting preferences (owners and admins). */
type Ws = { id: string; name: string; website: string; industry: string; companySize: string; role: string; owner: boolean; canEdit: boolean };
type Option = { id: string; label: string };
type Res = { ok: boolean; error?: string; [k: string]: unknown };

const STEPS = ["Profile", "Workspace", "Target market", "Preferences", "Finish"];
const HEAD: { title: string; text: string }[] = [
  { title: "Your profile", text: "A few details for your account." },
  { title: "Set up your workspace", text: "Your company, so UAEGTM fits the way you work." },
  { title: "Choose your target market", text: "Where in the UAE you sell. You can change this later." },
  { title: "Your preferences", text: "Who you\u2019re looking for. None of this limits what you can search." },
  { title: "You\u2019re all set", text: "" },
];
const BUSINESS_TYPES: Option[] = INDUSTRIES.map((i) => ({ id: i, label: i }));
const shortDate = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dubai" }).format(new Date(iso));

export function OnboardingWizard({
  email,
  initial,
  workspace,
  trial,
  purchasedNeverExpire,
  invites,
  canCreate,
  emirates,
  terms,
}: {
  email: string;
  /** Set when this person hasn't accepted the current Terms and Privacy Policy yet (step 1 asks). */
  terms: { termsUrl: string; privacyUrl: string } | null;
  initial: { step: number; name: string; jobTitle: string; phone: string; companyRole: string; markets: string[]; businessTypes: string[]; contactLevels: string[]; keywords: string[] };
  workspace: Ws | null;
  trial: { credits: number; expiresAt: string | null } | null;
  /** From the current purchase policy, so the Finish step never promises more than it holds. */
  purchasedNeverExpire: boolean;
  invites: Invite[];
  canCreate: boolean;
  emirates: Option[];
}) {
  const router = useRouter();
  const [step, setStep] = useState(initial.step);
  const [reached, setReached] = useState(initial.step);
  const [name, setName] = useState(initial.name);
  const [jobTitle, setJobTitle] = useState(initial.jobTitle);
  const [phone, setPhone] = useState(initial.phone);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [ws, setWs] = useState<Ws | null>(workspace);
  const [draft, setDraft] = useState({ name: workspace?.name ?? "", website: workspace?.website ?? "", industry: workspace?.industry ?? "", companySize: workspace?.companySize ?? "" });
  const [companyRole, setCompanyRole] = useState(initial.companyRole);
  const [markets, setMarkets] = useState(initial.markets);
  const [businessTypes, setBusinessTypes] = useState(initial.businessTypes);
  const [contactLevels, setContactLevels] = useState(initial.contactLevels);
  const [keywords, setKeywords] = useState(initial.keywords);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  // With a pending invitation, joining is the default; creating another workspace is a deliberate choice.
  const [createInstead, setCreateInstead] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const readOnly = Boolean(ws && !ws.canEdit);
  const joined = Boolean(ws && !ws.owner);
  const canSkip = ws !== null && step < 5;

  const clear = (k: string) => setErrors((e) => (e[k] ? Object.fromEntries(Object.entries(e).filter(([x]) => x !== k)) : e));
  const go = (n: number) => {
    setError(null);
    setErrors({});
    setStep(n);
    setReached((r) => Math.max(r, n));
    // Move focus to the new step's heading for keyboard and screen-reader users.
    setTimeout(() => heading.current?.focus(), 0);
  };
  const run = async (key: string, fn: () => Promise<Res>, next: number | "home") => {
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
  const profileErrors = () => {
    const e: Record<string, string> = {};
    if (name.trim().length < 2 || name.trim().length > 80) e.name = "Enter your full name.";
    if (jobTitle.trim().length > 80) e.jobTitle = "Keep the job title under 80 characters.";
    if (phone.trim() && !/^\+?[0-9 ()-]{7,20}$/.test(phone.trim())) e.phone = "Enter a phone number like +971 50 123 4567, or leave it empty.";
    if (terms && !acceptTerms) e.terms = "Accept the Terms of Service and Privacy Policy to continue.";
    return e;
  };
  const saveProfile = () => act({ action: "onboarding.profile", fullName: name.trim(), jobTitle: jobTitle.trim(), phone: phone.trim(), acceptTerms: terms ? acceptTerms : undefined }) as Promise<Res>;
  const submitProfile = () => {
    const e = profileErrors();
    if (Object.keys(e).length) return setErrors(e);
    void run("1", saveProfile, 2);
  };

  // ---------- step 2 ----------
  const submitWorkspace = () => {
    const e: Record<string, string> = {};
    if (!joined) {
      const n = draft.name.trim();
      if (n.length < 2 || n.length > 80) e.wsName = "Enter a workspace name of 2 to 80 characters.";
      if (draft.website.trim() && !/^(https?:\/\/)?[^\s/]+\.[^\s]+$/i.test(draft.website.trim())) e.website = "Enter a website like company.ae, or leave it empty.";
      if (!draft.industry) e.industry = "Choose an industry.";
    }
    if (!companyRole) e.companyRole = "Choose your role in the company.";
    if (Object.keys(e).length) return setErrors(e);
    void run(
      "2",
      async () => {
        const r = (await act({ action: "onboarding.workspace", companyRole, workspace: joined ? null : { name: draft.name, website: draft.website, industry: draft.industry, companySize: draft.companySize, primaryUse: null } })) as Res;
        if (r.ok) {
          setWs((w) => w ?? { id: String(r.workspaceId), name: draft.name.trim(), website: draft.website, industry: draft.industry, companySize: draft.companySize, role: "Owner", owner: true, canEdit: true });
          // A new workspace may have received the free trial: reload the server data for the Finish step.
          if (r.created) router.refresh();
        }
        return r;
      },
      3,
    );
  };
  const join = (inv: Invite) =>
    void run(
      inv.id,
      async () => {
        const r = (await act({ action: "accept_invitation", invitationId: inv.id })) as Res;
        if (r.ok) setWs({ id: String(r.workspaceId), name: inv.workspaceName, website: "", industry: "", companySize: "", role: inv.role, owner: false, canEdit: inv.role === "Admin" });
        return r;
      },
      2,
    );

  // ---------- steps 3 and 4 ----------
  const submitMarket = () => {
    if (!readOnly && markets.length === 0) return setErrors({ markets: "Choose All UAE or at least one emirate." });
    void run("3", () => act({ action: "onboarding.market", targetEmirates: markets }) as Promise<Res>, 4);
  };
  const submitPreferences = () => void run("4", () => act({ action: "onboarding.preferences", businessTypes, contactLevels, keywords }) as Promise<Res>, 5);

  const skip = async () => {
    setError(null);
    setBusy("skip");
    // Keep what's on the first step: the name is needed to use the app.
    if (step === 1) {
      const e = profileErrors();
      if (Object.keys(e).length) {
        setBusy(null);
        return setErrors(e);
      }
      const p = await saveProfile();
      if (!p.ok) {
        setBusy(null);
        return setError(p.error ?? "Something went wrong. Try again.");
      }
    }
    const r = (await act({ action: "onboarding.skip" })) as Res;
    setBusy(null);
    if (!r.ok) return setError(r.error ?? "Something went wrong. Try again.");
    router.replace("/app");
    router.refresh();
  };

  const showWsForm = !joined && (ws || (canCreate && (invites.length === 0 || createInstead)));
  const head = HEAD[step - 1];
  const marketWords = markets.includes(ALL_UAE) ? "All UAE" : markets.length ? emirates.filter((e) => markets.includes(e.id)).map((e) => e.label).join(", ") : "Not chosen";

  return (
    <main className={cx(outfit.variable, "min-h-screen bg-white text-ink lg:grid lg:grid-cols-[minmax(340px,30%)_1fr]")} style={PALETTE}>
      {/* Brand rail: the sign-up panel's lattice and skyline, with the five steps. */}
      <aside className="relative isolate overflow-hidden bg-olive text-cream lg:sticky lg:top-0 lg:h-screen">
        <Lattice />
        <PanelSkyline />
        <div className="relative flex h-full flex-col px-5 pb-5 pt-5 sm:px-8 lg:px-10 lg:pb-[190px] lg:pt-9 xl:px-12">
          <Logo size={20} tone="dark" />
          <div className="mt-10 hidden lg:block">
            <p className={cx(DISPLAY, "text-[34px] leading-[1.05] xl:text-[40px]")}>Set up UAEGTM for the way you sell.</p>
            <p className="mt-3 max-w-[22rem] text-[14.5px] leading-6 text-sage/90">Five short steps. Your answers save as you go, and you can change them later in Settings.</p>
          </div>
          <div className="mt-5 lg:mt-12">
            <Progress step={step} reached={reached} onPick={(n) => n < step && go(n)} />
          </div>
        </div>
      </aside>

      {/* The step */}
      <section aria-labelledby="step-title" className="flex min-h-[calc(100vh-7rem)] flex-col lg:min-h-screen">
        <div className="flex items-center justify-between gap-4 px-5 pt-5 sm:px-10 lg:px-16 lg:pt-9 xl:px-24">
          <p className="text-[13px] font-medium text-muted">
            Step {step} of {STEPS.length}
            <span aria-hidden className="ml-3 inline-block h-1 w-24 overflow-hidden rounded-full bg-line align-middle sm:w-40">
              <span className="block h-full rounded-full bg-forest transition-[width] duration-300" style={{ width: `${(step / STEPS.length) * 100}%` }} />
            </span>
          </p>
          {canSkip && (
            <button type="button" onClick={() => void skip()} disabled={busy !== null} className="rounded-sm text-[13.5px] font-medium text-muted underline decoration-line-strong underline-offset-4 hover:text-ink hover:decoration-ink disabled:opacity-60">
              {busy === "skip" ? "Skipping…" : "Skip onboarding"}
            </button>
          )}
        </div>

        <div className="flex-1 px-5 pb-10 pt-8 sm:px-10 sm:pt-12 lg:px-16 lg:pt-[9vh] xl:px-24">
          <div className="max-w-[56rem]">
            {step < 5 ? (
              <div className="mb-8 sm:mb-10">
                <span aria-hidden className={cx(DISPLAY, "block text-[15px] tracking-normal text-forest")}>{String(step).padStart(2, "0")} / {String(STEPS.length).padStart(2, "0")}</span>
                <h1 id="step-title" ref={heading} tabIndex={-1} className={cx(DISPLAY, "mt-2 text-[32px] leading-[1.08] text-ink outline-none sm:text-[44px] xl:text-[52px]")}>
                  {head.title}
                </h1>
                <p className="mt-3 max-w-[40rem] text-[16px] leading-7 text-muted sm:text-[17px]">{step === 1 ? <>Signed in as <span className="font-medium text-ink">{email}</span>. {head.text}</> : head.text}</p>
              </div>
            ) : null}

            <div>
              {step === 1 && (
                <form
                  id="ob-step-1"
                  noValidate
                  className="space-y-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitProfile();
                  }}
                >
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Full name" error={errors.name} required>
                      <Input value={name} onChange={(e) => (setName(e.target.value), clear("name"))} autoComplete="name" maxLength={80} className={FIELD} />
                    </Field>
                    <Field label="Job title" optional error={errors.jobTitle}>
                      <Input value={jobTitle} onChange={(e) => (setJobTitle(e.target.value), clear("jobTitle"))} autoComplete="organization-title" maxLength={80} placeholder="e.g. Head of Sales" className={FIELD} />
                    </Field>
                  </div>
                  <Field label="Phone number" optional error={errors.phone} className="sm:max-w-[calc(50%-0.5rem)]">
                    <Input value={phone} onChange={(e) => (setPhone(e.target.value), clear("phone"))} type="tel" autoComplete="tel" inputMode="tel" maxLength={40} placeholder="+971 50 123 4567" className={FIELD} />
                  </Field>
                  {terms && (
                    <div className="rounded-lg border border-line bg-surface/60 px-4 py-3">
                      <label className="flex cursor-pointer items-start gap-2.5 text-[14px] leading-5">
                        <input
                          type="checkbox"
                          checked={acceptTerms}
                          onChange={(e) => (setAcceptTerms(e.target.checked), clear("terms"))}
                          aria-invalid={errors.terms ? true : undefined}
                          aria-describedby={errors.terms ? "ob-terms-error" : undefined}
                          className="mt-0.5 size-4 shrink-0 cursor-pointer accent-[var(--color-forest)]"
                        />
                        <span>
                          I agree to the{" "}
                          <a href={terms.termsUrl} target="_blank" rel="noopener" className="font-medium text-forest underline underline-offset-2">Terms of Service</a> and{" "}
                          <a href={terms.privacyUrl} target="_blank" rel="noopener" className="font-medium text-forest underline underline-offset-2">Privacy Policy</a>.
                        </span>
                      </label>
                      {errors.terms && <p id="ob-terms-error" className="mt-1.5 pl-[26px] text-[13px] font-medium text-danger">{errors.terms}</p>}
                    </div>
                  )}
                  {error && <Notice tone="error">{error}</Notice>}
                </form>
              )}

              {step === 2 && (
                <div className="space-y-4">
                  {joined && ws && (
                    <div className="flex items-center gap-3 rounded-lg border border-mint-line bg-mint px-4 py-3">
                      <DoneTick />
                      <p className="text-[14.5px]">
                        <span className="font-semibold">You&rsquo;re in {ws.name}</span> <span className="text-muted">as {ws.role.toLowerCase()}. The owner manages its company details.</span>
                      </p>
                    </div>
                  )}
                  {!ws && invites.length > 0 && (
                    <div>
                      <p className="mb-2 text-sm font-medium">You&rsquo;ve been invited</p>
                      <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line">
                        {invites.map((inv) => (
                          <li key={inv.id} className="flex items-center justify-between gap-3 px-4 py-3">
                            <span className="min-w-0">
                              <span className="block truncate font-semibold">{inv.workspaceName}</span>
                              <span className="text-sm text-muted">as {inv.role.toLowerCase()}</span>
                            </span>
                            <Button size="sm" busy={busy === inv.id} onClick={() => join(inv)}>
                              Join workspace
                            </Button>
                          </li>
                        ))}
                      </ul>
                      {canCreate && !createInstead && (
                        <button type="button" onClick={() => setCreateInstead(true)} className="mt-2 text-sm font-medium text-forest underline underline-offset-4">
                          Set up a new workspace instead
                        </button>
                      )}
                    </div>
                  )}
                  {showWsForm && (
                    <>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Workspace name" error={errors.wsName} required hint="Usually your company name.">
                          <Input value={draft.name} onChange={(e) => (setDraft({ ...draft, name: e.target.value }), clear("wsName"))} maxLength={80} autoComplete="organization" className={FIELD} />
                        </Field>
                        <Field label="Company website" optional error={errors.website}>
                          <Input value={draft.website} onChange={(e) => (setDraft({ ...draft, website: e.target.value }), clear("website"))} placeholder="company.ae" inputMode="url" autoComplete="url" maxLength={200} className={FIELD} />
                        </Field>
                        <Field label="Industry" error={errors.industry} required>
                          <Select value={draft.industry} onChange={(e) => (setDraft({ ...draft, industry: e.target.value }), clear("industry"))} className={FIELD}>
                            <option value="">Choose…</option>
                            {INDUSTRIES.map((i) => (
                              <option key={i}>{i}</option>
                            ))}
                          </Select>
                        </Field>
                        <Field label="Company size" optional>
                          <Select value={draft.companySize} onChange={(e) => setDraft({ ...draft, companySize: e.target.value })} className={FIELD}>
                            <option value="">Not specified</option>
                            {COMPANY_SIZES.map((s) => (
                              <option key={s} value={s}>
                                {s} employees
                              </option>
                            ))}
                          </Select>
                        </Field>
                      </div>
                    </>
                  )}
                  {(ws || showWsForm) && (
                    <Field label="Your role in the company" error={errors.companyRole} required className={showWsForm ? "sm:max-w-[calc(50%-0.5rem)]" : undefined}>
                      <Select value={companyRole} onChange={(e) => (setCompanyRole(e.target.value), clear("companyRole"))} className={FIELD}>
                        <option value="">Choose…</option>
                        {COMPANY_ROLES.map((r) => (
                          <option key={r}>{r}</option>
                        ))}
                      </Select>
                    </Field>
                  )}
                  {!ws && !canCreate && invites.length === 0 && (
                    <Notice tone="info" title="You need an invitation">
                      UAEGTM is in private beta. Ask your company&rsquo;s UAEGTM owner to invite {email}.
                    </Notice>
                  )}
                  {error && <Notice tone="error">{error}</Notice>}
                </div>
              )}

              {step === 3 && (
                <div className="space-y-4">
                  {readOnly && <ReadOnlyNote />}
                  <EmiratePicker value={markets} onChange={(v) => (setMarkets(v), setErrors({}))} emirates={emirates} disabled={readOnly} error={errors.markets} />
                  {error && <Notice tone="error">{error}</Notice>}
                </div>
              )}

              {step === 4 && (
                <div className="space-y-5">
                  {readOnly && <ReadOnlyNote />}
                  <ChipGroup label="Business types" hint="The categories you sell to" options={BUSINESS_TYPES} value={businessTypes} onChange={setBusinessTypes} disabled={readOnly} />
                  <ChipGroup label="Contact levels" hint="The job levels you want to reach" options={CONTACT_LEVELS} value={contactLevels} onChange={setContactLevels} disabled={readOnly} />
                  <div>
                    <label htmlFor="ob-keywords" className="block text-sm font-medium">
                      Keywords <span className="font-normal text-muted">(optional)</span>
                    </label>
                    <p className="mb-2 text-xs text-muted">Words that describe your customers. Press Enter to add.</p>
                    <KeywordInput inputId="ob-keywords" value={keywords} onChange={setKeywords} disabled={readOnly} />
                  </div>
                  {error && <Notice tone="error">{error}</Notice>}
                </div>
              )}

              {step === 5 && (
                <div>
                  <span aria-hidden className="grid size-14 place-items-center rounded-full bg-forest text-white">
                    <Icon icon={Check} className="h-7 w-7" />
                  </span>
                  <h1 id="step-title" ref={heading} tabIndex={-1} className={cx(DISPLAY, "mt-6 text-[36px] leading-[1.05] outline-none sm:text-[52px]")}>
                    You&rsquo;re all set!
                  </h1>
                  <p className="mt-3 text-[17px] text-muted">Your workspace is ready. Here&rsquo;s what you set up.</p>
                  <ul aria-label="Setup summary" className="mt-8 grid gap-px overflow-hidden rounded-xl border border-line bg-line text-[14.5px] sm:grid-cols-2">
                    <Row label="Account" value="Account configured" detail={name.trim() || email} />
                    <Row label="Workspace" value={`Workspace ready${ws ? `: ${ws.name}` : ""}`} detail={ws ? `You're ${/^[AEIOU]/.test(ws.role) ? "an" : "a"} ${ws.role.toLowerCase()}` : undefined} />
                    <Row label="Target market" value={marketWords} />
                    <Row label="Preferences" value={businessTypes.length + contactLevels.length + keywords.length ? [businessTypes.length && `${businessTypes.length} business type${businessTypes.length === 1 ? "" : "s"}`, contactLevels.length && `${contactLevels.length} contact level${contactLevels.length === 1 ? "" : "s"}`, keywords.length && `${keywords.length} keyword${keywords.length === 1 ? "" : "s"}`].filter(Boolean).join(", ") : "None set, you can add them in Settings"} />
                    {trial && <Row label="Credits" value={`${trial.credits.toLocaleString("en-US")} free introductory credits added`} detail={trial.expiresAt ? `Free trial started, ends ${shortDate(trial.expiresAt)}` : undefined} />}
                  </ul>
                  {trial && <p className="mt-3 text-[13px] text-muted">Unused trial credits expire when the trial ends.{purchasedNeverExpire ? " Credits you buy don\u2019t expire." : ""}</p>}
                  {error && <div className="mt-4"><Notice tone="error">{error}</Notice></div>}
                </div>
              )}
            </div>
          </div>
        </div>

            <Footer>
              {step === 1 && <Nav busy={busy} id="1" form="ob-step-1" />}
              {step === 2 && <Nav busy={busy} id="2" onBack={() => go(1)} onNext={ws || showWsForm ? submitWorkspace : undefined} />}
              {step === 3 && <Nav busy={busy} id="3" onBack={() => go(2)} onNext={submitMarket} />}
              {step === 4 && <Nav busy={busy} id="4" onBack={() => go(3)} onNext={submitPreferences} />}
              {step === 5 && (
                <Nav busy={busy} id="5" onBack={() => go(4)} backLabel="Back" onNext={() => void run("5", () => act({ action: "onboarding.complete" }) as Promise<Res>, "home")} nextLabel="Go to Dashboard" />
              )}
            </Footer>
      </section>
    </main>
  );
}

const DISPLAY = "font-[family-name:var(--font-outfit)] font-semibold tracking-[-0.03em]";
const FIELD = "h-12 rounded-lg px-3.5 text-[15.5px] placeholder:text-subtle focus:border-forest focus:outline-2 focus:outline-offset-0 focus:outline-forest/20";

const STEP_HINTS = ["Your name and role", "Your company", "Where you sell", "Who you look for", "Review and start"];

/** The five steps: a vertical list on the rail (large screens), one thin line on phones. Done steps reopen. */
function Progress({ step, reached, onPick }: { step: number; reached: number; onPick: (n: number) => void }) {
  return (
    <nav aria-label="Setup progress">
      <ol className="flex items-center lg:flex-col lg:items-stretch">
        {STEPS.map((label, i) => {
          const n = i + 1;
          const done = n < step || (n < reached && n !== step);
          const current = n === step;
          const last = i === STEPS.length - 1;
          const dot = (
            <span
              className={cx(
                "grid size-7 shrink-0 place-items-center rounded-full text-[12.5px] font-semibold tabular-nums lg:size-9 lg:text-[14px]",
                done ? "bg-cream text-olive" : current ? "bg-cream text-olive ring-4 ring-cream/20" : "border border-sage/45 text-sage/85",
              )}
            >
              {done ? <Icon icon={Check} className="h-4 w-4" /> : n}
            </span>
          );
          const text = (
            <span className="hidden min-w-0 text-left lg:block">
              <span className={cx("block whitespace-nowrap text-[14px] lg:text-[15.5px]", current ? "font-semibold text-cream" : done ? "text-cream" : "text-sage/85")}>{label}</span>
              <span className="hidden text-[13px] text-sage/80 lg:block">{STEP_HINTS[i]}</span>
            </span>
          );
          return (
            <li key={label} aria-current={current ? "step" : undefined} className={cx("relative flex min-w-0 items-center", !last && "flex-1 lg:pb-6", "lg:flex-none")}>
              {n < step ? (
                <button type="button" onClick={() => onPick(n)} className="flex items-center gap-3 rounded-md py-1 pr-1 text-left hover:[&_span.block:first-child]:underline">
                  {dot}
                  {text}
                  <span className="sr-only">(done, open this step again)</span>
                </button>
              ) : (
                <span className="flex items-center gap-3 py-1 pr-1">
                  {dot}
                  {text}
                  {current && <span className="sr-only">(current step)</span>}
                </span>
              )}
              {!last && <span aria-hidden className={cx("mx-2 h-px min-w-3 flex-1 lg:hidden", n < step ? "bg-cream" : "bg-sage/30")} />}
              {!last && <span aria-hidden className={cx("absolute bottom-0 left-[17px] top-[46px] hidden w-px lg:block", n < step ? "bg-cream/70" : "bg-sage/25")} />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function Footer({ children }: { children: React.ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 border-t border-line bg-white/95 px-5 py-4 backdrop-blur sm:px-10 lg:px-16 xl:px-24">
      <div className="max-w-[56rem]">{children}</div>
    </div>
  );
}

function Nav({ busy, id, onBack, onNext, form, nextLabel = "Continue", backLabel = "Back" }: { busy: string | null; id: string; onBack?: () => void; onNext?: () => void; form?: string; nextLabel?: string; backLabel?: string }) {
  return (
    <div className={cx("flex flex-col-reverse gap-2 sm:flex-row sm:items-center", onBack ? "sm:justify-between" : "sm:justify-end")}>
      {onBack && (
        <Button variant="quiet" className="h-12 justify-center px-3 text-muted hover:text-ink" onClick={onBack}>
          <Icon icon={ArrowLeft} />
          {backLabel}
        </Button>
      )}
      {(form || onNext) && (
        <Button type={form ? "submit" : "button"} form={form} className="h-12 w-full justify-center px-7 text-[15px] sm:w-auto sm:min-w-[11rem]" busy={busy === id} onClick={form ? undefined : onNext}>
          {nextLabel}
          <Icon icon={ArrowRight} />
        </Button>
      )}
    </div>
  );
}

/** All UAE, or one or more of the seven emirates, as a compact switch and a row of toggles. */
function EmiratePicker({ value, onChange, emirates, disabled, error }: { value: string[]; onChange: (v: string[]) => void; emirates: Option[]; disabled?: boolean; error?: string }) {
  const [mode, setMode] = useState<"all" | "some">(value.length && !value.includes(ALL_UAE) ? "some" : "all");
  const all = mode === "all" && value.includes(ALL_UAE);
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value.filter((x) => x !== ALL_UAE), id]);
  const opt = (on: boolean) => cx("relative flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-[5px] px-3 py-2 text-[14px] font-medium focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-forest", on ? "bg-white text-ink shadow-[0_1px_2px_rgb(48_52_45/0.12)] ring-1 ring-line" : "text-muted hover:text-ink");
  return (
    <fieldset disabled={disabled} aria-describedby={error ? "ob-market-error" : undefined} className="space-y-4">
      <legend className="sr-only">Target market</legend>
      <div className="flex gap-1 rounded-lg bg-surface p-1 sm:w-[24rem]">
        <label className={opt(all)}>
          <input type="radio" name="market-mode" checked={all} onChange={() => (setMode("all"), onChange([ALL_UAE]))} className="absolute inset-0 cursor-pointer appearance-none opacity-0" />
          All UAE
        </label>
        <label className={opt(mode === "some")}>
          <input type="radio" name="market-mode" checked={mode === "some"} onChange={() => (setMode("some"), onChange(value.filter((v) => v !== ALL_UAE)))} className="absolute inset-0 cursor-pointer appearance-none opacity-0" />
          Select emirates
        </label>
      </div>
      {mode === "some" ? (
        <fieldset>
          <legend className="mb-2 text-sm font-medium">
            Emirates <span className="font-normal text-muted">· {value.filter((v) => v !== ALL_UAE).length} of {emirates.length} selected</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {emirates.map((e) => (
              <Chip key={e.id} label={e.label} on={value.includes(e.id)} onToggle={() => toggle(e.id)} />
            ))}
          </div>
        </fieldset>
      ) : (
        <p className="text-[14px] text-muted">Searches start across all seven emirates. You can narrow any search later.</p>
      )}
      {error && (
        <p id="ob-market-error" className="text-[13px] font-medium text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}

function ChipGroup({ label, hint, options, value, onChange, disabled }: { label: string; hint: string; options: readonly Option[]; value: string[]; onChange: (v: string[]) => void; disabled?: boolean }) {
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  return (
    <fieldset disabled={disabled}>
      <legend className="text-sm font-medium">
        {label} <span className="font-normal text-muted">(optional){value.length ? ` · ${value.length} selected` : ""}</span>
      </legend>
      <p className="mb-2 text-xs text-muted">{hint}</p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <Chip key={o.id} label={o.label} on={value.includes(o.id)} onToggle={() => toggle(o.id)} small />
        ))}
      </div>
    </fieldset>
  );
}

/** A toggle shaped like a chip: a real checkbox inside, so it works with the keyboard and screen readers. */
function Chip({ label, on, onToggle, small }: { label: string; on: boolean; onToggle: () => void; small?: boolean }) {
  return (
    <label
      className={cx(
        "inline-flex cursor-pointer select-none items-center gap-2 rounded-md border text-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-forest",
        small ? "h-8 px-2.5 text-[13.5px]" : "h-9 px-3 text-[14px]",
        on ? "border-forest bg-mint font-medium" : "border-line-strong bg-white hover:border-ink",
      )}
    >
      <input type="checkbox" checked={on} onChange={onToggle} className="size-3.5 shrink-0 cursor-pointer accent-[var(--color-forest)]" />
      {label}
    </label>
  );
}

function Row({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <li className="bg-white px-5 py-4 odd:last:sm:col-span-2">
      <span className="text-[13px] text-muted">{label}</span>
      <span className="mt-1 block min-w-0">
        <span className="block text-[16px] font-medium">{value}</span>
        {detail && <span className="block text-[13px] text-muted">{detail}</span>}
      </span>
    </li>
  );
}

function ReadOnlyNote() {
  return <p className="rounded-lg border border-line bg-surface px-4 py-3 text-sm text-muted">Your workspace owner or an admin sets these. They don&rsquo;t limit what you can search.</p>;
}

