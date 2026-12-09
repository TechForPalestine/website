# /membership "advocacy projects" link A/B test — implementation plan

Spec: none separate; this plan is the spec (agreed with the user in conversation on 2026-12-08).

**Goal:** A/B test, on `/membership` only, whether linking the words "advocacy projects" in the
hero sub-heading to `/projects` changes membership sign-ups, while the homepage hero photo
test (`homepage-hero-photo`) keeps running untouched.

- **A / `control`:** `/membership` exactly as today (`<strong>` text, no link).
- **B / `link`:** "advocacy projects" is an `<a href="/projects">` (same tab).

## Global Constraints

- GrowthBook feature key and experiment key: `membership-projects-link`. Variations, in order:
  `control`, `link`. 50/50 split. Hash attribute `id`.
- Plausible pageview custom property name: `projects_link`, value `control` or `link`. Only set
  when the visitor is actually bucketed (GrowthBook `source === "experiment"`); otherwise no
  property and no click tracking.
- Plausible click event name: `Membership Projects Link Click` (no props of its own; the
  `projects_link` custom property is attached automatically by `Layout.astro`).
- Assignment mirrors the hero photo test exactly: `getEnv("PUBLIC_GROWTHBOOK_CLIENT_KEY")` →
  `loadFeaturePayload` → `requestAssignmentId` (src/lib/visitorAssignment.ts) →
  `evalServerFeature`. Any failure (no key, no payload, no id, throw) returns `null` and the page
  shows control. Errors logged with `console.error("Membership projects link assignment failed", error)`.
- Do NOT modify the hero photo test files (`src/utils/heroPhotoExperiment.ts`,
  `src/lib/heroPhotoAssignment.ts`, `src/pages/index.astro`) — that test is live.
- Do NOT change `/membership-new` behaviour: `MembershipMain` without the new prop renders
  exactly as today.
- CSP: no inline `style=""` attributes; scripts as Astro processed `<script>` (bundled), not `is:inline`.
- Link classes for variant B (Tailwind literal, so the content scan finds them):
  `font-bold text-[#157A3E] underline decoration-[#157A3E]/40 underline-offset-4 hover:decoration-[#157A3E]`
  plus attribute `data-projects-link`.
- Tests: Vitest, colocated `*.test.ts`. Run `pnpm test` (and `pnpm lint` on touched files).
  Do not run `pnpm build`, `pnpm dev`, or `pnpm format` on the whole repo.
- Commits: conventional format, e.g. `feat(membership): ...`. No Co-Authored-By lines.

## Task 1: Experiment module (pure logic + click tracking)

Create `src/utils/membershipLinkExperiment.ts` and `src/utils/membershipLinkExperiment.test.ts`,
modelled on `src/utils/heroPhotoExperiment.ts` and its test.

Exports:

```ts
export const MEMBERSHIP_LINK_EXPERIMENT = "membership-projects-link";
export type MembershipLinkVariant = "control" | "link";
export const PROJECTS_LINK_CLICK_EVENT = "Membership Projects Link Click";
export const PROJECTS_LINK_SELECTOR = "a[data-projects-link]";

export interface FeatureOutcome {
  value: unknown;
  source: string;
}
/** Variant when GrowthBook bucketed the visitor (source "experiment") and the value is known; else null. */
export function variantFromFeature(outcome: FeatureOutcome): MembershipLinkVariant | null;

export interface TrackProjectsLinkOptions {
  track?: (name: string) => void; // default: window.plausible?.(name)
  doc?: Pick<Document, "addEventListener">; // default: document
}
/** Delegated click + auxclick listener on the document; fires PROJECTS_LINK_CLICK_EVENT once per
 * left click or middle-click (auxclick button 1) whose target is inside PROJECTS_LINK_SELECTOR.
 * Right-clicks (auxclick button 2) and clicks elsewhere are ignored; targets without closest()
 * (null, {}) must not throw. */
export function trackProjectsLink(options?: TrackProjectsLinkOptions): void;
```

Tests (write first, see them fail, then implement):

- `variantFromFeature` returns `control` / `link` for source `experiment`; null for sources
  `force`, `defaultValue`, `unknownFeature`; null for unknown value `"other"`.
- `trackProjectsLink`: tracks a click on the link once with exactly `"Membership Projects Link Click"`;
  tracks a click on an element inside the link; counts middle-click, ignores right-click;
  ignores clicks not inside the selector; `{}` and `null` targets do not throw and do not track.
  Use the same fake-doc / fake-`closest` pattern as `heroPhotoExperiment.test.ts` (fake `closest`
  returns the link only for the exact `PROJECTS_LINK_SELECTOR` string).

## Task 2: Server-side assignment

Create `src/lib/membershipLinkAssignment.ts`, `src/lib/membershipLinkAssignment.test.ts` and
`src/lib/membershipLinkSplit.test.ts`, modelled on `src/lib/heroPhotoAssignment.ts`,
`heroPhotoAssignment.test.ts` and `heroPhotoSplit.test.ts`.

```ts
/** The variant GrowthBook assigns this visitor, or null when not in the test. `now` is for tests. */
export async function assignMembershipLink(
  request: Request,
  locals: unknown,
  now?: () => Date
): Promise<MembershipLinkVariant | null>;
```

Tests: same six cases as `heroPhotoAssignment.test.ts` (returns assigned variant and evaluates
`"membership-projects-link"` on the assignment id; null for non-experiment source; null without
client key and no eval; null when payload unavailable; null without assignment id and no eval;
null and logs `"Membership projects link assignment failed"` when eval throws).
Split test: real SDK, rule `{ key: "membership-projects-link", variations: ["control","link"],
weights: [0.5,0.5], coverage: 1, hashAttribute: "id" }`, 4000 random ids, every result source
`experiment`, each variant share between 0.47 and 0.53.
Also add a split-independence test in the same file: with a payload containing BOTH the
`homepage-hero-photo` rule (copy from `heroPhotoSplit.test.ts`) and this rule, for 4000 random ids,
the share of `link` among visitors with hero `control` is between 0.44 and 0.56 (assignments are
independent across the two tests).

## Task 3: Wire into /membership, docs

- `src/components/membership/MembershipMain.astro`: add optional prop
  `projectsLink?: boolean` (JSDoc: renders "advocacy projects" as a link to /projects, variant B
  of the membership-projects-link test). When true render
  `<a href="/projects" data-projects-link class="<link classes from Global Constraints>">advocacy projects</a>`
  in place of the `<strong>`; otherwise unchanged.
- `src/pages/membership.astro`: `const linkVariant = await assignMembershipLink(Astro.request, Astro.locals);`
  pass `analyticsProps={linkVariant ? { projects_link: linkVariant } : undefined}` to `Layout`,
  `projectsLink={linkVariant === "link"}` to `MembershipMain`. Add a processed `<script>` that
  imports `trackProjectsLink` and calls it only if `document.querySelector(PROJECTS_LINK_SELECTOR)`
  exists (so control visitors and unbucketed visitors track nothing).
- `src/middleware/cache-control.ts`: extend the existing comment to also name the /membership
  projects link test (`src/lib/membershipLinkAssignment.ts`). No behaviour change.
- `docs/ARCHITECTURE.md`: add a `## /membership projects link A/B test` section after the hero
  photo one, same style: key, variants, where assigned, Plausible property and event, falls
  back to control, independent of the hero test.
- `DEPLOYMENT.md` line about `NAV_ASSIGNMENT_SECRET` and the `docs/ENVIRONMENT.md` table row:
  say it keys the hero photo test and the /membership projects link test.
