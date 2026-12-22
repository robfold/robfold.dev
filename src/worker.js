// robfold.dev: static pages from ./public, plus the email subscribe, confirm, and unsubscribe endpoints.
import { CONSENT_VERSION, KIT_WAITLIST_VERSION } from "./consent.js";
import { withRobfoldSentry } from "./sentry.js";
const ORIGIN = "https://robfold.dev";
const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]{1,64}@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:".]{2,}$/;

const SECURITY_HEADERS = {
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};

function withSecurityHeaders(response) {
  const res = new Response(response.body, response);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.headers.set(k, v);
  return res;
}

// Search-engine ownership checks. The values live in the Worker's settings, not in this repo.
// They add no cookies and no tracking; the site stays as the privacy notice describes it.
const VERIFY_META = [
  ["GOOGLE_SITE_VERIFICATION", "google-site-verification"],
  ["BING_SITE_VERIFICATION", "msvalidate.01"],
  ["NAVER_SITE_VERIFICATION", "naver-site-verification"],
];
const escapeAttr = (s) => String(s).replace(/[&"<>]/g, (c) => ({ "&": "&amp;", '"': "&quot;", "<": "&lt;", ">": "&gt;" })[c]);

export function verificationTags(env) {
  return VERIFY_META.filter(([key]) => env[key])
    .map(([key, name]) => `<meta name="${name}" content="${escapeAttr(env[key])}">`)
    .join("");
}

// One extra robots.txt line for Daum Webmaster Tools: a single comment line, nothing else.
export function robotsExtraLine(env) {
  const line = String(env.DAUM_ROBOTS_LINE ?? "").trim();
  return line.startsWith("#") && !/[\r\n]/.test(line) ? line : "";
}

// A changed body needs fresh length and validator headers.
function replaceBody(response, body) {
  const headers = new Headers(response.headers);
  headers.delete("Content-Length");
  headers.delete("ETag");
  return new Response(body, { status: response.status, statusText: response.statusText, headers });
}

async function withSearchVerification(url, response, env) {
  const type = response.headers.get("Content-Type") ?? "";
  if (response.status === 200 && url.pathname === "/" && type.includes("text/html")) {
    const tags = verificationTags(env);
    if (!tags) return response;
    return replaceBody(response, (await response.text()).replace(/<head>/i, (head) => head + tags));
  }
  if (response.status === 200 && url.pathname === "/robots.txt" && type.includes("text/plain")) {
    const line = robotsExtraLine(env);
    if (!line) return response;
    return replaceBody(response, (await response.text()).replace(/\s*$/, "\n") + line + "\n");
  }
  return response;
}

const redirect = (location, status = 303) => new Response(null, { status, headers: { Location: location } });
const langPrefix = (lang) => (lang === "ko" ? "/ko" : "");

export function normalizeEmail(raw) {
  const email = String(raw ?? "").trim().toLowerCase();
  if (email.length > 254 || !EMAIL_RE.test(email)) return null;
  return email;
}

function originAllowed(request, env) {
  const origin = request.headers.get("Origin");
  if (!origin) return true; // Non-browser clients send none; browsers always send one on POST.
  const allowed = String(env.ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return allowed.includes(origin);
}

// At most a few form posts per address per minute. The IP is used only as the counter key, never stored.
async function overLimit(request, env) {
  const { success } = await env.FORM_LIMIT.limit({ key: request.headers.get("CF-Connecting-IP") ?? "unknown" });
  return !success;
}

const tooMany = () => new Response("Too many requests", { status: 429, headers: { "Retry-After": "60" } });

async function readForm(request) {
  try {
    return await request.formData();
  } catch {
    return new FormData();
  }
}

const notAllowed = () => new Response("Method not allowed", { status: 405, headers: { Allow: "POST" } });
const pickLang = (value) => (value === "ko" ? "ko" : "en");

// Signed values. A token is an HMAC of "<purpose>:<subject>" under SUBSCRIBE_SECRET, so a confirm link
// cannot be used to unsubscribe and nobody can forge a link for an address they do not receive mail at.
// The confirm subject also carries the signup's created_at, so a link dies when its signup is removed.
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;
const utf8 = (s) => new TextEncoder().encode(s);
const toB64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
// Only called on strings TOKEN_RE accepted: 43 characters (32 bytes), which need exactly one pad character.
const fromB64url = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "="), (c) => c.charCodeAt(0));

async function linkKey(env) {
  const secret = String(env.SUBSCRIBE_SECRET ?? "");
  if (secret.length < 32) throw new Error("SUBSCRIBE_SECRET is missing or too short");
  return crypto.subtle.importKey("raw", utf8(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function linkToken(env, purpose, subject) {
  return toB64url(await crypto.subtle.sign("HMAC", await linkKey(env), utf8(`${purpose}:${subject}`)));
}

export async function tokenValid(env, purpose, subject, token) {
  if (!subject || !TOKEN_RE.test(String(token ?? ""))) return false;
  return crypto.subtle.verify("HMAC", await linkKey(env), fromB64url(token), utf8(`${purpose}:${subject}`));
}

// A space never occurs in a normalized address, so it cleanly separates the two parts.
const confirmSubject = (email, createdAt) => `${email} ${createdAt}`;

export async function confirmUrl(env, email, createdAt, lang) {
  const t = await linkToken(env, "confirm", confirmSubject(email, createdAt));
  return `${ORIGIN}/api/confirm?${new URLSearchParams({ e: email, t, l: lang })}`;
}

export async function unsubscribeUrl(env, email, lang) {
  return `${ORIGIN}/api/unsubscribe?${new URLSearchParams({ e: email, t: await linkToken(env, "unsubscribe", email), l: lang })}`;
}

// The signup a confirm token belongs to, or null when the token does not match the stored signup.
async function signupFor(env, email, token) {
  if (!email || !TOKEN_RE.test(String(token ?? ""))) return null;
  const row = await env.DB.prepare("SELECT created_at, confirmed_at FROM subscribers WHERE email = ?1").bind(email).first();
  if (!row) return null;
  return (await tokenValid(env, "confirm", confirmSubject(email, row.created_at), token)) ? row : null;
}

// For mail sent to confirmed subscribers: one-click unsubscribe in the mail client (RFC 8058).
export async function listUnsubscribeHeaders(env, email, lang) {
  return { "List-Unsubscribe": `<${await unsubscribeUrl(env, email, lang)}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" };
}

// The confirmation request: the only mail this Worker sends on its own (decided 2026-11-28).
// It goes only to an address someone entered with the consent box ticked, at most once per 24 hours,
// and never once the address is confirmed. The wording is fixed; tests pin it.
export const SENDER = { email: "rob@robfold.dev", name: "Rob" };
export const RESEND_AFTER_MS = 24 * 60 * 60 * 1000;
export const CONFIRM_MAIL = {
  en: {
    subject: "Confirm your robfold.dev subscription",
    text: (url) => `Someone, hopefully you, asked to get email from Rob at robfold.dev.\n\nConfirm here:\n${url}\n\nIf it wasn't you, ignore this email. You won't hear from me again.\n\n— Rob\n`,
  },
  ko: {
    subject: "robfold.dev 구독을 확인해 주세요",
    text: (url) => `이 주소로 robfold.dev의 Rob 소식을 받겠다는 신청이 들어왔습니다.\n\n여기서 확인하세요:\n${url}\n\n직접 신청하지 않았다면 이 메일을 무시하세요. 다시 보내지 않습니다.\n\n— Rob\n`,
  },
};

const dayAgo = (now) => new Date(now.getTime() - RESEND_AFTER_MS).toISOString();

async function sendConfirmation(env, email, lang) {
  try {
    const signup = await env.DB.prepare("SELECT created_at, confirmed_at FROM subscribers WHERE email = ?1").bind(email).first();
    if (!signup || signup.confirmed_at) return;
    const now = new Date();
    const sentAt = now.toISOString();
    const hash = await linkToken(env, "log", email);
    // Claim the send in confirm_log first, so two quick posts cannot both send, and unsubscribing
    // does not reset the count.
    const claim = await env.DB.prepare(
      "INSERT INTO confirm_log (address_hash, last_sent_at) VALUES (?1, ?2) ON CONFLICT(address_hash) DO UPDATE SET last_sent_at = excluded.last_sent_at WHERE confirm_log.last_sent_at < ?3",
    )
      .bind(hash, sentAt, dayAgo(now))
      .run();
    if (claim.meta?.changes !== 1) return;
    try {
      const mail = CONFIRM_MAIL[lang];
      const url = await confirmUrl(env, email, signup.created_at, lang);
      await env.EMAIL.send({ from: SENDER, to: email, subject: mail.subject, text: mail.text(url) });
    } catch (err) {
      // Give the slot back so a later attempt can send.
      await env.DB.prepare("DELETE FROM confirm_log WHERE address_hash = ?1 AND last_sent_at = ?2").bind(hash, sentAt).run();
      throw err;
    }
  } catch (err) {
    // The form answers the same either way. The address stays out of the log.
    console.error("confirmation mail not sent:", err?.code ?? err?.name ?? "error");
  }
}

// Hourly: forget sends older than a day, as the privacy notice says.
export async function forgetOldSends(env, now = new Date()) {
  await env.DB.prepare("DELETE FROM confirm_log WHERE last_sent_at < ?1").bind(dayAgo(now)).run();
}

// Serves a built page with a value added to the first field of each given name. The URL carries the
// address and token, so the page is never cached.
async function pageWithValues(request, env, path, values) {
  const page = await env.ASSETS.fetch(new Request(new URL(path, request.url)));
  if (page.status !== 200) return page;
  let html = await page.text();
  // A replacer function, so "$&" or "$'" in an address is inserted as written.
  for (const [name, value] of Object.entries(values)) html = html.replace(`name="${name}"`, () => `name="${name}" value="${escapeAttr(value)}"`);
  const res = replaceBody(page, html);
  res.headers.set("Cache-Control", "no-store");
  return res;
}

export async function subscribe(request, env) {
  if (request.method !== "POST") return notAllowed();
  if (!originAllowed(request, env)) return new Response("Forbidden", { status: 403 });
  if (await overLimit(request, env)) return tooMany();
  const form = await readForm(request);
  const lang = pickLang(form.get("lang"));
  const p = langPrefix(lang);
  // Honeypot: people never see this field. Answer as if it worked and store nothing.
  if (String(form.get("company") ?? "") !== "") return redirect(`${p}/subscribed/`);
  const email = normalizeEmail(form.get("email"));
  if (!email || form.get("consent") !== "yes") return redirect(`${p}/subscribe-error/`);
  const version = form.get("consent_version") ?? CONSENT_VERSION;
  if (version !== CONSENT_VERSION && version !== KIT_WAITLIST_VERSION) return redirect(`${p}/subscribe-error/`);
  await env.DB.prepare(
    "INSERT INTO subscribers (email, lang, consent_version, created_at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(email) DO NOTHING",
  )
    .bind(email, lang, version, new Date().toISOString())
    .run();
  await sendConfirmation(env, email, lang);
  // Same answer for new and existing addresses, so the form does not reveal who is on the list.
  return redirect(`${p}/subscribed/`);
}

export async function confirm(request, env) {
  const url = new URL(request.url);
  if (request.method === "GET") {
    // The link from the mail. It only shows the confirm button; see the confirm page in build.mjs.
    const lang = pickLang(url.searchParams.get("l"));
    const email = normalizeEmail(url.searchParams.get("e"));
    const token = url.searchParams.get("t");
    if (!(await signupFor(env, email, token))) return redirect(`${langPrefix(lang)}/confirm-error/`);
    return pageWithValues(request, env, `${langPrefix(lang)}/confirm/`, { e: email, t: token });
  }
  if (request.method !== "POST") return notAllowed();
  if (!originAllowed(request, env)) return new Response("Forbidden", { status: 403 });
  if (await overLimit(request, env)) return tooMany();
  const form = await readForm(request);
  const p = langPrefix(pickLang(form.get("lang")));
  const email = normalizeEmail(form.get("e"));
  const signup = await signupFor(env, email, form.get("t"));
  if (!signup) return redirect(`${p}/confirm-error/`);
  // Confirming twice is fine and keeps the first time. The created_at check makes sure the row is
  // still the signup this link was made for.
  const res = await env.DB.prepare("UPDATE subscribers SET confirmed_at = COALESCE(confirmed_at, ?2) WHERE email = ?1 AND created_at = ?3")
    .bind(email, new Date().toISOString(), signup.created_at)
    .run();
  return redirect(res.meta?.changes === 1 ? `${p}/confirmed/` : `${p}/confirm-error/`);
}

export async function unsubscribe(request, env) {
  const url = new URL(request.url);
  const signed = url.searchParams.has("t");
  if (request.method === "GET") {
    // The signed link in a mail opens the unsubscribe page with the address filled in.
    if (!signed) return notAllowed();
    const lang = pickLang(url.searchParams.get("l"));
    const email = normalizeEmail(url.searchParams.get("e"));
    const values = (await tokenValid(env, "unsubscribe", email, url.searchParams.get("t"))) ? { email } : {};
    return pageWithValues(request, env, `${langPrefix(lang)}/unsubscribe/`, values);
  }
  if (request.method !== "POST") return notAllowed();
  if (!originAllowed(request, env)) return new Response("Forbidden", { status: 403 });
  if (await overLimit(request, env)) return tooMany();
  const form = await readForm(request);
  if (signed && form.get("List-Unsubscribe") === "One-Click") {
    // One-click unsubscribe from the mail client: the address and its token are in the link itself.
    const email = normalizeEmail(url.searchParams.get("e"));
    if (await tokenValid(env, "unsubscribe", email, url.searchParams.get("t"))) {
      await env.DB.prepare("DELETE FROM subscribers WHERE email = ?1").bind(email).run();
    }
    return new Response("Unsubscribed", { status: 200, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  const p = langPrefix(pickLang(form.get("lang")));
  const email = normalizeEmail(form.get("email"));
  if (email) await env.DB.prepare("DELETE FROM subscribers WHERE email = ?1").bind(email).run();
  return redirect(`${p}/unsubscribed/`);
}

export default withRobfoldSentry({
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname === "www.robfold.dev" || (url.hostname === "robfold.dev" && url.protocol === "http:")) {
      url.protocol = "https:";
      url.hostname = "robfold.dev";
      return redirect(url.toString(), 301);
    }
    // Staging-only Sentry probe: throws so the wrapper reports it. Production falls through to the 404 page.
    if (url.pathname === "/__sentry" && env.SENTRY_ENVIRONMENT === "staging") {
      throw new Error("robfold-dev sentry staging probe");
    }
    let response;
    if (url.pathname === "/api/subscribe") response = await subscribe(request, env);
    else if (url.pathname === "/api/unsubscribe") response = await unsubscribe(request, env);
    else if (url.pathname === "/api/confirm") response = await confirm(request, env);
    else if (url.pathname.startsWith("/api/")) response = new Response("Not found", { status: 404 });
    else if (env.INDEXNOW_KEY && url.pathname === `/${env.INDEXNOW_KEY}.txt`) {
      // IndexNow key file: proves to search engines that this host sends the change notices.
      response = new Response(env.INDEXNOW_KEY, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
    } else if (["/404", "/404/", "/404.html"].includes(url.pathname)) {
      // Fetch a missing asset so the binding serves 404.html without its clean-URL redirect.
      const missing = new URL("/.well-known/site-not-found", url);
      const page = await env.ASSETS.fetch(new Request(missing, { method: request.method === "HEAD" ? "HEAD" : "GET" }));
      const headers = new Headers(page.headers);
      headers.delete("Location");
      headers.set("X-Robots-Tag", "noindex, nofollow");
      response = new Response(request.method === "HEAD" ? null : page.body, { status: 404, headers });
    } else response = await withSearchVerification(url, await env.ASSETS.fetch(request), env);
    return withSecurityHeaders(response);
  },
  async scheduled(_event, env) {
    await forgetOldSends(env);
  },
});
