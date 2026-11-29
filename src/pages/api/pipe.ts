import type { APIRoute } from "astro";
import * as Sentry from "@sentry/astro";
import { reportError } from "../../lib/report-error";
import { withOriginGuard, type OriginPolicy } from "../../utils/origin";

const PLAUSIBLE_API = "https://plausible.io/api/event";
const CONVERSION_EVENTS = new Set(["Monthly-donate", "One-time-donate", "Membership-complete"]);
const ORIGIN_POLICY: OriginPolicy = {
  allowedSuffixes: [".pages.dev"],
  allowMissingOrigin: true,
};

function parseEventName(body: string): string {
  try {
    const parsed = JSON.parse(body);
    return parsed.n || parsed.name || "unknown";
  } catch {
    return "unparseable";
  }
}

export const POST: APIRoute = withOriginGuard(
  ORIGIN_POLICY,
  async ({ request, locals }) => {
    const ctx = locals.runtime?.ctx;

    const headers = new Headers();
    const contentType = request.headers.get("content-type");
    if (contentType) {
      headers.set("content-type", contentType);
    }
    const userAgent = request.headers.get("user-agent");
    if (userAgent) {
      headers.set("user-agent", userAgent);
    }

    const forwardedFor = request.headers.get("cf-connecting-ip");
    if (forwardedFor) {
      headers.set("x-forwarded-for", forwardedFor);
    }

    const body = await request.text();
    const eventName = parseEventName(body);

    try {
      const response = await fetch(PLAUSIBLE_API, {
        method: "POST",
        headers,
        body,
      });

      const dropped = response.headers.get("x-plausible-dropped") === "1";
      const droppedConversion = dropped && CONVERSION_EVENTS.has(eventName);

      // Plausible routinely drops bot and excluded traffic, so a dropped
      // pageview is expected and reporting each one buried every other
      // Sentry issue (11k+ events). Only a lost conversion is worth an alert.
      if (droppedConversion) {
        reportError(new Error("Plausible dropped conversion"), {
          context: "pipe",
          eventName,
          status: response.status,
          hasIp: Boolean(forwardedFor),
          hasUserAgent: Boolean(userAgent),
        });

        const kv = locals.runtime?.env?.DROPPED_CONVERSIONS;
        if (kv && ctx) {
          const now = new Date();
          const date = now.toISOString().slice(0, 10);
          const time = now.toISOString().slice(11, 19).replace(/:/g, "-");
          const id = crypto.randomUUID().slice(0, 8);
          const key = `dropped:${date}:${time}:${id}`;

          let parsed: Record<string, unknown> = {};
          try {
            parsed = JSON.parse(body);
          } catch {}

          const value = JSON.stringify({
            eventName,
            timestamp: now.toISOString(),
            props: parsed.p ?? parsed.props ?? {},
            hasIp: Boolean(forwardedFor),
            hasUserAgent: Boolean(userAgent),
          });

          ctx.waitUntil(kv.put(key, value));
        }
      }

      // Read once: the body is a stream, so it cannot also be passed through below.
      let responseBody: string | null = null;
      if (!response.ok) {
        responseBody = await response.text();
        reportError(new Error(`Plausible rejected event: ${response.status}`), {
          context: "pipe",
          eventName,
          status: response.status,
          responseBody: responseBody.slice(0, 500),
          hasIp: Boolean(forwardedFor),
          hasUserAgent: Boolean(userAgent),
        });
      }

      const responseHeaders = new Headers({
        "Content-Type": response.headers.get("content-type") || "text/plain",
      });
      if (dropped) {
        responseHeaders.set("x-plausible-dropped", "1");
      }

      if (droppedConversion || !response.ok) {
        ctx?.waitUntil(Promise.resolve(Sentry.flush(2000)));
      }

      return new Response(responseBody ?? response.body, {
        status: response.status,
        headers: responseHeaders,
      });
    } catch (error) {
      reportError(error, {
        context: "pipe",
        eventName,
        hasIp: Boolean(forwardedFor),
        hasUserAgent: Boolean(userAgent),
      });

      ctx?.waitUntil(Promise.resolve(Sentry.flush(2000)));

      return new Response("", { status: 502 });
    }
  },
  { forbidden: () => new Response("Forbidden", { status: 403 }) }
);
