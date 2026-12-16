// Pure decision logic for the homepage Summit 2027 popup. While the summit is
// upcoming it takes priority over the Wikipedia report popup (reportPopup.ts
// stands aside until it has been dismissed). Kept DOM-free so it runs under
// Vitest's node environment.

import { isSummitUpcoming } from "../data/summit2027";
import { type PopupState, parsePopupState } from "./challengePopup";

export const SUMMIT_STORAGE_KEY = "t4p-summit-2027-popup";
// Set on <html> and fired on window once the summit popup opens, so the other
// homepage popups can stand down for this page load.
export const SUMMIT_SHOWN_ATTRIBUTE = "data-summit-popup-shown";
export const SUMMIT_SHOWN_EVENT = "t4p:summit-popup-shown";

export type SummitPopupCta = "tickets" | "learn";
export type SummitDismissReason = "close" | "escape" | "backdrop" | SummitPopupCta;

export function readSummitPopupState(storage: Pick<Storage, "getItem"> | null): PopupState {
  try {
    return parsePopupState(storage?.getItem(SUMMIT_STORAGE_KEY) ?? null);
  } catch {
    return null;
  }
}

export function writeSummitPopupState(
  storage: Pick<Storage, "setItem"> | null,
  state: { dismissedAt: number }
): void {
  try {
    storage?.setItem(SUMMIT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage blocked or full: the popup still closes, it just won't be remembered.
  }
}

// Shown once per visitor, and only until the summit ends.
export function shouldShowSummitPopup(state: PopupState, now: number): boolean {
  return isSummitUpcoming(now) && state === null;
}
