import { describe, expect, it, vi } from "vitest";
import {
  MEMBERSHIP_LINK_EXPERIMENT,
  PROJECTS_LINK_CLICK_EVENT,
  PROJECTS_LINK_SELECTOR,
  type MembershipLinkVariant,
  trackProjectsLink,
  variantFromFeature,
} from "./membershipLinkExperiment";

const VARIANTS: MembershipLinkVariant[] = ["control", "link"];

describe("constants", () => {
  it("uses the agreed names", () => {
    expect(MEMBERSHIP_LINK_EXPERIMENT).toBe("membership-projects-link");
    expect(PROJECTS_LINK_CLICK_EVENT).toBe("Membership Projects Link Click");
    expect(PROJECTS_LINK_SELECTOR).toBe("a[data-projects-link]");
  });
});

describe("variantFromFeature", () => {
  it.each(VARIANTS)("returns %s for an experiment result", (value) => {
    expect(variantFromFeature({ value, source: "experiment" })).toBe(value);
  });

  it.each(["force", "defaultValue", "unknownFeature"])("returns null for source %s", (source) => {
    expect(variantFromFeature({ value: "link", source })).toBeNull();
  });

  it("returns null for an unknown value", () => {
    expect(variantFromFeature({ value: "other", source: "experiment" })).toBeNull();
  });
});

describe("trackProjectsLink", () => {
  type Listener = (event: MouseEvent) => void;

  function setup() {
    const listeners = new Map<string, Listener[]>();
    const track = vi.fn();
    const doc = {
      addEventListener: (type: string, listener: Listener) => {
        listeners.set(type, [...(listeners.get(type) ?? []), listener]);
      },
    } as Pick<Document, "addEventListener">;
    trackProjectsLink({ track, doc });
    const fire = (type: string, target: unknown, button = 0) => {
      const event = { type, button, target } as unknown as MouseEvent;
      listeners.get(type)?.forEach((listener) => listener(event));
    };
    return { track, fire };
  }

  const link = {};
  const insideLink = {
    closest: (selector: string) => (selector === PROJECTS_LINK_SELECTOR ? link : null),
  };
  const elsewhere = { closest: () => null };

  it("tracks a click on the link once", () => {
    const { track, fire } = setup();
    fire("click", insideLink);
    expect(track).toHaveBeenCalledOnce();
    expect(track).toHaveBeenCalledWith("Membership Projects Link Click");
  });

  it("tracks a click on an element inside the link", () => {
    const { track, fire } = setup();
    fire("click", {
      closest: (selector: string) => (selector === PROJECTS_LINK_SELECTOR ? link : null),
    });
    expect(track).toHaveBeenCalledOnce();
  });

  it("counts middle-clicks but not right-clicks", () => {
    const { track, fire } = setup();
    fire("auxclick", insideLink, 2);
    expect(track).not.toHaveBeenCalled();
    fire("auxclick", insideLink, 1);
    expect(track).toHaveBeenCalledOnce();
  });

  it("ignores clicks not inside the link", () => {
    const { track, fire } = setup();
    fire("click", elsewhere);
    expect(track).not.toHaveBeenCalled();
  });

  it("ignores targets without closest", () => {
    const { track, fire } = setup();
    expect(() => fire("click", {})).not.toThrow();
    expect(() => fire("click", null)).not.toThrow();
    expect(track).not.toHaveBeenCalled();
  });
});
