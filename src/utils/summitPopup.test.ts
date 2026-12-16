import { expect, test } from "vitest";
import { SUMMIT_ENDS_AT, isSummitUpcoming } from "../data/summit2027";
import { readSummitPopupState, shouldShowSummitPopup, writeSummitPopupState } from "./summitPopup";

const H = 3_600_000;

test("summit ends at 5 PM Pacific on January 30, 2027", () => {
  expect(SUMMIT_ENDS_AT).toBe(Date.parse("2027-01-31T01:00:00Z"));
  expect(isSummitUpcoming(SUMMIT_ENDS_AT - 1)).toBe(true);
  expect(isSummitUpcoming(SUMMIT_ENDS_AT)).toBe(false);
});

test("shows to visitors who have not dismissed it while the summit is upcoming", () => {
  expect(shouldShowSummitPopup(null, SUMMIT_ENDS_AT - 24 * H)).toBe(true);
});

test("never shows again once dismissed", () => {
  expect(shouldShowSummitPopup({ dismissedAt: 1 }, SUMMIT_ENDS_AT - 24 * H)).toBe(false);
});

test("never shows after the summit has ended", () => {
  expect(shouldShowSummitPopup(null, SUMMIT_ENDS_AT + H)).toBe(false);
});

test("corrupt or blocked storage reads as never dismissed", () => {
  expect(readSummitPopupState({ getItem: () => "{not json" })).toBeNull();
  expect(
    readSummitPopupState({
      getItem: () => {
        throw new Error("blocked");
      },
    })
  ).toBeNull();
  expect(() =>
    writeSummitPopupState(
      {
        setItem: () => {
          throw new Error("full");
        },
      },
      { dismissedAt: 1 }
    )
  ).not.toThrow();
});
