import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import MembershipCalculator from "./MembershipCalculator";
import QgivJoin from "./QgivJoin";
import { rememberTargetRole, tabStorage } from "../../utils/targetRole";
import { validateAboutYou, type AboutYouData } from "./aboutYou";
import {
  aboutYouHelper,
  MEMBER_BENEFITS,
  showCalculator,
  showDuesNote,
  SUPPORTING_BENEFITS,
  TIER_DESCRIPTIONS,
  type TierBenefit,
} from "./joinFlowContent";
import type { MembershipTier, QgivPrefill } from "./qgiv";

const CALENDLY_URL = "https://calendly.com/d/ctpm-sw2-yvc/t4p-intro-call";
const MEMBERSHIP_EMAIL = "membership@techforpalestine.org";

type StepId = "about-you" | "tier" | "payment";

const STEPS: { id: StepId; label: string }[] = [
  { id: "about-you", label: "About you" },
  { id: "tier", label: "Membership selection" },
  { id: "payment", label: "Payment" },
];

/** How long the "Continue" button shows its own spinner before the next step
 * is revealed. Without this floor the swap is instant and the button's
 * loading state never becomes visible. Mirrors QgivJoin's own
 * MIN_LOADING_DISPLAY_MS floor. */
const NEXT_BUTTON_LOADING_MS = 400;

interface JoinFlowProps {
  /** Locks the flow to one membership tier and skips the tier-selection step
   * — used on tier-specific pages (e.g. /supporting-member) where offering a
   * choice would just relitigate a decision the visitor already made by
   * being there. Omitted on /membership, which serves both tiers. */
  fixedTier?: MembershipTier;
  /** Hides the dues calculator on the payment step for every tier. Used on
   * /supporting-member. Without it the calculator still only shows for the
   * Member tier. */
  hideCalculator?: boolean;
  /** When set, the payment step shows an "I want to make a one-time donation" link to this
   * address under its step header, for visitors who came to give once rather than join.
   * Used on /supporting-member (→ /donate). */
  oneTimeDonationHref?: string;
  /** Uses the design system's ts-* typography scale (Fraunces/Outfit) instead
   * of plain Tailwind sizes — only correct where `design-system.css` is
   * loaded (HomeLayout, i.e. /membership-new). The legacy /membership page
   * uses the default plain-Tailwind rendering, since that CSS file isn't
   * available there. */
  designSystem?: boolean;
}

interface StyleSet {
  stepLabel: string;
  heading: string;
  fieldLabel: string;
  input: string;
  button: string;
  helper: string;
  link: string;
  tierIntro: string;
  tierTitle: string;
  tierDescription: string;
  tierBenefit: string;
  tierNote: string;
  backLink: string;
}

function getStyles(designSystem: boolean): StyleSet {
  if (designSystem) {
    return {
      stepLabel: "ts-overline text-[#157A3E]",
      heading: "ts-heading text-ink",
      fieldLabel: "ts-label text-ink",
      input: "ts-body text-ink",
      button: "ts-label rounded-pill",
      helper: "ts-body-small text-ink-secondary",
      link: "ts-body-small font-semibold text-[#157A3E]",
      tierIntro: "ts-body text-ink-secondary",
      tierTitle: "ts-body-large font-semibold text-ink",
      tierDescription: "ts-body-small font-semibold text-[#157A3E]",
      tierBenefit: "ts-body-small text-ink-secondary",
      tierNote: "ts-caption text-ink-secondary",
      backLink: "ts-body-small font-semibold text-ink-secondary hover:text-ink",
    };
  }
  return {
    stepLabel: "text-[11px] font-bold uppercase tracking-[0.12em] text-[#157A3E]",
    heading: "text-2xl font-extrabold text-ink",
    fieldLabel: "text-sm font-semibold text-ink",
    input: "text-[15px] text-ink",
    button: "text-[15px] font-bold rounded-full",
    helper: "text-[13px] leading-relaxed text-ink-secondary",
    link: "text-[13px] font-bold text-[#157A3E]",
    tierIntro: "text-[15px] leading-relaxed text-ink-secondary",
    tierTitle: "text-base font-bold text-ink",
    tierDescription: "text-[15px] font-semibold leading-relaxed text-[#157A3E]",
    tierBenefit: "text-[15px] text-ink-secondary",
    tierNote: "text-[13px] leading-relaxed text-ink-secondary",
    backLink: "text-sm font-semibold text-ink-secondary hover:text-ink",
  };
}

