"use client";

// First-time setup v2: five steps, one at a time. Each Continue saves that step on the server
// (POST /api/app/actions), so a refresh or a new sign-in resumes where the person stopped, and Back
// keeps what was entered. Skip opens the app once a workspace exists; nothing saved is lost.

import { ArrowLeft, ArrowRight, Building2, CalendarClock, Check, Coins, Tag, UserRound, Users, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { act } from "@/components/app/act";
import { SkylineScene } from "@/components/app/skyline-art";
import { DoneTick, KeywordInput, MarketPicker, MultiPick } from "@/components/onboarding/targeting";
import { Button, cx, Field, Icon, Input, Logo, Notice, Select } from "@/components/ui";
import { COMPANY_SIZES, INDUSTRIES } from "@/lib/workspaces/model";
import { COMPANY_ROLES, CONTACT_LEVELS } from "@/lib/workspaces/preferences-shared";

type Invite = { id: string; workspaceName: string; role: string };
/** owner: may set company details; canEdit: may set targeting preferences (owners and admins). */
type Ws = { id: string; name: string; website: string; industry: string; companySize: string; role: string; owner: boolean; canEdit: boolean };
type Option = { id: string; label: string };
type Res = { ok: boolean; error?: string; [k: string]: unknown };

const STEPS = ["Profile", "Workspace", "Target market", "Preferences", "Finish"];
const HEAD: { title: string; text: string }[] = [
  { title: "Your profile", text: "Let\u2019s set up your account with a few basic details." },
  { title: "Set up your workspace", text: "Tell us about your company so UAEGTM fits the way you work." },
  { title: "Choose your target market", text: "Select the UAE locations you want to focus on. You can change this later." },
  { title: "Your preferences", text: "Tell us who you\u2019re looking for. You can still search everything." },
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
}: {
  email: string;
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
    return e;
  };
  const saveProfile = () => act({ action: "onboarding.profile", fullName: name.trim(), jobTitle: jobTitle.trim(), phone: phone.trim() }) as Promise<Res>;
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

  return (
    <main className="min-h-screen bg-surface px-4 py-5 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-5xl">
        <header className="flex items-center justify-between gap-4">
          <Logo size={20} />
          {canSkip && (
            <button type="button" onClick={() => void skip()} disabled={busy !== null} className="text-sm font-medium text-ink underline underline-offset-4 hover:text-forest disabled:opacity-60">
              {busy === "skip" ? "Skipping…" : "Skip onboarding"}
            </button>
          )}
        </header>

        <Progress step={step} reached={reached} onPick={(n) => n < step && go(n)} />

        <section aria-labelledby="step-title" className="mt-5 overflow-hidden rounded-xl border border-line bg-white shadow-[0_18px_40px_-34px_rgb(23_23_23/0.4)]">
          <div className="grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            {/* Left: step intro over a quiet skyline */}
            <div className={cx("relative flex flex-col overflow-hidden bg-mint/60 px-6 pb-28 pt-6 sm:px-8 sm:pt-8 lg:min-h-[420px]", step === 5 && "items-center text-center lg:justify-center")}>
              {step < 5 ? (
                <>
                  <span className="self-start rounded-md bg-mint px-2 py-1 text-xs font-semibold text-forest ring-1 ring-mint-line">
                    Step {step} of {STEPS.length}
                  </span>
                  <h1 id="step-title" ref={heading} tabIndex={-1} className="mt-3 text-[26px] font-bold leading-tight tracking-tight outline-none sm:text-[30px]">
                    {head.title}
                  </h1>
                  <p className="mt-2 max-w-sm text-[15px] text-muted">{head.text}</p>
                  {step === 1 && (
                    <ul className="mt-6 space-y-2.5 text-[14.5px]">
                      {["Personalize your workspace", "Keep your account secure", "Get a tailored experience"].map((t) => (
                        <li key={t} className="flex items-center gap-2.5">
                          <DoneTick />
                          {t}
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              ) : (
                <>
                  <span aria-hidden className="grid h-16 w-16 place-items-center rounded-full bg-mint ring-1 ring-mint-line">
                    <Icon icon={Check} className="h-8 w-8 text-forest" />
                  </span>
                  <h1 id="step-title" ref={heading} tabIndex={-1} className="mt-4 text-[28px] font-bold tracking-tight outline-none sm:text-[32px]">
                    You&rsquo;re all set!
                  </h1>
                  <p className="mt-2 max-w-sm text-[15px] text-muted">Your workspace is ready. Start finding companies, people and local businesses across the UAE.</p>
                </>
              )}
              <SkylineScene className="absolute inset-x-0 bottom-0 h-24 w-full text-forest/70" />
            </div>

            {/* Right: the step's form */}
            <div className="px-5 py-6 sm:px-8 sm:py-8">
              {step === 1 && (
                <form
                  noValidate
                  className="space-y-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitProfile();
                  }}
                >
                  <Field label="Full name" error={errors.name} required>
                    <Input value={name} onChange={(e) => (setName(e.target.value), clear("name"))} autoComplete="name" maxLength={80} />
                  </Field>
                  <Field label="Work email" hint="This is the email you sign in with.">
                    <Input value={email} readOnly aria-readonly className="bg-surface text-muted" />
                  </Field>
                  <Field label="Job title" optional error={errors.jobTitle}>
                    <Input value={jobTitle} onChange={(e) => (setJobTitle(e.target.value), clear("jobTitle"))} autoComplete="organization-title" maxLength={80} placeholder="e.g. Head of Sales" />
                  </Field>
                  <Field label="Phone number" optional error={errors.phone}>
                    <Input value={phone} onChange={(e) => (setPhone(e.target.value), clear("phone"))} type="tel" autoComplete="tel" inputMode="tel" maxLength={40} placeholder="+971 50 123 4567" />
                  </Field>
                  {error && <Notice tone="error">{error}</Notice>}
                  <Nav busy={busy} id="1" submit />
                </form>
              )}

              {step === 2 && (
                <div className="space-y-4">
                  {joined && ws && (
                    <div className="rounded-lg border border-mint-line bg-mint px-4 py-3.5">
                      <p className="font-semibold">You&rsquo;re in {ws.name}</p>
                      <p className="mt-0.5 text-sm text-muted">As {ws.role.toLowerCase()}. The workspace owner manages its company details.</p>
                    </div>
                  )}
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
                        <button type="button" onClick={() => setCreateInstead(true)} className="pt-1 text-sm font-medium text-forest hover:underline">
                          Set up a new workspace instead
                        </button>
                      )}
                    </div>
                  )}
                  {showWsForm && (
                    <>
                      <Field label="Workspace name" error={errors.wsName} required>
                        <Input value={draft.name} onChange={(e) => (setDraft({ ...draft, name: e.target.value }), clear("wsName"))} maxLength={80} autoComplete="organization" />
                      </Field>
                      <Field label="Company website" optional error={errors.website}>
                        <Input value={draft.website} onChange={(e) => (setDraft({ ...draft, website: e.target.value }), clear("website"))} placeholder="https://company.ae" inputMode="url" autoComplete="url" maxLength={200} />
                      </Field>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Industry" error={errors.industry} required>
                          <Select value={draft.industry} onChange={(e) => (setDraft({ ...draft, industry: e.target.value }), clear("industry"))}>
                            <option value="">Choose…</option>
                            {INDUSTRIES.map((i) => (
                              <option key={i}>{i}</option>
                            ))}
                          </Select>
                        </Field>
                        <Field label="Company size" optional>
                          <Select value={draft.companySize} onChange={(e) => setDraft({ ...draft, companySize: e.target.value })}>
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
                    <Field label="Your role in the company" error={errors.companyRole} required>
                      <Select value={companyRole} onChange={(e) => (setCompanyRole(e.target.value), clear("companyRole"))}>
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
                  <Nav busy={busy} id="2" onBack={() => go(1)} onNext={ws || showWsForm ? submitWorkspace : undefined} />
                </div>
              )}

              {step === 3 && (
                <div className="space-y-5">
                  {readOnly && <ReadOnlyNote />}
                  <MarketPicker value={markets} onChange={(v) => { setMarkets(v); setErrors({}); }} emirates={emirates} disabled={readOnly} error={errors.markets} />
                  {error && <Notice tone="error">{error}</Notice>}
                  <Nav busy={busy} id="3" onBack={() => go(2)} onNext={submitMarket} />
                </div>
              )}

              {step === 4 && (
                <div className="space-y-4">
                  {readOnly && <ReadOnlyNote />}
                  <div className="divide-y divide-line rounded-lg border border-line px-4">
                    <MultiPick icon={Building2} title="Business types" description="The business categories you work with" options={BUSINESS_TYPES} value={businessTypes} onChange={setBusinessTypes} disabled={readOnly} />
                    <MultiPick icon={Users} title="Contact levels" description="The job levels you want to find" options={CONTACT_LEVELS} value={contactLevels} onChange={setContactLevels} disabled={readOnly} />
                    <div className="py-4">
                      <div className="flex items-center gap-3.5">
                        <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-mint-line bg-mint text-forest">
                          <Icon icon={Tag} className="h-5 w-5" />
                        </span>
                        <span>
                          <label htmlFor="ob-keywords" className="block font-semibold">
                            Keywords <span className="font-normal text-muted">(optional)</span>
                          </label>
                          <span className="block text-sm text-muted">Words that describe your target customers. Press Enter to add.</span>
                        </span>
                      </div>
                      <div className="mt-3">
                        <KeywordInput inputId="ob-keywords" value={keywords} onChange={setKeywords} disabled={readOnly} />
                      </div>
                    </div>
                  </div>
                  {error && <Notice tone="error">{error}</Notice>}
                  <Nav busy={busy} id="4" onBack={() => go(3)} onNext={submitPreferences} />
                </div>
              )}

              {step === 5 && (
                <div className="space-y-5">
                  <ul aria-label="Setup summary" className="divide-y divide-line rounded-lg border border-line">
                    <Done icon={UserRound} text="Account configured" />
                    <Done icon={Building2} text={`Workspace ready${ws ? `: ${ws.name}` : ""}`} />
                    {trial && <Done icon={Coins} text={`${trial.credits.toLocaleString("en-US")} free introductory credits added`} />}
                    {trial?.expiresAt && <Done icon={CalendarClock} text={`Free trial started, ends ${shortDate(trial.expiresAt)}`} />}
                  </ul>
                  {trial && <p className="text-sm text-muted">Unused trial credits expire when the trial ends.{purchasedNeverExpire ? " Credits you buy don\u2019t expire." : ""}</p>}
                  {error && <Notice tone="error">{error}</Notice>}
                  <Button className="h-12 w-full text-base" busy={busy === "5"} onClick={() => void run("5", () => act({ action: "onboarding.complete" }) as Promise<Res>, "home")}>
                    Go to Dashboard
                    <Icon icon={ArrowRight} />
                  </Button>
                  <button type="button" onClick={() => go(4)} className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
                    <Icon icon={ArrowLeft} className="h-4 w-4" />
                    Back to preferences
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

/** Five steps: done ones show a tick and can be revisited; the current one is highlighted. */
function Progress({ step, reached, onPick }: { step: number; reached: number; onPick: (n: number) => void }) {
  return (
    <nav aria-label="Setup progress" className="mt-6">
      <ol className="flex items-center gap-1.5 sm:gap-2">
        {STEPS.map((label, i) => {
          const n = i + 1;
          const done = n < step || (n < reached && n !== step);
          const current = n === step;
          const dot = (
            <span className={cx("grid h-7 w-7 shrink-0 place-items-center rounded-full text-[13px] font-semibold", done ? "bg-forest text-white" : current ? "bg-forest text-white ring-4 ring-mint" : "border border-line-strong bg-white text-muted")}>
              {done ? <Icon icon={Check} className="h-4 w-4" /> : n}
            </span>
          );
          const text = <span className={cx("whitespace-nowrap text-[13.5px]", current ? "font-semibold text-ink" : "text-muted", !current && "hidden md:inline")}>{label}</span>;
          return (
            <li key={label} aria-current={current ? "step" : undefined} className={cx("flex min-w-0 items-center gap-2", i < STEPS.length - 1 && "flex-1")}>
              {n < step ? (
                <button type="button" onClick={() => onPick(n)} className="flex items-center gap-2 rounded-md">
                  {dot}
                  {text}
                  <span className="sr-only">(done, open this step again)</span>
                </button>
              ) : (
                <span className="flex items-center gap-2">
                  {dot}
                  {text}
                  {current && <span className="sr-only">(current step)</span>}
                </span>
              )}
              {i < STEPS.length - 1 && <span aria-hidden className={cx("h-px min-w-3 flex-1", n < step ? "bg-forest" : "bg-line-strong")} />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function Nav({ busy, id, onBack, onNext, submit }: { busy: string | null; id: string; onBack?: () => void; onNext?: () => void; submit?: boolean }) {
  return (
    <div className={cx("flex items-center gap-3 pt-2", onBack ? "justify-between" : "justify-end")}>
      {onBack && (
        <Button variant="secondary" className="h-11 px-4" onClick={onBack}>
          <Icon icon={ArrowLeft} />
          Back
        </Button>
      )}
      {(submit || onNext) && (
        <Button type={submit ? "submit" : "button"} className={cx("h-11 px-6", !onBack && "w-full sm:w-auto sm:min-w-[11rem]")} busy={busy === id} onClick={submit ? undefined : onNext}>
          Continue
          <Icon icon={ArrowRight} />
        </Button>
      )}
    </div>
  );
}

function ReadOnlyNote() {
  return <p className="rounded-lg border border-line bg-surface px-4 py-3 text-sm text-muted">Your workspace owner or an admin sets these. They don&rsquo;t limit what you can search.</p>;
}

function Done({ icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <li className="flex items-center gap-3 px-4 py-3.5 text-[15px] font-medium">
      <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-mint-line bg-mint text-forest">
        <Icon icon={icon} className="h-[18px] w-[18px]" />
      </span>
      <span className="flex-1">{text}</span>
      <DoneTick />
    </li>
  );
}
