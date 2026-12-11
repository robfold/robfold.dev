// Sentry error reporting for the robfold.dev Worker (CAP-1048).
// SENTRY_DSN is a Worker secret, not a var, because this repository is public.
// Without SENTRY_DSN the SDK stays off. Errors only: no traces.
// Subscriber e-mail addresses travel in form bodies and query strings, so events
// drop the request body, query string, cookies, headers, and user.
import * as Sentry from "@sentry/cloudflare";

export function scrubEvent(event) {
  if (!event || typeof event !== "object") return event;
  delete event.user;
  const request = event.request;
  if (request && typeof request === "object") {
    delete request.data;
    delete request.cookies;
    delete request.headers;
    delete request.query_string;
    if (typeof request.url === "string") {
      const q = request.url.indexOf("?");
      if (q !== -1) request.url = request.url.slice(0, q);
    }
  }
  return event;
}

export function sentryOptions(env) {
  return {
    dsn: env && env.SENTRY_DSN,
    environment: env && env.SENTRY_ENVIRONMENT === "staging" ? "staging" : "production",
    release: env && env.SENTRY_RELEASE,
    tracesSampleRate: 0,
    sendDefaultPii: false,
    beforeSend: scrubEvent,
    beforeBreadcrumb(breadcrumb) {
      if (breadcrumb && breadcrumb.data) delete breadcrumb.data;
      return breadcrumb;
    },
  };
}

export function withRobfoldSentry(handler) {
  return Sentry.withSentry(sentryOptions, handler);
}
