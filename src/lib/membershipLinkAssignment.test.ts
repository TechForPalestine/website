import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./growthbookServer", () => ({
  loadFeaturePayload: vi.fn(),
  evalServerFeature: vi.fn(),
}));
vi.mock("./visitorAssignment", () => ({
  requestAssignmentId: vi.fn(),
}));

const { loadFeaturePayload, evalServerFeature } = await import("./growthbookServer");
const { requestAssignmentId } = await import("./visitorAssignment");
const { assignMembershipLink } = await import("./membershipLinkAssignment");

describe("assignMembershipLink", () => {
  const locals = { runtime: { env: { PUBLIC_GROWTHBOOK_CLIENT_KEY: "sdk-test" } } };
  const req = () => new Request("https://techforpalestine.org/");

  beforeEach(() => {
    vi.mocked(loadFeaturePayload).mockResolvedValue({ features: {} });
    vi.mocked(requestAssignmentId).mockResolvedValue("visitor-id");
    vi.mocked(evalServerFeature).mockReturnValue({
      value: "link",
      source: "experiment",
    } as never);
  });
  afterEach(() => vi.clearAllMocks());

  it("returns the variant GrowthBook assigned, evaluated on the assignment id", async () => {
    expect(await assignMembershipLink(req(), locals)).toBe("link");
    expect(vi.mocked(evalServerFeature).mock.calls[0].slice(1)).toEqual([
      "membership-projects-link",
      "visitor-id",
    ]);
  });

  it("returns null when the result is not from the experiment", async () => {
    vi.mocked(evalServerFeature).mockReturnValue({ value: "link", source: "force" } as never);
    expect(await assignMembershipLink(req(), locals)).toBeNull();
  });

  it("returns null without a client key", async () => {
    expect(await assignMembershipLink(req(), {})).toBeNull();
    expect(evalServerFeature).not.toHaveBeenCalled();
  });

  it("returns null when the payload is unavailable", async () => {
    vi.mocked(loadFeaturePayload).mockResolvedValue(undefined);
    expect(await assignMembershipLink(req(), locals)).toBeNull();
  });

  it("returns null without an assignment id", async () => {
    vi.mocked(requestAssignmentId).mockResolvedValue(null);
    expect(await assignMembershipLink(req(), locals)).toBeNull();
    expect(evalServerFeature).not.toHaveBeenCalled();
  });

  it("returns null and logs when evaluation throws", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(evalServerFeature).mockImplementation(() => {
      throw new Error("boom");
    });
    expect(await assignMembershipLink(req(), locals)).toBeNull();
    expect(spy).toHaveBeenCalledWith(
      "Membership projects link assignment failed",
      expect.any(Error)
    );
    spy.mockRestore();
  });
});
