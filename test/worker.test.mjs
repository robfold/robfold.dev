import { test } from "node:test";
import assert from "node:assert/strict";
import worker, { CONFIRM_MAIL, RESEND_AFTER_MS, confirmUrl, forgetOldSends, linkToken, listUnsubscribeHeaders, tokenValid, unsubscribeUrl } from "../src/worker.js";

// In-memory stand-in for D1: the external boundary. Real D1 is checked live after deploy.
// It understands exactly the statements the Worker sends and fails on anything else.
function fakeDB() {
  const rows = new Map();
  const log = new Map();
  const result = (changes) => ({ success: true, meta: { changes } });
  return {
    rows,
    log,
    prepare(sql) {
      return {
        bind(...args) {
          return {
            async first() {
              if (sql === "SELECT created_at, confirmed_at FROM subscribers WHERE email = ?1") {
                const row = rows.get(args[0]);
                return row ? { created_at: row.created_at, confirmed_at: row.confirmed_at } : null;
              }
              throw new Error(`unexpected SQL: ${sql}`);
            },
            async run() {
              const row = rows.get(args[0]);
              if (sql.startsWith("INSERT INTO subscribers")) {
                const [email, lang, consent_version, created_at] = args;
                if (row) return result(0);
                rows.set(email, { email, lang, consent_version, created_at, confirmed_at: null });
                return result(1);
              }
              if (sql === "DELETE FROM subscribers WHERE email = ?1") return result(rows.delete(args[0]) ? 1 : 0);
              if (sql === "INSERT INTO confirm_log (address_hash, last_sent_at) VALUES (?1, ?2) ON CONFLICT(address_hash) DO UPDATE SET last_sent_at = excluded.last_sent_at WHERE confirm_log.last_sent_at < ?3") {
                const [hash, sentAt, cutoff] = args;
                if (log.has(hash) && !(log.get(hash) < cutoff)) return result(0);
                log.set(hash, sentAt);
                return result(1);
              }
              if (sql === "DELETE FROM confirm_log WHERE address_hash = ?1 AND last_sent_at = ?2") {
                if (log.get(args[0]) !== args[1]) return result(0);
                log.delete(args[0]);
                return result(1);
              }
              if (sql === "DELETE FROM confirm_log WHERE last_sent_at < ?1") {
                let n = 0;
                for (const [h, at] of [...log]) if (at < args[0]) n += log.delete(h) ? 1 : 0;
                return result(n);
              }
              if (sql === "UPDATE subscribers SET confirmed_at = COALESCE(confirmed_at, ?2) WHERE email = ?1 AND created_at = ?3") {
                if (!row || row.created_at !== args[2]) return result(0);
                row.confirmed_at ??= args[1];
                return result(1);
              }
              throw new Error(`unexpected SQL: ${sql}`);
            },
          };
        },
      };
    },
  };
}

// Stand-in for the Email Service binding: records each message, or fails like the real one when told to.
function fakeMail({ failWith = null } = {}) {
  const sent = [];
  return {
    sent,
    async send(message) {
      if (failWith) throw Object.assign(new Error("send failed"), { code: failWith });
      sent.push(message);
      return { messageId: `m${sent.length}` };
    },
  };
}

const SECRET = "test-secret-0123456789abcdef0123456789abcdef";

function env(db = fakeDB(), { limited = false, mail = fakeMail(), secret = SECRET } = {}) {
  return {
    DB: db,
    EMAIL: mail,
    SUBSCRIBE_SECRET: secret,
    FORM_LIMIT: { limit: async () => ({ success: !limited }) },
    ALLOWED_ORIGINS: "https://robfold.dev",
    ASSETS: { fetch: async () => new Response("page", { headers: { "Content-Type": "text/html" } }) },
  };
}

function post(path, fields, { origin = "https://robfold.dev" } = {}) {
  const headers = origin ? { Origin: origin } : {};
  return new Request(`https://robfold.dev${path}`, { method: "POST", headers, body: new URLSearchParams(fields) });
}

const ok = { email: "reader@example.com", consent: "yes", lang: "en", company: "" };

test("a valid subscription is stored once and redirects to the thank-you page", async () => {
  const e = env();
  const res = await worker.fetch(post("/api/subscribe", ok), e);
  assert.equal(res.status, 303);
  assert.equal(res.headers.get("Location"), "/subscribed/");
  assert.equal(e.DB.rows.size, 1);
  assert.equal(e.DB.rows.get("reader@example.com").lang, "en");
});

