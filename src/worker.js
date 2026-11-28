// robfold.dev: static pages from ./public, plus the email subscribe and unsubscribe endpoints.
const CONSENT_VERSION = "2026-11-28";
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

export async function subscribe(request, env) {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: { Allow: "POST" } });
  if (!originAllowed(request, env)) return new Response("Forbidden", { status: 403 });
  if (await overLimit(request, env)) return tooMany();
  const form = await readForm(request);
  const lang = form.get("lang") === "ko" ? "ko" : "en";
  const p = langPrefix(lang);
  // Honeypot: people never see this field. Answer as if it worked and store nothing.
  if (String(form.get("company") ?? "") !== "") return redirect(`${p}/subscribed/`);
  const email = normalizeEmail(form.get("email"));
  if (!email || form.get("consent") !== "yes") return redirect(`${p}/subscribe-error/`);
  await env.DB.prepare(
    "INSERT INTO subscribers (email, lang, consent_version, created_at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(email) DO NOTHING",
  )
    .bind(email, lang, CONSENT_VERSION, new Date().toISOString())
    .run();
  // Same answer for new and existing addresses, so the form does not reveal who is on the list.
  return redirect(`${p}/subscribed/`);
}

export async function unsubscribe(request, env) {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: { Allow: "POST" } });
  if (!originAllowed(request, env)) return new Response("Forbidden", { status: 403 });
  if (await overLimit(request, env)) return tooMany();
  const form = await readForm(request);
  const p = langPrefix(form.get("lang") === "ko" ? "ko" : "en");
  const email = normalizeEmail(form.get("email"));
  if (email) await env.DB.prepare("DELETE FROM subscribers WHERE email = ?1").bind(email).run();
  return redirect(`${p}/unsubscribed/`);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname.startsWith("www.")) {
      url.hostname = url.hostname.slice(4);
      return redirect(url.toString(), 301);
    }
    let response;
    if (url.pathname === "/api/subscribe") response = await subscribe(request, env);
    else if (url.pathname === "/api/unsubscribe") response = await unsubscribe(request, env);
    else if (url.pathname.startsWith("/api/")) response = new Response("Not found", { status: 404 });
    else if (env.INDEXNOW_KEY && url.pathname === `/${env.INDEXNOW_KEY}.txt`) {
      // IndexNow key file: proves to search engines that this host sends the change notices.
      response = new Response(env.INDEXNOW_KEY, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
    } else response = await withSearchVerification(url, await env.ASSETS.fetch(request), env);
    return withSecurityHeaders(response);
  },
};
