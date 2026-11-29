import { createHash } from "node:crypto";
import { reportError } from "../lib/report-error";

export const EO_MEMBERS_LIST_URL =
  "https://emailoctopus.com/api/1.6/lists/8adc2ed4-f798-11ef-b60f-115427c25a1c/contacts";

/** `[redacted]@domain` — the only form of an email address allowed in logs. */
export function redactEmail(email: string): string {
  return `[redacted]@${email.split("@")[1]}`;
}

export interface SubscribeMemberInput {
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly tag: string;
  readonly apiKey: string;
  /** Sentry context label reported when EmailOctopus answers with a non-2xx status. */
  readonly context: string;
}

/** EmailOctopus addresses an existing contact by the MD5 of its lowercased email. */
export function contactId(email: string): string {
  return createHash("md5").update(email.trim().toLowerCase()).digest("hex");
}

/**
 * Subscribes a contact to the members list. A contact who is already on the
 * list (EmailOctopus answers 409) is updated in place so they still get the
 * new tag; their subscription status is left alone, so someone who
 * unsubscribed stays unsubscribed. A non-2xx answer is reported and
 * swallowed; a network failure rejects so the caller decides how to report it.
 */
export async function subscribeMember({
  email,
  firstName,
  lastName,
  tag,
  apiKey,
  context,
}: SubscribeMemberInput): Promise<void> {
  const res = await fetch(EO_MEMBERS_LIST_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      api_key: apiKey,
      email_address: email,
      fields: { FirstName: firstName, LastName: lastName },
      tags: [tag],
      status: "SUBSCRIBED",
    }),
  });

  if (res.status === 409) {
    const update = await fetch(`${EO_MEMBERS_LIST_URL}/${contactId(email)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: apiKey,
        fields: { FirstName: firstName, LastName: lastName },
        tags: { [tag]: true },
      }),
    });
    if (!update.ok) {
      const data = await update.json().catch(() => ({}));
      reportError(new Error(`EmailOctopus update failed: ${update.status}`), {
        context,
        email: redactEmail(email),
        status: update.status,
        body: data,
      });
    }
    return;
  }

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    reportError(new Error(`EmailOctopus failed: ${res.status}`), {
      context,
      email: redactEmail(email),
      status: res.status,
      body: data,
    });
  }
}