test("launch signups keep their one-time consent after confirmation and repeat posts", async () => {
  const e = env();
  const kit = { ...ok, consent_version: "kit-waitlist-1" };
  const res = await worker.fetch(post("/api/subscribe", kit), e);
  assert.equal(res.headers.get("Location"), "/subscribed/");
  const row = e.DB.rows.get(ok.email);
  assert.equal(row.consent_version, "kit-waitlist-1");
  assert.equal(row.confirmed_at, null);
  const url = new URL(await confirmUrl(e, ok.email, row.created_at, "en"));
  await worker.fetch(post("/api/confirm", { e: ok.email, t: url.searchParams.get("t") }), e);
  assert.ok(row.confirmed_at);
  await worker.fetch(post("/api/subscribe", ok), e);
  assert.equal(e.DB.rows.get(ok.email).consent_version, "kit-waitlist-1");
});

test("an existing general subscription keeps its consent when a launch form is posted", async () => {
  const e = env();
  await worker.fetch(post("/api/subscribe", ok), e);
  await worker.fetch(post("/api/subscribe", { ...ok, consent_version: "kit-waitlist-1" }), e);
  assert.equal(e.DB.rows.get(ok.email).consent_version, "2026-11-28");
});

test("unknown consent versions are not recorded", async () => {
  const e = env();
  const res = await worker.fetch(post("/api/subscribe", { ...ok, consent_version: "unknown" }), e);
  assert.equal(res.headers.get("Location"), "/subscribe-error/");
  assert.equal(e.DB.rows.size, 0);
});

test("Korean form stores ko and redirects to the Korean page", async () => {
  const e = env();
  const res = await worker.fetch(post("/api/subscribe", { ...ok, lang: "ko" }), e);
  assert.equal(res.headers.get("Location"), "/ko/subscribed/");
  assert.equal(e.DB.rows.get("reader@example.com").lang, "ko");
});

test("subscribing twice keeps one row and gives the same answer", async () => {
  const e = env();
  const first = await worker.fetch(post("/api/subscribe", ok), e);
  const second = await worker.fetch(post("/api/subscribe", { ...ok, email: "  Reader@Example.COM " }), e);
  assert.equal(first.headers.get("Location"), second.headers.get("Location"));
  assert.equal(e.DB.rows.size, 1);
});

test("without consent nothing is stored", async () => {
  const e = env();
  const res = await worker.fetch(post("/api/subscribe", { ...ok, consent: "" }), e);
  assert.equal(res.headers.get("Location"), "/subscribe-error/");
  assert.equal(e.DB.rows.size, 0);
});

test("an invalid address is not stored", async () => {
  for (const email of ["", "not-an-email", "a@b", "x@y.c", `${"a".repeat(250)}@example.com`, "a b@example.com"]) {
    const e = env();
    const res = await worker.fetch(post("/api/subscribe", { ...ok, email }), e);
    assert.equal(res.headers.get("Location"), "/subscribe-error/", email);
    assert.equal(e.DB.rows.size, 0, email);
  }
});

test("a filled honeypot looks like success but stores nothing", async () => {
  const e = env();
  const res = await worker.fetch(post("/api/subscribe", { ...ok, company: "Acme" }), e);
  assert.equal(res.headers.get("Location"), "/subscribed/");
  assert.equal(e.DB.rows.size, 0);
});

test("a post from another site is refused", async () => {
  const e = env();
  const res = await worker.fetch(post("/api/subscribe", ok, { origin: "https://evil.example" }), e);
  assert.equal(res.status, 403);
  assert.equal(e.DB.rows.size, 0);
});

test("over the rate limit, nothing is stored or deleted", async () => {
  const db = fakeDB();
  await worker.fetch(post("/api/subscribe", ok), env(db));
  const limited = env(db, { limited: true });
  const sub = await worker.fetch(post("/api/subscribe", { ...ok, email: "second@example.com" }), limited);
  assert.equal(sub.status, 429);
  const unsub = await worker.fetch(post("/api/unsubscribe", { email: ok.email }), limited);
  assert.equal(unsub.status, 429);
  assert.deepEqual([...db.rows.keys()], ["reader@example.com"]);
});

test("GET on the API is not allowed", async () => {
  const res = await worker.fetch(new Request("https://robfold.dev/api/subscribe"), env());
  assert.equal(res.status, 405);
});

