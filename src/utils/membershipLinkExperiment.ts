export const MEMBERSHIP_LINK_EXPERIMENT = "membership-projects-link";

export type MembershipLinkVariant = "control" | "link";

export const PROJECTS_LINK_CLICK_EVENT = "Membership Projects Link Click";
export const PROJECTS_LINK_SELECTOR = "a[data-projects-link]";

const VARIANTS: readonly MembershipLinkVariant[] = ["control", "link"];
const MIDDLE_BUTTON = 1;

export interface FeatureOutcome {
  value: unknown;
  source: string;
}

/** Variant when GrowthBook bucketed the visitor (source "experiment") and the value is known; else null. */
export function variantFromFeature({
  value,
  source,
}: FeatureOutcome): MembershipLinkVariant | null {
  if (source !== "experiment") return null;
  return VARIANTS.find((variant) => variant === value) ?? null;
}

export interface TrackProjectsLinkOptions {
  track?: (name: string) => void;
  doc?: Pick<Document, "addEventListener">;
}

const trackWithPlausible = (name: string): void => {
  window.plausible?.(name);
};

/**
 * Delegated click + auxclick listener on the document; fires PROJECTS_LINK_CLICK_EVENT once per
 * left click or middle-click whose target is inside PROJECTS_LINK_SELECTOR.
 */
export function trackProjectsLink(options: TrackProjectsLinkOptions = {}): void {
  const { track = trackWithPlausible, doc = document } = options;

  const onClick = (event: MouseEvent): void => {
    if (event.type === "auxclick" && event.button !== MIDDLE_BUTTON) return;
    const link = (event.target as Element | null)?.closest?.(PROJECTS_LINK_SELECTOR);
    if (link) track(PROJECTS_LINK_CLICK_EVENT);
  };
  doc.addEventListener("click", onClick);
  doc.addEventListener("auxclick", onClick);
}
