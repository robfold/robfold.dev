import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker.js";

// In-memory stand-in for D1: the external boundary. Real D1 is checked live after deploy.
function fakeDB() {
  const rows = new Map();
  return {
    rows,
    prepare(sql) {
      return {
        bind(...args) {
          return {
            async run() {
              if (sql.startsWith("INSERT INTO subscribers")) {
                const [email, lang, consent_version, created_at] = args;
                if (!rows.has(email)) rows.set(email, { email, lang, consent_version, created_at });
              } else if (sql.startsWith("DELETE FROM subscribers")) {
                rows.delete(args[0]);
              } else {
                throw new Error(`unexpected SQL: ${sql}`);
              }
              return { success: true };
            },
          };
        },
      };
    },
  };
}

function env(db = fakeDB(), { limited = false } = {}) {
  return {
    DB: db,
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
