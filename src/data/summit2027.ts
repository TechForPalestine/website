// Tech for Palestine Summit 2027 (SF Bay Area). The event has its own site;
// this module only holds what techforpalestine.org needs to feature it: the
// Events dropdown, the footer, the /events spotlight and the homepage popup.
// Every surface hides itself once the event has ended.

export const summit = {
  name: "Tech for Palestine Summit",
  shortLabel: "Bay Area Summit · Jan 30",
  url: "https://summit.techforpalestine.org/",
  ticketsUrl: "https://tzkrti.com/en/events/5423",
  dateLabel: "Saturday, January 30, 2027",
  timeLabel: "9 AM–5 PM",
  place: "SF Bay Area",
  venue: "Computer History Museum, Mountain View",
  summary:
    "The biggest pro-Palestine event in the tech world is back. Join 800+ tech workers, founders, investors and activists for a day of talks, networking and community.",
  image: "/images/summit/computer-history-museum.webp",
  imageWidth: 760,
  imageHeight: 507,
  imageAlt: "The Computer History Museum in Mountain View, venue of the summit",
  // 5 PM Pacific on the day.
  endsAt: "2027-01-30T17:00:00-08:00",
} as const;

export const SUMMIT_ENDS_AT = Date.parse(summit.endsAt);

export function isSummitUpcoming(now: number = Date.now()): boolean {
  return now < SUMMIT_ENDS_AT;
}