test("unsubscribing deletes the row", async () => {
  const e = env();
  await worker.fetch(post("/api/subscribe", ok), e);
  const res = await worker.fetch(post("/api/unsubscribe", { email: "READER@example.com", lang: "en" }), e);
  assert.equal(res.headers.get("Location"), "/unsubscribed/");
  assert.equal(e.DB.rows.size, 0);
});

test("unsubscribe from another site is refused", async () => {
  const e = env();
  await worker.fetch(post("/api/subscribe", ok), e);
  const res = await worker.fetch(post("/api/unsubscribe", { email: ok.email }, { origin: "https://evil.example" }), e);
  assert.equal(res.status, 403);
  assert.equal(e.DB.rows.size, 1);
});

test("www redirects permanently to the bare domain", async () => {
  const res = await worker.fetch(new Request("https://www.robfold.dev/ko/?x=1"), env());
  assert.equal(res.status, 301);
  assert.equal(res.headers.get("Location"), "https://robfold.dev/ko/?x=1");
});

test("pages and unknown API paths carry security headers", async () => {
  const page = await worker.fetch(new Request("https://robfold.dev/"), env());
  assert.equal(await page.text(), "page");
  assert.match(page.headers.get("Content-Security-Policy"), /frame-ancestors 'none'/);
  const missing = await worker.fetch(new Request("https://robfold.dev/api/nope"), env());
  assert.equal(missing.status, 404);
  assert.equal(missing.headers.get("X-Content-Type-Options"), "nosniff");
});

// Search-engine verification: values come from Worker settings; without them nothing changes.
function siteEnv(extra = {}) {
  const pages = {
    "/": ["<!doctype html><html><head><title>Rob</title></head><body>home</body></html>", "text/html; charset=utf-8"],
    "/ko/": ["<!doctype html><html><head><title>Rob</title></head><body>ko</body></html>", "text/html; charset=utf-8"],
    "/robots.txt": ["User-agent: *\nAllow: /\n\nSitemap: https://robfold.dev/sitemap.xml\n", "text/plain; charset=utf-8"],
  };
  return {
    ...env(),
    ASSETS: {
      fetch: async (req) => {
        const [body, type] = pages[new URL(req.url).pathname] ?? ["missing", "text/html"];
        return new Response(body, { status: body === "missing" ? 404 : 200, headers: { "Content-Type": type, "Content-Length": "1", ETag: '"x"' } });
      },
    },
    ...extra,
  };
}
const get = (path) => new Request(`https://robfold.dev${path}`);

test("without verification settings the home page is unchanged", async () => {
  const res = await worker.fetch(get("/"), siteEnv());
  assert.equal(await res.text(), "<!doctype html><html><head><title>Rob</title></head><body>home</body></html>");
});

test("verification meta tags go into the home page head only, escaped", async () => {
  const e = siteEnv({ GOOGLE_SITE_VERIFICATION: "g-token", BING_SITE_VERIFICATION: "B1", NAVER_SITE_VERIFICATION: 'n"<x>' });
  const home = await worker.fetch(get("/"), e);
  const html = await home.text();
  assert.match(html, /<head><meta name="google-site-verification" content="g-token"><meta name="msvalidate.01" content="B1"><meta name="naver-site-verification" content="n&quot;&lt;x&gt;"><title>/);
  assert.equal(home.headers.get("Content-Length"), null);
  assert.equal(home.headers.get("ETag"), null);
  assert.ok(home.headers.get("Content-Security-Policy"));
  const ko = await worker.fetch(get("/ko/"), e);
  assert.doesNotMatch(await ko.text(), /verification/);
});

test("the IndexNow key file is served only for the configured key", async () => {
  const e = siteEnv({ INDEXNOW_KEY: "0123456789abcdef0123456789abcdef" });
  const res = await worker.fetch(get("/0123456789abcdef0123456789abcdef.txt"), e);
  assert.equal(res.status, 200);
  assert.equal(await res.text(), "0123456789abcdef0123456789abcdef");
  assert.match(res.headers.get("Content-Type"), /^text\/plain/);
  const other = await worker.fetch(get("/ffffffffffffffffffffffffffffffff.txt"), e);
  assert.equal(other.status, 404);
  const none = await worker.fetch(get("/0123456789abcdef0123456789abcdef.txt"), siteEnv());
  assert.equal(none.status, 404);
});