function splitName(name: string): { firstName: string; lastName: string } {
  const [firstName, ...rest] = name.trim().split(/\s+/);
  return { firstName: firstName ?? "", lastName: rest.join(" ") };
}

interface AboutYouFormProps {
  heading: string;
  helper: string;
  hasDuesNote: boolean;
  initialValues: AboutYouData | null;
  submitting: boolean;
  styles: StyleSet;
  onContinue: (data: AboutYouData) => void;
}

function AboutYouForm({
  heading,
  helper,
  hasDuesNote,
  initialValues,
  submitting,
  styles,
  onContinue,
}: AboutYouFormProps) {
  const [name, setName] = useState(initialValues?.name ?? "");
  const [email, setEmail] = useState(initialValues?.email ?? "");
  const [nameError, setNameError] = useState("");
  const [emailError, setEmailError] = useState("");
  const nameInputRef = useRef<HTMLInputElement>(null);

  // The "Become a Member" / "Become a Supporting Member" CTAs are all plain
  // `href="#join"` anchors, so the browser's own hash navigation is the
  // signal to focus the form — no click handler needed here. Checked on
  // mount too, for a visitor who lands directly on a #join URL.
  useEffect(() => {
    const focusIfJoin = () => {
      if (window.location.hash === "#join") nameInputRef.current?.focus();
    };
    focusIfJoin();
    window.addEventListener("hashchange", focusIfJoin);
    return () => window.removeEventListener("hashchange", focusIfJoin);
  }, []);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const { nameError: nextNameError, emailError: nextEmailError } = validateAboutYou(
      trimmedName,
      trimmedEmail
    );
    setNameError(nextNameError);
    setEmailError(nextEmailError);
    if (nextNameError || nextEmailError) return;
    onContinue({ name: trimmedName, email: trimmedEmail });
  }

  return (
    <form onSubmit={handleSubmit}>
      <h2 className={`mb-5 ${styles.heading}`}>{heading}</h2>

      <label htmlFor="join-name" className={`mb-1.5 block ${styles.fieldLabel}`}>
        Name
      </label>
      <input
        ref={nameInputRef}
        id="join-name"
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Your full name"
        autoComplete="name"
        disabled={submitting}
        className={`mb-1 w-full rounded-lg border border-ink-divider bg-white px-3.5 py-3 focus:border-[#157A3E] focus:outline-none focus:ring-1 focus:ring-[#157A3E] disabled:opacity-60 ${styles.input}`}
      />
      {nameError && <p className="mb-3 text-xs text-red-700">{nameError}</p>}
      {!nameError && <div className="mb-4" />}

      <label htmlFor="join-email" className={`mb-1.5 block ${styles.fieldLabel}`}>
        Email
      </label>
      <input
        id="join-email"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@example.com"
        autoComplete="email"
        disabled={submitting}
        className={`mb-1 w-full rounded-lg border border-ink-divider bg-white px-3.5 py-3 focus:border-[#157A3E] focus:outline-none focus:ring-1 focus:ring-[#157A3E] disabled:opacity-60 ${styles.input}`}
      />
      {emailError && <p className="mb-4 text-xs text-red-700">{emailError}</p>}
      {!emailError && <div className="mb-5" />}

      <button
        type="submit"
        disabled={submitting}
        className={`flex w-full items-center justify-center gap-2 bg-[#157A3E] px-5 py-3.5 text-white transition-colors hover:bg-[#0e5a2f] disabled:cursor-not-allowed disabled:opacity-70 ${styles.button}`}
      >
        {submitting && (
          <span
            className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
            aria-hidden="true"
          />
        )}
        {submitting ? "Loading…" : "Continue"}
      </button>

      <p className={`mt-3.5 ${styles.helper}`}>{helper}</p>
      <a
        href={CALENDLY_URL}
        target="_blank"
        rel="noopener noreferrer"
        className={`mt-3 inline-block ${styles.link}`}
      >
        Book an intro call →
      </a>
      {hasDuesNote && (
        <p className={`mt-4 ${styles.helper}`}>
          Member dues let us sustain projects and stay accountable to our community, not external
          funders. Dues are pay-what-you-want, but if you cannot pay dues, or are located in or a
          refugee from Palestine, please message{" "}
          <a
            href={`mailto:${MEMBERSHIP_EMAIL}`}
            className="font-bold text-[#157A3E] underline decoration-[#157A3E]/40 underline-offset-2 hover:decoration-[#157A3E]"
          >
            {MEMBERSHIP_EMAIL}
          </a>{" "}
          and we will send you a waiver.
        </p>
      )}
    </form>
  );
}

