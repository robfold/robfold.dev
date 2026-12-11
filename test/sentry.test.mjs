import { test } from "node:test";
import assert from "node:assert/strict";
import { scrubEvent, sentryOptions } from "../src/sentry.js";

test("scrubEvent drops subscriber e-mail from body, query, headers, and user", () => {
  const event = scrubEvent({
    user: { ip_address: "203.0.113.9", email: "reader@example.com" },
    request: {
      url: "https://robfold.dev/api/confirm?email=reader%40example.com&t=abc",
      query_string: "email=reader%40example.com&t=abc",
      data: "email=reader%40example.com&lang=en",
      cookies: { s: "1" },
      headers: { Cookie: "s=1", "User-Agent": "x" },
    },
  });
  assert.equal(event.user, undefined);
  assert.equal(event.request.url, "https://robfold.dev/api/confirm");
  assert.equal(event.request.query_string, undefined);
  assert.equal(event.request.data, undefined);
  assert.equal(event.request.cookies, undefined);
  assert.equal(event.request.headers, undefined);
  assert.doesNotMatch(JSON.stringify(event), /reader/);
});

test("sentryOptions is off without a DSN and never sends traces or default PII", () => {
  const off = sentryOptions({});
  assert.equal(off.dsn, undefined);
  const on = sentryOptions({ SENTRY_DSN: "https://k@o1.ingest.us.sentry.io/1" });
  assert.equal(on.dsn, "https://k@o1.ingest.us.sentry.io/1");
  assert.equal(on.tracesSampleRate, 0);
  assert.equal(on.sendDefaultPii, false);
});

test("sentryOptions tags staging only when the staging var says so", () => {
  assert.equal(sentryOptions({ SENTRY_ENVIRONMENT: "staging" }).environment, "staging");
  assert.equal(sentryOptions({ SENTRY_ENVIRONMENT: "other" }).environment, "production");
  assert.equal(sentryOptions({}).environment, "production");
});