test("robots.txt gets one Daum comment line, and only a single comment line", async () => {
  const withLine = await worker.fetch(get("/robots.txt"), siteEnv({ DAUM_ROBOTS_LINE: "#DaumWebMasterTool:abc:def" }));
  assert.equal(await withLine.text(), "User-agent: *\nAllow: /\n\nSitemap: https://robfold.dev/sitemap.xml\n#DaumWebMasterTool:abc:def\n");
  for (const bad of ["Disallow: /", "#ok\nDisallow: /"]) {
    const res = await worker.fetch(get("/robots.txt"), siteEnv({ DAUM_ROBOTS_LINE: bad }));
    assert.doesNotMatch(await res.text(), /Disallow: \/\n?$|DaumWebMasterTool/);
  }
});

// Confirmation mail and signed links.
const linkParams = (link) => Object.fromEntries(new URL(link).searchParams);
const mailLink = (m) => m.text.match(/https:\/\/robfold\.dev\/api\/confirm\?\S+/)[0];

function formEnv(extra = {}) {
  const pages = {
    "/confirm/": '<form method="post" action="/api/confirm"><input type="hidden" name="lang" value="en"><input type="hidden" name="e"><input type="hidden" name="t"><button>Confirm</button></form>',
    "/ko/confirm/": '<form method="post" action="/api/confirm"><input type="hidden" name="lang" value="ko"><input type="hidden" name="e"><input type="hidden" name="t"><button>확인하기</button></form>',
    "/unsubscribe/": '<form method="post" action="/api/unsubscribe"><label for="email">Email</label><input id="email" name="email" type="email"></form>',
  };
  const base = env(extra.db, extra);
  return {
    ...base,
    ASSETS: {
      fetch: async (req) => {
        const body = pages[new URL(req.url).pathname];
        return new Response(body ?? "missing", { status: body ? 200 : 404, headers: { "Content-Type": "text/html; charset=utf-8", ETag: '"x"' } });
      },
    },
  };
}

// Moves every send record back past the 24-hour window.
const ageLog = (db) => {
  for (const h of db.log.keys()) db.log.set(h, new Date(Date.now() - RESEND_AFTER_MS - 1000).toISOString());
};

test("a new subscription gets exactly the approved confirmation mail, from Rob", async () => {
  const e = env();
  await worker.fetch(post("/api/subscribe", ok), e);
  assert.equal(e.EMAIL.sent.length, 1);
  const [m] = e.EMAIL.sent;
  assert.deepEqual(m.from, { email: "rob@robfold.dev", name: "Rob" });
  assert.equal(m.to, "reader@example.com");
  assert.equal(m.subject, "Confirm your robfold.dev subscription");
  const link = mailLink(m);
  assert.equal(m.text, CONFIRM_MAIL.en.text(link));
  assert.match(m.text, /^Someone, hopefully you, asked to get email from Rob at robfold\.dev\.\n\nConfirm here:\n/);
  assert.match(m.text, /If it wasn't you, ignore this email\. You won't hear from me again\.\n\n— Rob\n$/);
  assert.deepEqual(Object.keys(m).sort(), ["from", "subject", "text", "to"]);
  const q = linkParams(link);
  assert.equal(q.e, "reader@example.com");
  assert.equal(q.l, "en");
  const createdAt = e.DB.rows.get("reader@example.com").created_at;
  assert.equal(await tokenValid(e, "confirm", `reader@example.com ${createdAt}`, q.t), true);
  // The send record holds a keyed hash, never the address.
  assert.equal(e.DB.log.size, 1);
  assert.doesNotMatch([...e.DB.log.keys()][0], /reader|example/);
});

test("the Korean form gets the Korean mail", async () => {
  const e = env();
  await worker.fetch(post("/api/subscribe", { ...ok, lang: "ko" }), e);
  const [m] = e.EMAIL.sent;
  assert.equal(m.subject, "robfold.dev 구독을 확인해 주세요");
  assert.match(m.text, /^이 주소로 robfold\.dev의 Rob 소식을 받겠다는 신청이 들어왔습니다\.\n\n여기서 확인하세요:\nhttps:\/\/robfold\.dev\/api\/confirm\?/);
  assert.match(m.text, /직접 신청하지 않았다면 이 메일을 무시하세요\. 다시 보내지 않습니다\.\n\n— Rob\n$/);
  assert.equal(linkParams(mailLink(m)).l, "ko");
});

