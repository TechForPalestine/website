import { describe, expect, it } from "vitest";
import { evalServerFeature } from "./growthbookServer";

// No mocks: runs the real GrowthBook SDK to check the experiment rule shape splits evenly.
const heroFeature = {
  defaultValue: "control",
  rules: [
    {
      key: "homepage-hero-photo",
      variations: ["control", "speaker", "laptops", "stage"],
      weights: [0.25, 0.25, 0.25, 0.25],
      coverage: 1,
      hashAttribute: "id",
    },
  ],
};

const linkFeature = {
  defaultValue: "control",
  rules: [
    {
      key: "membership-projects-link",
      variations: ["control", "link"],
      weights: [0.5, 0.5],
      coverage: 1,
      hashAttribute: "id",
    },
  ],
};

const payload = {
  features: { "homepage-hero-photo": heroFeature, "membership-projects-link": linkFeature },
};

const TOTAL = 4000;

describe("membership-projects-link split", () => {
  it("buckets every visitor into the experiment, about half per variant", () => {
    const counts: Record<string, number> = {};
    for (let i = 0; i < TOTAL; i++) {
      const result = evalServerFeature(payload, "membership-projects-link", crypto.randomUUID());
      expect(result.source).toBe("experiment");
      const value = String(result.value);
      counts[value] = (counts[value] ?? 0) + 1;
    }
    expect(Object.keys(counts).sort()).toEqual(["control", "link"]);
    for (const count of Object.values(counts)) {
      expect(count / TOTAL).toBeGreaterThan(0.47);
      expect(count / TOTAL).toBeLessThan(0.53);
    }
  });

  it("assigns independently of the hero photo test", () => {
    let heroControl = 0;
    let heroControlLink = 0;
    for (let i = 0; i < TOTAL; i++) {
      const id = crypto.randomUUID();
      if (String(evalServerFeature(payload, "homepage-hero-photo", id).value) !== "control")
        continue;
      heroControl++;
      if (String(evalServerFeature(payload, "membership-projects-link", id).value) === "link") {
        heroControlLink++;
      }
    }
    expect(heroControlLink / heroControl).toBeGreaterThan(0.44);
    expect(heroControlLink / heroControl).toBeLessThan(0.56);
  });
});