interface TierCardProps {
  tier: MembershipTier;
  title: ReactNode;
  description: string;
  benefits: readonly TierBenefit[];
  selected: boolean;
  styles: StyleSet;
  onSelect: () => void;
}

const WAIVER_CARD_ID = "cant-afford-dues";

/** Opens the page's "I can't afford dues" accordion and scrolls to it, without
 * selecting the tier card the link sits inside. */
function openWaiverCard(event: MouseEvent<HTMLAnchorElement>) {
  event.preventDefault();
  event.stopPropagation();
  const card = document.getElementById(WAIVER_CARD_ID);
  if (!card) return;
  // Clicking the card's own trigger (Accordion.astro) also closes the other dues cards.
  if (!card.hasAttribute("data-open")) {
    card.querySelector<HTMLButtonElement>("[data-accordion-trigger]")?.click();
  }
  card.scrollIntoView({ behavior: "smooth", block: "center" });
}

function TierCard({
  tier,
  title,
  description,
  benefits,
  selected,
  styles,
  onSelect,
}: TierCardProps) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`w-full rounded-lg border-2 p-5 text-left transition-colors ${
        selected
          ? "border-[#157A3E] bg-[#F0F7F2]"
          : "border-ink-divider bg-white hover:border-[#9BC2A9]"
      }`}
    >
      <div className="mb-2 flex items-center gap-2">
        <span
          aria-hidden="true"
          className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${
            selected ? "border-[#157A3E]" : "border-ink-divider"
          }`}
        >
          {selected && <span className="h-2 w-2 rounded-full bg-[#157A3E]" />}
        </span>
        <h3 className={styles.tierTitle}>{title}</h3>
      </div>
      <p className={`mb-3 ${styles.tierDescription}`}>{description}</p>
      <ul className="space-y-1.5">
        {benefits.map((benefit) => (
          <li key={benefit.text} className={`flex items-baseline gap-2 ${styles.tierBenefit}`}>
            {benefit.marker === "arrow" ? (
              <span aria-hidden="true" className="shrink-0 font-semibold text-[#157A3E]">
                ➜
              </span>
            ) : (
              <span
                aria-hidden="true"
                className="mt-1.5 block h-1 w-1 shrink-0 rounded-full bg-[#157A3E]"
              />
            )}
            {benefit.text}
          </li>
        ))}
      </ul>
      {tier === "member" && (
        <p className={`mt-3 ${styles.tierNote}`}>
          Note: Our member community is fully vetted. To keep everyone safe and make sure we share
          the same values, we do an identity and alignment check during onboarding.
        </p>
      )}
    </button>
  );
}

export default function JoinFlow({
  designSystem = false,
  fixedTier,
  hideCalculator,
  oneTimeDonationHref,
}: JoinFlowProps) {
  const styles = getStyles(designSystem);
  const steps = fixedTier ? STEPS.filter((s) => s.id !== "tier") : STEPS;
  const [step, setStep] = useState<StepId>("about-you");
  const [aboutYou, setAboutYou] = useState<AboutYouData | null>(null);
  const [tier, setTier] = useState<MembershipTier | null>(fixedTier ?? null);
  const [mountedTiers, setMountedTiers] = useState<MembershipTier[]>(fixedTier ? [fixedTier] : []);
  const [advancing, setAdvancing] = useState(false);

  // A role card on /volunteer links here with ?role=<id>. Remember it for the
  // tab so it still reaches the Hub invite if the visitor browses away and
  // comes back to /membership without the parameter (see utils/targetRole.ts).
  useEffect(() => {
    rememberTargetRole(window.location.search, tabStorage());
  }, []);

  const stepIndex = steps.findIndex((s) => s.id === step);

  function handleAboutYouContinue(data: AboutYouData) {
    setAboutYou(data);
    setAdvancing(true);
    window.setTimeout(() => {
      setStep(fixedTier ? "payment" : "tier");
      setAdvancing(false);
    }, NEXT_BUTTON_LOADING_MS);
  }

  function handleTierContinue() {
    if (!tier) return;
    setAdvancing(true);
    setMountedTiers((prev) => (prev.includes(tier) ? prev : [...prev, tier]));
    window.setTimeout(() => {
      setStep("payment");
      setAdvancing(false);
    }, NEXT_BUTTON_LOADING_MS);
  }

  const prefill: QgivPrefill | undefined = aboutYou
    ? { ...splitName(aboutYou.name), email: aboutYou.email }
    : undefined;

  return (
    <div className="rounded-[10px] border border-ink-divider bg-white p-7 shadow-sm">
      <p className={`mb-4 ${styles.stepLabel}`}>
        Step {stepIndex + 1} of {steps.length}: {steps[stepIndex]?.label}
      </p>

      {step === "payment" && oneTimeDonationHref && (
        <p className={`-mt-2 mb-4 ${styles.helper}`}>
          <a href={oneTimeDonationHref} className={styles.link}>
            I want to make a one-time donation
          </a>
        </p>
      )}

      {step === "about-you" && (
        <AboutYouForm
          heading={fixedTier === "supporting" ? "Become a Supporting Member" : "Become a Member"}
          helper={aboutYouHelper(fixedTier)}
          hasDuesNote={showDuesNote(fixedTier)}
          initialValues={aboutYou}
          submitting={advancing}
          styles={styles}
          onContinue={handleAboutYouContinue}
        />
      )}

      {!fixedTier && step === "tier" && (
        <div>
          <button
            type="button"
            onClick={() => setStep("about-you")}
            className={`mb-4 ${styles.backLink}`}
          >
            &larr; Back
          </button>
          <p className={`mb-4 ${styles.tierIntro}`}>
            Please select your preferred membership tier. You can change this later.
          </p>
          <div role="radiogroup" aria-label="Membership tier" className="space-y-3">
            <TierCard
              tier="member"
              title={
                <>
                  Member (Pay-what-you-can,{" "}
                  <a
                    href={`#${WAIVER_CARD_ID}`}
                    onClick={openWaiverCard}
                    className="underline underline-offset-2"
                  >
                    waivers available
                  </a>
                  )
                </>
              }
              description={TIER_DESCRIPTIONS.member}
              benefits={MEMBER_BENEFITS}
              selected={tier === "member"}
              styles={styles}
              onSelect={() => setTier("member")}
            />
            <TierCard
              tier="supporting"
              title="Supporting Member"
              description={TIER_DESCRIPTIONS.supporting}
              benefits={SUPPORTING_BENEFITS}
              selected={tier === "supporting"}
              styles={styles}
              onSelect={() => setTier("supporting")}
            />
          </div>
          <button
            type="button"
            onClick={handleTierContinue}
            disabled={!tier || advancing}
            className={`mt-5 flex w-full items-center justify-center gap-2 bg-[#157A3E] px-5 py-3.5 text-white transition-colors hover:bg-[#0e5a2f] disabled:cursor-not-allowed disabled:opacity-50 ${styles.button}`}
          >
            {advancing && (
              <span
                className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                aria-hidden="true"
              />
            )}
            {advancing ? "Loading…" : "Continue"}
          </button>
          <p className={`mt-3 ${styles.helper}`}>
            You&apos;ll be redirected to our secure payment partner to complete your membership.
          </p>
        </div>
      )}

      {step === "payment" && tier && (
        <div>
          {showCalculator(tier, hideCalculator ?? false) && (
            <div className="mb-5">
              <MembershipCalculator theme="green" designSystem={designSystem} />
            </div>
          )}
          {mountedTiers.map((mountedTier) => (
            <div key={mountedTier} className={tier === mountedTier ? "block" : "hidden"}>
              <QgivJoin tier={mountedTier} prefill={prefill} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