test("at most one confirmation mail per address per 24 hours", async () => {
  const e = env();
  await worker.fetch(post("/api/subscribe", ok), e);
  await worker.fetch(post("/api/subscribe", { ...ok, email: "READER@example.com" }), e);
  assert.equal(e.EMAIL.sent.length, 1);
  ageLog(e.DB);
  await worker.fetch(post("/api/subscribe", ok), e);
  assert.equal(e.EMAIL.sent.length, 2);
});

test("unsubscribing and subscribing again does not reset the 24-hour limit", async () => {
  const e = env();
  for (let i = 0; i < 5; i++) {
    await worker.fetch(post("/api/subscribe", ok), e);
    await worker.fetch(post("/api/unsubscribe", { email: ok.email, lang: "en" }), e);
  }
  assert.equal(e.EMAIL.sent.length, 1);
});

test("a confirmed address gets no more confirmation mail", async () => {
  const e = env();
  await worker.fetch(post("/api/subscribe", ok), e);
  e.DB.rows.get("reader@example.com").confirmed_at = new Date().toISOString();
  ageLog(e.DB);
  await worker.fetch(post("/api/subscribe", ok), e);
  assert.equal(e.EMAIL.sent.length, 1);
});

test("no consent, a bad address, the honeypot, another site, or the rate limit send nothing", async () => {
  const cases = [
    [post("/api/subscribe", { ...ok, consent: "" }), {}],
    [post("/api/subscribe", { ...ok, email: "not-an-email" }), {}],
    [post("/api/subscribe", { ...ok, company: "Acme" }), {}],
    [post("/api/subscribe", ok, { origin: "https://evil.example" }), {}],
    [post("/api/subscribe", ok), { limited: true }],
  ];
  for (const [req, opts] of cases) {
    const e = env(fakeDB(), opts);
    await worker.fetch(req, e);
    assert.equal(e.EMAIL.sent.length, 0);
    assert.equal(e.DB.log.size, 0);
  }
});

test("a failed send gives the slot back, keeps the answer, and keeps the address out of the log", async () => {
  const db = fakeDB();
  const logged = [];
  const original = console.error;
  console.error = (...args) => logged.push(args.join(" "));
  try {
    const res = await worker.fetch(post("/api/subscribe", ok), env(db, { mail: fakeMail({ failWith: "E_RATE_LIMIT_EXCEEDED" }) }));
    assert.equal(res.headers.get("Location"), "/subscribed/");
    assert.equal(db.log.size, 0);
    assert.equal(logged.length, 1);
    assert.match(logged[0], /E_RATE_LIMIT_EXCEEDED/);
    assert.doesNotMatch(logged[0], /reader@example\.com/);
  } finally {
    console.error = original;
  }
  const retry = env(db);
  await worker.fetch(post("/api/subscribe", ok), retry);
  assert.equal(retry.EMAIL.sent.length, 1);
});

test("without the signing secret no mail goes out", async () => {
  const original = console.error;
  console.error = () => {};
  try {
    const e = env(fakeDB(), { secret: "" });
    const res = await worker.fetch(post("/api/subscribe", ok), e);
    assert.equal(res.headers.get("Location"), "/subscribed/");
    assert.equal(e.EMAIL.sent.length, 0);
    assert.equal(e.DB.log.size, 0);
  } finally {
    console.error = original;
  }
});

test("the hourly job forgets sends older than a day, and only those", async () => {
  const e = env();
  e.DB.log.set("old", new Date(Date.now() - RESEND_AFTER_MS - 1000).toISOString());
  e.DB.log.set("new", new Date().toISOString());
  // The runtime always passes a ScheduledController and an ExecutionContext.
  await worker.scheduled({ scheduledTime: Date.now(), cron: "23 * * * *" }, e, { waitUntil() {} });
  assert.deepEqual([...e.DB.log.keys()], ["new"]);
  await forgetOldSends(e, new Date(Date.now() + RESEND_AFTER_MS + 1000));
  assert.equal(e.DB.log.size, 0);
});

test("opening the confirm link shows the button with the fields filled, and confirms nothing", async () => {
  const e = formEnv();
  // "&" is allowed in an address and must be escaped inside the attribute.
  await worker.fetch(post("/api/subscribe", { ...ok, email: "a&b@example.com" }), e);
  const link = mailLink(e.EMAIL.sent[0]);
  const res = await worker.fetch(new Request(link), e);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("Cache-Control"), "no-store");
  assert.equal(res.headers.get("ETag"), null);
  const html = await res.text();
  assert.ok(html.includes('name="e" value="a&amp;b@example.com"'));
  assert.ok(html.includes(`name="t" value="${linkParams(link).t}"`));
  assert.equal(e.DB.rows.get("a&b@example.com").confirmed_at, null);
});

test("dollar patterns in an address are inserted as written", async () => {
  const e = formEnv();
  const email = "a$'$&$`b@example.com";
  await worker.fetch(post("/api/subscribe", { ...ok, email }), e);
  const res = await worker.fetch(new Request(mailLink(e.EMAIL.sent[0])), e);
  const html = await res.text();
  assert.ok(html.includes(`name="e" value="${email.replace("&", "&amp;")}"`), html);
  assert.equal(html.match(/<form/g).length, 1);
});

test("pressing confirm sets confirmed_at once; a second press keeps the first time", async () => {
  const e = formEnv();
  await worker.fetch(post("/api/subscribe", ok), e);
  const { e: email, t } = linkParams(mailLink(e.EMAIL.sent[0]));
  const res = await worker.fetch(post("/api/confirm", { e: email, t, lang: "en" }), e);
  assert.equal(res.headers.get("Location"), "/confirmed/");
  const first = e.DB.rows.get(email).confirmed_at;
  assert.ok(first);
  const again = await worker.fetch(post("/api/confirm", { e: email, t, lang: "ko" }), e);
  assert.equal(again.headers.get("Location"), "/ko/confirmed/");
  assert.equal(e.DB.rows.get(email).confirmed_at, first);
});

test("a wrong, cut, or other-purpose token confirms nothing", async () => {
  const e = formEnv();
  await worker.fetch(post("/api/subscribe", ok), e);
  const { t } = linkParams(mailLink(e.EMAIL.sent[0]));
  const createdAt = e.DB.rows.get(ok.email).created_at;
  const subject = `${ok.email} ${createdAt}`;
  const bads = [
    await linkToken({ SUBSCRIBE_SECRET: "another-secret-0123456789abcdef0123456789" }, "confirm", subject),
    await linkToken(e, "unsubscribe", ok.email),
    await linkToken(e, "unsubscribe", subject),
    await linkToken(e, "confirm", ok.email),
    await linkToken(e, "confirm", `other@example.com ${createdAt}`),
    t.slice(0, -1),
    // The last character's low 2 bits are padding that decoding drops, so A and B there are the same
    // token. A and E differ in a data bit, and so do any two last characters the encoder can emit.
    t.slice(0, -1) + (t.endsWith("A") ? "E" : "A"),
    "",
    "x".repeat(43),
  ];
  for (const bad of bads) {
    const res = await worker.fetch(post("/api/confirm", { e: ok.email, t: bad, lang: "en" }), e);
    assert.equal(res.headers.get("Location"), "/confirm-error/", bad);
    const page = await worker.fetch(new Request(`https://robfold.dev/api/confirm?${new URLSearchParams({ e: ok.email, t: bad, l: "en" })}`), e);
    assert.equal(page.headers.get("Location"), "/confirm-error/", bad);
  }
  assert.equal(e.DB.rows.get(ok.email).confirmed_at, null);
});

test("an old link does not confirm a later signup of the same address", async () => {
  const e = formEnv();
  await worker.fetch(post("/api/subscribe", ok), e);
  const { t: oldToken } = linkParams(mailLink(e.EMAIL.sent[0]));
  await worker.fetch(post("/api/unsubscribe", { email: ok.email, lang: "en" }), e);
  // Someone signs the address up again later; the row is a new signup.
  await new Promise((r) => setTimeout(r, 5));
  await worker.fetch(post("/api/subscribe", ok), e);
  const res = await worker.fetch(post("/api/confirm", { e: ok.email, t: oldToken, lang: "en" }), e);
  assert.equal(res.headers.get("Location"), "/confirm-error/");
  assert.equal(e.DB.rows.get(ok.email).confirmed_at, null);
});

test("confirming an address that was removed does not bring it back", async () => {
  const e = formEnv();
  await worker.fetch(post("/api/subscribe", ok), e);
  const { t } = linkParams(mailLink(e.EMAIL.sent[0]));
  await worker.fetch(post("/api/unsubscribe", { email: ok.email, lang: "en" }), e);
  const res = await worker.fetch(post("/api/confirm", { e: ok.email, t, lang: "en" }), e);
  assert.equal(res.headers.get("Location"), "/confirm-error/");
  assert.equal(e.DB.rows.size, 0);
});

test("confirm from another site is refused", async () => {
  const e = formEnv();
  await worker.fetch(post("/api/subscribe", ok), e);
  const { t } = linkParams(mailLink(e.EMAIL.sent[0]));
  const res = await worker.fetch(post("/api/confirm", { e: ok.email, t, lang: "en" }, { origin: "https://evil.example" }), e);
  assert.equal(res.status, 403);
  assert.equal(e.DB.rows.get(ok.email).confirmed_at, null);
});

test("the signed unsubscribe link fills in the address; a bad one shows the empty form", async () => {
  const e = formEnv();
  const link = await unsubscribeUrl(e, ok.email, "en");
  assert.match(link, /^https:\/\/robfold\.dev\/api\/unsubscribe\?e=reader%40example\.com&t=[A-Za-z0-9_-]{43}&l=en$/);
  const good = await worker.fetch(new Request(link), e);
  assert.ok((await good.text()).includes('name="email" value="reader@example.com"'));
  const bad = await worker.fetch(new Request(link.replace(/t=[^&]+/, "t=" + "x".repeat(43))), e);
  assert.doesNotMatch(await bad.text(), /value="reader/);
  const plain = await worker.fetch(new Request("https://robfold.dev/api/unsubscribe"), e);
  assert.equal(plain.status, 405);
});

test("one-click unsubscribe deletes only with a valid signed link", async () => {
  const e = env();
  await worker.fetch(post("/api/subscribe", ok), e);
  const headers = await listUnsubscribeHeaders(e, ok.email, "en");
  assert.equal(headers["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
  const link = headers["List-Unsubscribe"].slice(1, -1);
  const oneClick = (url) => new Request(url, { method: "POST", body: new URLSearchParams({ "List-Unsubscribe": "One-Click" }) });
  const forged = link.replace(/t=[^&]+/, "t=" + (await linkToken(e, "confirm", ok.email)));
  assert.equal((await worker.fetch(oneClick(forged), e)).status, 200);
  assert.equal(e.DB.rows.size, 1);
  const res = await worker.fetch(oneClick(link), e);
  assert.equal(res.status, 200);
  assert.equal(e.DB.rows.size, 0);
});

test("the confirm link points at the live site", async () => {
  const link = await confirmUrl(env(), ok.email, "2026-11-28T00:00:00.000Z", "ko");
  assert.match(link, /^https:\/\/robfold\.dev\/api\/confirm\?e=reader%40example\.com&t=[A-Za-z0-9_-]{43}&l=ko$/);
});

test("the Sentry probe throws only on staging; production serves the page as before", async () => {
  const ctx = { waitUntil() {}, passThroughOnException() {} };
  const prod = env();
  const res = await worker.fetch(new Request("https://robfold.dev/__sentry"), prod, ctx);
  assert.equal(await res.text(), "page");
  const staging = { ...env(), SENTRY_ENVIRONMENT: "staging" };
  await assert.rejects(
    worker.fetch(new Request("https://robfold-dev-staging.example/__sentry"), staging, ctx),
    /sentry staging probe/,
  );
});

test("HTTP keeps the book and its query on the secure origin", async () => {
  const res = await worker.fetch(new Request("http://robfold.dev/bookclub/influence/?a=b"), env());
  assert.equal(res.status, 301);
  assert.equal(res.headers.get("location"), "https://robfold.dev/bookclub/influence/?a=b");
});

test("direct error-page aliases return 404 for GET and HEAD without redirects", async () => {
  for (const path of ["/404", "/404/", "/404.html", "/404?source=test"]) {
    for (const method of ["GET", "HEAD"]) {
      const env = { ASSETS: { async fetch(request) {
        assert.equal(new URL(request.url).pathname, "/.well-known/site-not-found");
        assert.equal(request.method, method);
        return new Response(method === "HEAD" ? null : "error page", {
          status: 404, headers: {"Content-Type": "text/html"},
        });
      } } };
      const response = await worker.fetch(new Request(`https://example.org${path}`, {method}), env);
      assert.equal(response.status, 404);
      assert.equal(response.headers.get("Location"), null);
      assert.equal(response.headers.get("X-Robots-Tag"), "noindex, nofollow");
      assert.equal(await response.text(), method === "HEAD" ? "" : "error page");
    }
  }
});
