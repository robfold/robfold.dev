import { CONSENT_VERSION, KIT_WAITLIST_VERSION } from "../src/consent.js";
import { kit } from "./kit.mjs";
// Builds the static site in ./public from skills.json, the single source of truth.
import { mkdir, readFile, writeFile, copyFile, cp, rm, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { marked } from "marked";
import sanitizeHtml from "sanitize-html";
import { dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

export { CONSENT_VERSION };

// Paths the hub owns. A repo with one of these names would be shadowed.
export const RESERVED = new Set([
  "ko", "en", "api", "assets", "doctrine", "skills", "notes", "uses", "book", "failures", "covers",
  "privacy", "subscribed", "subscribe-error", "unsubscribe", "unsubscribed",
  "confirm", "confirmed", "confirm-error",
]);

export function validate(data) {
  const errors = [];
  const groups = new Set(data.groups.map((g) => g.id));
  const seen = new Set();
  for (const r of data.repos) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(r.repo)) errors.push(`${r.repo}: invalid repo name`);
    if (RESERVED.has(r.repo)) errors.push(`${r.repo}: reserved path`);
    if (seen.has(r.repo)) errors.push(`${r.repo}: duplicate`);
    seen.add(r.repo);
    if (!groups.has(r.group)) errors.push(`${r.repo}: unknown group ${r.group}`);
    if (!["en", "ko"].includes(r.lang)) errors.push(`${r.repo}: lang must be en or ko`);
    if (!r.en || !r.ko) errors.push(`${r.repo}: needs en and ko descriptions`);
    if (r.install !== null && typeof r.install !== "string") errors.push(`${r.repo}: install must be a string or null`);
    for (const a of r.aliases ?? []) if (!/^[a-z0-9][a-z0-9-]*$/.test(a) || RESERVED.has(a)) errors.push(`${r.repo}: bad alias ${a}`);
    if (r.site !== undefined && (typeof r.site?.ko !== "boolean" || typeof r.site?.index !== "boolean")) errors.push(`${r.repo}: site must be { ko, index } with true/false values`);
  }
  if (errors.length) throw new Error(`skills.json is invalid:\n${errors.join("\n")}`);
}

export function validateDoctrine(doctrine, data) {
  const errors = [];
  const repos = new Set(data.repos.map((r) => r.repo));
  const statuses = new Set(Object.keys(doctrine.statusLabels));
  const ns = doctrine.failures.map((f) => f.n);
  if (ns.join(",") !== "1,2,3,4,5,6,7") errors.push(`failures must be numbered 1..7, got ${ns.join(",")}`);
  for (const item of [...doctrine.failures, doctrine.korean]) {
    const id = item.n ?? "korean";
    if (!statuses.has(item.status)) errors.push(`${id}: unknown status ${item.status}`);
    for (const s of item.skills) if (!repos.has(s.split("/")[0])) errors.push(`${id}: skill ${s} is not in skills.json`);
    for (const s of item.unreleased ?? []) if (repos.has(s)) errors.push(`${id}: ${s} is public; move it to skills`);
    for (const lang of ["en", "ko"]) if (!item[lang]?.title || !item[lang]?.rule) errors.push(`${id}: needs ${lang} title and rule`);
  }
  if (errors.length) throw new Error(`doctrine.json is invalid:\n${errors.join("\n")}`);
}

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const T = {
  en: {
    home: "/",
    other: { lang: "ko", href: "/ko/", label: "한국어" },
    title: "Rob — skills and tools for AI coding agents",
    description: "Open-source skills and tools for working with AI coding agents.",
    lede: "I make open-source skills and tools for AI coding agents.",
    intro: "Everything so far is below. Subscribe to hear when something new ships.",
    email: "Email",
    consent: (p) => `I agree to the <a href="${p}">privacy notice</a>: Rob keeps my email address to send updates until I unsubscribe.`,
    waitlistConsent: (p) => `I agree to the <a href="${p}">privacy notice</a> and want one email when the kit and setup launch.`,
    joinWaitlist: "Join the waitlist",
    subscribe: "Subscribe",
    copy: "Copy",
    korean: "Korean",
    english: null,
    koReadme: "한국어",
    privacy: "Privacy",
    unsubscribe: "Unsubscribe",
    subscribeLink: "Subscribe",
    projects: "All projects",
    cta: "Get new skills by email.",
    ctaSub: "I email you when a new skill is ready. Unsubscribe any time.",
    notPublic: "not public yet",
    fixedBy: "Skills",
    notes: "Notes",
    latestNotes: "Latest notes",
    allNotes: "All notes",
    projectsSub: (n) => `${n} open-source skills and tools for working with AI coding agents.`,
    ruleLabel: "Rule",
    sceneLabel: "What happened",
    partOf: "A skill inside",
    prev: "Previous",
    next: "Next",
    nav: { about: "About Rob", tools: "Skills & tools", kit: "Agent team kit", failures: "The seven failures", notes: "Notes", letter: "Letter" },
    letterTitle: "Get Rob's letter",
    letterLine: "<em>Letter</em>: new skills and tools for AI coding agents, sent when they ship.",
    letterFine: "Confirm once by email. One click to unsubscribe.",
    bio: (p) => [
      "I'm Rob. I build open-source skills and tools for working with AI coding agents.",
      "I run my own work with several agents at once, in Korean and English.",
      `Most of what's here started with something going wrong in that work. I wrote down seven of those failures, each with the rule I follow now: <a href="${p}/failures/">the seven failures</a>.`,
      `Everything is on <a href="https://github.com/robfold">GitHub</a> and free to use.`,
    ],
    kitTitle: "Agent Team Kit",
    kitSub: "Run several coding agents as one team",
    kitMeta: "Pre-launch · kit $29 · fixed-price setup $299",
    kitBody: "Six role files, shared team rules, a card for every task, and a check before anything ships, installed in a project with one script.",
    kitCta: "Get notified at launch",
    toolsTitle: "Skills & tools",
    thanks: "Thanks for visiting. If you want to hear when something new ships, the letter is at the top of this page.",
    failuresBack: "The seven failures",
    failuresNote: "Each one links to its own page with the rule and the skills.",
  },
  ko: {
    home: "/ko/",
    other: { lang: "en", href: "/", label: "English" },
    title: "Rob — AI 코딩 에이전트를 위한 스킬과 도구",
    description: "AI 코딩 에이전트와 일하는 오픈소스 스킬과 도구.",
    lede: "AI 코딩 에이전트와 일하는 스킬과 도구를 오픈소스로 만듭니다.",
    intro: "지금까지 만든 것을 모두 아래에 두었습니다. 새로 나오면 메일로 알려 드립니다.",
    email: "이메일",
    consent: (p) => `<a href="${p}">개인정보 안내</a>에 동의합니다. 소식을 보내기 위해, 구독을 해지할 때까지 이메일 주소를 보관합니다.`,
    waitlistConsent: (p) => `<a href="${p}">개인정보 안내</a>에 동의하며 키트·셋업 출시 알림 메일을 한 번 받겠습니다.`,
    joinWaitlist: "대기 명단 신청",
    subscribe: "구독하기",
    copy: "복사",
    korean: null,
    english: "영문",
    koReadme: "한국어 문서",
    privacy: "개인정보 안내",
    unsubscribe: "구독 해지",
    subscribeLink: "구독",
    projects: "전체 프로젝트",
    cta: "새 스킬을 메일로 받아 보세요.",
    ctaSub: "새 스킬이 준비되면 메일로 알려 드립니다. 언제든 해지할 수 있습니다.",
    notPublic: "아직 비공개",
    fixedBy: "스킬",
    notes: "글",
    latestNotes: "최근 글",
    allNotes: "전체 글",
    projectsSub: (n) => `AI 코딩 에이전트와 일하는 오픈소스 스킬과 도구 ${n}개.`,
    ruleLabel: "규칙",
    sceneLabel: "있었던 일",
    partOf: "들어 있는 저장소:",
    prev: "이전",
    next: "다음",
    nav: { about: "소개", tools: "스킬과 도구", kit: "에이전트 팀 키트", failures: "실패 일곱 가지", notes: "글", letter: "소식" },
    letterTitle: "Rob의 소식 받기",
    letterLine: "<em>소식</em>: AI 코딩 에이전트와 일하는 새 스킬과 도구가 나오면 보냅니다.",
    letterFine: "메일로 한 번 확인합니다. 해지는 한 번 누르면 됩니다.",
    bio: (p) => [
      "Rob입니다. AI 코딩 에이전트와 일하는 오픈소스 스킬과 도구를 만듭니다.",
      "제 일은 여러 에이전트를 한꺼번에 돌려서 하고, 한국어와 영어로 일합니다.",
      `여기 있는 것은 대부분 그 일에서 무언가 틀어진 데서 시작했습니다. 그중 일곱 가지를 지금 지키는 규칙과 함께 적어 두었습니다: <a href="${p}/failures/">실패 일곱 가지</a>.`,
      `모두 <a href="https://github.com/robfold">GitHub</a>에 있고, 무료로 쓸 수 있습니다.`,
    ],
    kitTitle: "에이전트 팀 키트",
    kitSub: "코딩 에이전트 여럿을 한 팀으로",
    kitMeta: "출시 전 · 키트 $29 · 고정가 셋업 $299",
    kitBody: "역할 파일 6개, 팀 공통 규칙, 일마다 카드 한 장, 내보내기 전 사람 확인. 스크립트 하나로 프로젝트에 설치합니다.",
    kitCta: "출시 알림 받기",
    toolsTitle: "스킬과 도구",
    thanks: "들러 주셔서 고맙습니다. 새것이 나올 때 알림을 받으시려면 이 페이지 맨 위에서 구독하세요.",
    failuresBack: "실패 일곱 가지",
    failuresNote: "하나를 열면 규칙과 고치는 스킬이 나옵니다.",
  },
};

const prefix = (lang) => (lang === "ko" ? "/ko" : "");

// Published notes per language for the current build; layout uses it for the menu and feed link.
let NOTES_BY_LANG = { en: 0, ko: 0 };



function layout({ lang, path, title, description, body, data, alts }) {
  const t = T[lang];
  // On the kit pages the header button goes to that page's waitlist form, not the general list.
  const isKit = path === "/kit/" || path === "/ko/kit/";
  const enPath = lang === "ko" ? path.replace(/^\/ko/, "") || "/" : path;
  const koPath = lang === "ko" ? path : `/ko${path}`;
  alts ??= [{ lang: "en", path: enPath }, { lang: "ko", path: koPath }, { lang: "x-default", path: enPath }];
  const hasNotes = NOTES_BY_LANG[lang] > 0;
  const origin = data.site.origin;
  const p = prefix(lang);
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${origin}${path}">
${alts.map((a) => `<link rel="alternate" hreflang="${a.lang}" href="${origin}${a.path}">`).join("\n")}${hasNotes ? `\n<link rel="alternate" type="application/atom+xml" title="Rob — ${t.notes}" href="${origin}${prefix(lang)}/notes/feed.xml">` : ""}
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${origin}${path}">
<meta property="og:type" content="website">
<meta property="og:image" content="${origin}/og-${lang}.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/fonts/literata/files/literata-latin-standard-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/fonts/pretendard/pretendardvariable-dynamic-subset.css">
<link rel="stylesheet" href="/fonts/literata/literata.css">
<link rel="stylesheet" href="/fonts/fira-sans/fira-sans.css">
<link rel="stylesheet" href="/fonts/noto-serif-kr/noto-serif-kr.css">
<link rel="stylesheet" href="/styles.css">
</head>
<body>
<header class="top">
<a class="monogram" href="${t.home}" aria-label="Rob">R</a>
<nav class="nav">
<ul><li><a href="${t.home}#about">${t.nav.about}</a></li><li><a href="${t.home}#projects">${t.nav.tools}</a></li><li><a href="${p}/kit/">${t.nav.kit}</a></li></ul>
<ul><li><a href="${p}/failures/">${t.nav.failures}</a></li>${hasNotes ? `<li><a href="${p}/notes/">${t.nav.notes}</a></li>` : ""}<li><a href="${isKit ? "#subscribe-form" : `${t.home}#subscribe`}">${t.nav.letter}</a></li></ul>
</nav>
<div class="top-end"><a href="${data.site.github}">GitHub</a><a href="${path === "/kit/" ? "/ko/kit/" : path === "/ko/kit/" ? "/kit/" : t.other.href}" hreflang="${t.other.lang}" lang="${t.other.lang}">${t.other.label}</a></div>
</header>
<main>
${body}
</main>
<footer>
<a href="${p}/privacy/">${t.privacy}</a>
<a href="${p}/unsubscribe/">${t.unsubscribe}</a>
<a href="/llms.txt">llms.txt</a>
<a href="/skills.json">skills.json</a>
<a href="${data.site.github}">GitHub</a>
</footer>
<script src="/copy.js" defer></script>
</body>
</html>
`;
}

function subscribeForm(lang, version = CONSENT_VERSION) {
  const t = T[lang];
  const p = prefix(lang);
  const waitlist = version === KIT_WAITLIST_VERSION;
  const notice = `${p}/privacy/`;
  const consent = waitlist ? t.waitlistConsent(notice) : t.consent(notice);
  return `<form id="subscribe-form" class="subscribe" method="post" action="/api/subscribe">
<input type="hidden" name="lang" value="${lang}">
${waitlist ? `<input type="hidden" name="consent_version" value="${version}">` : ""}
<label for="email">${t.email}</label>
<div class="row"><input id="email" name="email" type="email" required maxlength="254" autocomplete="email" placeholder="you@example.com"><button type="submit">${waitlist ? t.joinWaitlist : t.subscribe}</button></div>
<div class="hp" aria-hidden="true"><label>Company <input name="company" tabindex="-1" autocomplete="off"></label></div>
<label class="consent"><input type="checkbox" name="consent" value="yes" required> <span>${consent}</span></label>
</form>`;
}

// Site pages for each repo, built from its README: [{ lang, file, path }].
// A repo with `site` has its own landing page at /<repo>/, served by that repo's Worker on a robfold.dev
// route. The route hides anything built here, so its pages are the landing's paths and none is built (file null).
export function repoPages(r) {
  if (r.site) return [{ lang: "en", file: null, path: `/${r.repo}/` }, ...(r.site.ko ? [{ lang: "ko", file: null, path: `/${r.repo}/ko/` }] : [])];
  const pages = [{ lang: r.lang === "ko" ? "ko" : "en", file: "README.md", path: `/${r.repo}/` }];
  if (r.koReadme) pages.push({ lang: "ko", file: "README.ko.md", path: `/${r.repo}/ko/` });
  return pages;
}

let REPO_PAGES = false;

function repoItem(r, lang) {
  const t = T[lang];
  const gh = `https://github.com/robfold/${r.repo}`;
  const pages = repoPages(r);
  // A landing page exists whether or not READMEs were synced; README pages only after a sync.
  const local = REPO_PAGES || Boolean(r.site);
  const own = local ? (pages.find((p) => p.lang === lang) ?? pages[0]).path : gh;
  const badge =
    lang === "en" && r.lang === "ko" ? ` <span class="badge">${t.korean}</span>`
    : lang === "ko" && r.lang === "en" && !r.koReadme && !r.site?.ko ? ` <span class="badge">${t.english}</span>`
    : "";
  const install = r.install
    ? `<div class="install"><code>${esc(r.install)}</code><button type="button" class="copy" data-copy="${esc(r.install)}">${t.copy}</button></div>`
    : "";
  const koHref = local && (!r.site || r.site.ko) ? `/${r.repo}/ko/` : `${gh}/blob/main/README.ko.md`;
  const ko = r.koReadme ? ` · <a href="${koHref}" hreflang="ko">${t.koReadme}</a>` : "";
  return `<li class="repo" id="${r.repo}">
<h4><a href="${own}">${esc(r.repo)}</a>${badge}</h4>
<p>${esc(r[lang])}</p>
${install}<p class="links"><a href="${gh}">GitHub</a>${ko}</p>
</li>`;
}

// README HTML comes from other repositories, so only an allowlist survives: no scripts, styles, frames,
// forms, or event attributes, and only http, https, mailto, or relative URLs. CSP is the second wall.
export function cleanReadme(html) {
  return sanitizeHtml(html, {
    allowedTags: [...new Set([...sanitizeHtml.defaults.allowedTags, "img", "h1", "h2", "details", "summary", "sub", "sup", "picture", "source"])],
    allowedAttributes: { a: ["href", "name", "title"], img: ["src", "alt", "title", "width", "height"], source: ["srcset", "media", "type"], th: ["align"], td: ["align"], "*": ["id"] },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: {},
    allowProtocolRelative: false,
  });
}

// Rewrite a rendered README for its page on this site: relative links and images, the README language
// switch, and links to a repo's old standalone site (any <repo>[-site].<sub>.workers.dev) all point here.
export function rewriteReadme(html, repo, repoNames) {
  const map = (url, attr) => {
    const own = url.match(/^https?:\/\/([a-z0-9-]+)\.[a-z0-9-]+\.workers\.dev(?:\/[^"']*)?$/i);
    if (own) {
      const name = own[1].replace(/-site$/, "");
      if (repoNames.has(name)) return `/${name}/`;
    }
    if (url === "" || url.startsWith("/") || url.startsWith("#") || /^[a-z][a-z0-9+.-]*:/i.test(url)) return url;
    const [path, hash] = url.split("#");
    const clean = posix.normalize(path.replace(/^\.\//, ""));
    const h = hash ? `#${hash}` : "";
    if (clean === "README.md") return `/${repo}/${h}`;
    if (clean === "README.ko.md") return `/${repo}/ko/${h}`;
    if (attr.toLowerCase() === "src") return `/${repo}/_files/${clean}`;
    return `https://github.com/robfold/${repo}/blob/HEAD/${clean}${h}`;
  };
  return html
    .replace(/<h1\b[^>]*>[\s\S]*?<\/h1>\s*/i, "")
    .replace(/\b(href|src)=(["'])([^"']*)\2/gi, (m, attr, q, url) => `${attr}=${q}${map(url, attr)}${q}`);
}

function repoPage(r, page, html, data) {
  const lang = page.lang;
  const t = T[lang];
  const twin = repoPages(r).find((p) => p.path !== page.path);
  const alts = [{ lang, path: page.path }];
  if (twin) alts.push({ lang: twin.lang, path: twin.path });
  alts.push({ lang: "x-default", path: (twin && twin.lang === "en" ? twin : page).path });
  const gh = `https://github.com/robfold/${r.repo}`;
  const install = r.install
    ? `<div class="install"><code>${esc(r.install)}</code><button type="button" class="copy" data-copy="${esc(r.install)}">${t.copy}</button></div>`
    : "";
  const body = `<article class="note readme">
<p class="note-meta"><a href="${t.home}#projects">${t.projects}</a> · <a href="${gh}">GitHub</a>${twin ? ` · <a href="${twin.path}" hreflang="${twin.lang}" lang="${twin.lang}">${t.other.label}</a>` : ""}</p>
<h1>${esc(r.repo)}</h1>
<p class="lede">${esc(r[lang])}</p>
${install}
<div class="readme-body">
${html}
</div>
</article>
<section class="cta" id="subscribe">
<h2>${t.cta}</h2>
<p>${t.ctaSub}</p>
${subscribeForm(lang)}
</section>`;
  return layout({ lang, path: page.path, title: `${r.repo} — Rob`, description: r[lang], body, data, alts });
}

// A doctrine skill is either a repo ("ste-ko") or one skill inside a repo ("solo-agent-guards/done-checklist").
export function skillRef(s) {
  const [repo, skill] = s.split("/");
  return skill
    ? { label: skill, url: `https://github.com/robfold/${repo}/tree/main/skills/${skill}` }
    : { label: repo, url: `https://github.com/robfold/${repo}` };
}

const skillLinks = (item, lang) => {
  const pub = item.skills.map((s) => skillRef(s)).map((r) => `<a href="${r.url}">${esc(r.label)}</a>`);
  const soon = (item.unreleased ?? []).map((s) => `<span class="soon">${esc(s)} <small>(${T[lang].notPublic})</small></span>`);
  return [...pub, ...soon].join(", ");
};

// Cover images in static/covers/<failure id>.webp, and the home hero image, for the current build.
let COVERS = new Set();
let HERO = false;
let KIT_IMG = false;

// Each failure has its own page, like an article: /failures/1/ … /failures/7/ and /failures/korean/.
const failureSlug = (item) => (item.n ? String(item.n) : "korean");
export const failurePath = (item, lang) => `${prefix(lang)}/failures/${failureSlug(item)}/`;
const failureId = (item) => (item.n ? `failure-${item.n}` : "failure-korean");
const failureNum = (item) => (item.n ? String(item.n).padStart(2, "0") : "+");

function coverImg(item, cls, eager) {
  const id = failureId(item);
  if (!COVERS.has(id)) return "";
  return `<img class="${cls}" src="/covers/${id}.webp" alt="" width="768" height="512" loading="${eager ? "eager" : "lazy"}" decoding="async">`;
}

// The letter sign-up, as on a writer's site: a title, one line about what comes, the form, the fine print.
// A page carries it once, because the form has a fixed id.
function letterBlock(lang, tag = "h2") {
  const t = T[lang];
  return `<section class="letter" id="subscribe">
<${tag} class="letter-title">${t.letterTitle}</${tag}>
<p class="letter-line">${t.letterLine}</p>
${subscribeForm(lang)}
<p class="fine">${t.letterFine}</p>
</section>`;
}

const kicker = (item, doctrine, lang) =>
  `<span class="num">${failureNum(item)}</span> · <span class="status status-${item.status}">${esc(doctrine.statusLabels[item.status][lang])}</span>`;

// Under each failure, the skills that fix it.
const byline = (item, lang) => `<p class="byline">${skillLinks(item, lang)}</p>`;

function failureEntry(item, doctrine, lang) {
  const c = item[lang];
  return `<li id="${failureId(item)}">
<p class="kicker">${kicker(item, doctrine, lang)}</p>
<h2><a href="${failurePath(item, lang)}">${esc(c.title)}</a></h2>
<p class="desc">${esc(c.rule)}</p>
${byline(item, lang)}
</li>`;
}

// /failures/: the seven failures and the Korean item, listed like a writer's essay index.
function failuresIndex(doctrine, data, lang) {
  const t = T[lang];
  const hero = doctrine.hero[lang];
  const path = `${prefix(lang)}/failures/`;
  const all = [...doctrine.failures, doctrine.korean];
  const body = `<article class="essays">
<h1>${esc(hero.title)}</h1>
<p class="intro">${esc(hero.lede)} ${t.failuresNote}</p>
${HERO ? `<img class="wide" src="/hero.webp" alt="" width="1536" height="1024" decoding="async">\n` : ""}<ol class="essay-list">
${all.map((x) => failureEntry(x, doctrine, lang)).join("\n")}
</ol>
</article>
${letterBlock(lang)}`;
  return layout({ lang, path, title: `${hero.title} — Rob`, description: hero.lede, body, data });
}

function skillEntry(s, data, lang) {
  const t = T[lang];
  const ref = skillRef(s);
  const [repoName, sub] = s.split("/");
  const repo = data.repos.find((r) => r.repo === repoName);
  const what = sub ? `${t.partOf} <a href="https://github.com/robfold/${repoName}">${esc(repoName)}</a>` : esc(repo?.[lang] ?? "");
  const install = repo?.install
    ? `<div class="install"><code>${esc(repo.install)}</code><button type="button" class="copy" data-copy="${esc(repo.install)}">${t.copy}</button></div>`
    : "";
  return `<li><h3><a href="${ref.url}">${esc(ref.label)}</a></h3><p>${what}</p>${install}</li>`;
}

// A failure's own page, laid out like an essay.
function failurePage(item, all, doctrine, data, lang) {
  const t = T[lang];
  const c = item[lang];
  const path = failurePath(item, lang);
  const other = lang === "en" ? "ko" : "en";
  const alts = [{ lang, path }, { lang: other, path: failurePath(item, other) }, { lang: "x-default", path: failurePath(item, "en") }];
  const i = all.indexOf(item);
  const link = (x, cls, label) =>
    x ? `<a class="${cls}" href="${failurePath(x, lang)}"><span>${label} · ${failureNum(x)}</span>${esc(x[lang].title)}</a>` : "<span></span>";
  const soon = (item.unreleased ?? []).map((s) => `<li><h3>${esc(s)}</h3><p>${t.notPublic}</p></li>`).join("");
  const body = `<article class="essay">
<p class="kicker"><a href="${prefix(lang)}/failures/">${t.failuresBack}</a> · ${kicker(item, doctrine, lang)}</p>
<h1>${esc(c.title)}</h1>
${c.scene ? `<p class="dek">${esc(c.scene)}</p>\n` : ""}${coverImg(item, "essay-img", true)}
<h2>${t.ruleLabel}</h2>
<p class="rule-text">${esc(c.rule)}</p>
<h2>${t.fixedBy}</h2>
<ul class="skill-list">
${item.skills.map((s) => skillEntry(s, data, lang)).join("\n")}${soon}
</ul>
<nav class="story-nav">${link(all[i - 1], "prev", t.prev)}${link(all[i + 1], "next", t.next)}</nav>
</article>
${letterBlock(lang)}`;
  return layout({ lang, path, title: `${c.title} — Rob`, description: c.scene || c.rule, body, data, alts });
}

// Notes live in notes/<slug>/en.md and notes/<slug>/ko.md with a small front matter block.
// Drafts never go in the repo; `draft: true` is skipped as a second guard.
export function parseNote(text, where) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error(`${where}: missing front matter`);
  const meta = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^"(.*)"$/, "$1");
  }
  return { meta, body: m[2] };
}

export async function loadNotes(dir) {
  if (!existsSync(dir)) return [];
  const notes = [];
  for (const slug of (await readdir(dir, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name)) {
    for (const lang of ["en", "ko"]) {
      const file = join(dir, slug, `${lang}.md`);
      if (!existsSync(file)) continue;
      const { meta, body } = parseNote(await readFile(file, "utf8"), `${slug}/${lang}.md`);
      if (meta.draft === "true") continue;
      notes.push({ slug, lang, title: meta.title, date: meta.date, summary: meta.summary, body });
    }
  }
  return notes;
}

export function validateNotes(notes) {
  const errors = [];
  for (const n of notes) {
    const id = `${n.slug}/${n.lang}`;
    if (!/^[a-z0-9][a-z0-9-]*$/.test(n.slug)) errors.push(`${id}: invalid slug`);
    if (RESERVED.has(n.slug) || n.slug === "feed.xml") errors.push(`${id}: reserved slug`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(n.date ?? "")) errors.push(`${id}: date must be YYYY-MM-DD`);
    if (!n.title || !n.summary) errors.push(`${id}: needs title and summary`);
  }
  if (errors.length) throw new Error(`notes are invalid:\n${errors.join("\n")}`);
}

const byDate = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.slug.localeCompare(b.slug));
const notePath = (n) => `${prefix(n.lang)}/notes/${n.slug}/`;

function noteList(notes) {
  return `<ol class="note-list">
${notes.map((n) => `<li><a href="${notePath(n)}"><span class="note-title">${esc(n.title)}</span></a><time datetime="${n.date}">${n.date}</time><p>${esc(n.summary)}</p></li>`).join("\n")}
</ol>`;
}

function notePage(n, all, data, lang) {
  const twin = all.find((o) => o.slug === n.slug && o.lang !== n.lang);
  const alts = [{ lang: n.lang, path: notePath(n) }];
  if (twin) alts.push({ lang: twin.lang, path: notePath(twin) });
  alts.push({ lang: "x-default", path: notePath(twin && twin.lang === "en" ? twin : n) });
  const t = T[lang];
  const body = `<article class="note">
<p class="note-meta"><a href="${prefix(lang)}/notes/">${t.notes}</a> · <time datetime="${n.date}">${n.date}</time>${twin ? ` · <a href="${notePath(twin)}" hreflang="${twin.lang}" lang="${twin.lang}">${t.other.label}</a>` : ""}</p>
<h1>${esc(n.title)}</h1>
${marked.parse(n.body)}
</article>
<section class="cta" id="subscribe">
<h2>${t.cta}</h2>
<p>${t.ctaSub}</p>
${subscribeForm(lang)}
</section>`;
  return layout({ lang, path: notePath(n), title: `${n.title} — Rob`, description: n.summary, body, data, alts });
}

function notesIndex(notes, data, lang) {
  const t = T[lang];
  const body = `<h1>${t.notes}</h1>
${noteList(notes)}`;
  return layout({ lang, path: `${prefix(lang)}/notes/`, title: `${t.notes} — Rob`, description: T[lang].description, body, data });
}

function notesFeed(notes, data, lang) {
  const o = data.site.origin;
  const base = `${o}${prefix(lang)}/notes/`;
  const updated = `${notes[0].date}T00:00:00Z`;
  const entries = notes
    .map((n) => `<entry><title>${esc(n.title)}</title><link href="${o}${notePath(n)}"/><id>${o}${notePath(n)}</id><updated>${n.date}T00:00:00Z</updated><summary>${esc(n.summary)}</summary></entry>`)
    .join("\n");
  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="${lang}">
<title>Rob — ${T[lang].notes}</title>
<link href="${base}"/>
<link rel="self" href="${base}feed.xml"/>
<id>${base}</id>
<updated>${updated}</updated>
<author><name>Rob</name></author>
${entries}
</feed>
`;
}

function homePage(data, doctrine, lang, notes = []) {
  const t = T[lang];
  const p = prefix(lang);
  const groups = data.groups
    .map((g) => {
      const items = data.repos.filter((r) => r.group === g.id);
      if (!items.length) return "";
      return `<div class="group" id="${g.id}">
<h3>${esc(g[lang])}</h3>
<ul class="repos">
${items.map((r) => repoItem(r, lang)).join("\n")}
</ul>
</div>`;
    })
    .join("\n");
  // A writer's personal page: the letter first, then the one thing for sale, then who Rob is, then everything he made.
  const body = `${letterBlock(lang, "h1")}
<section class="feature">
${KIT_IMG ? `<a class="feature-img" href="${p}/kit/" tabindex="-1" aria-hidden="true"><img src="/kit.webp" alt="" width="1536" height="1024" decoding="async"></a>\n` : ""}<div class="feature-text">
<h2><a href="${p}/kit/">${t.kitTitle}</a></h2>
<p class="feature-sub">${t.kitSub}</p>
<p class="feature-meta">${t.kitMeta}</p>
<p>${t.kitBody}</p>
<p><a class="btn" href="${p}/kit/">${t.kitCta}</a></p>
</div>
</section>
<section class="about" id="about">
<div class="avatar" aria-hidden="true">R</div>
<div class="about-text">
${t.bio(p).map((x) => `<p>${x}</p>`).join("\n")}
</div>
</section>
${notes.length ? `<section class="latest-notes" id="notes">
<h2>${t.latestNotes}</h2>
${noteList(notes.slice(0, 3))}
<p><a href="${p}/notes/">${t.allNotes}</a></p>
</section>\n` : ""}<section class="projects" id="projects">
<h2>${t.toolsTitle}</h2>
<p class="projects-sub">${t.projectsSub(data.repos.length)}</p>
${groups}
</section>
<p class="thanks">${t.thanks}</p>`;
  return layout({ lang, path: t.home, title: t.title, description: t.description, body, data });
}

const PAGES = {
  privacy: {
    en: {
      title: "Privacy — Rob",
      body: `<h1>Privacy</h1>
<p>Subscribing is optional. Everything on this site works without it.</p>
<h2>What I keep</h2>
<p>If you subscribe: your email address, the language you picked, when you subscribed, which version of this notice you agreed to, and when you confirmed. Nothing else. There are no cookies, analytics, or ads on this site.</p>
<h2>Why</h2>
<p>To email you when a new skill, tool, or note ships, and later about things I make. For the kit waitlist, the update is a single launch notice. Before the first update, I email you once to confirm the address. Until you confirm, you get nothing else.</p>
<h2>How long</h2>
<p>Until you unsubscribe. Unsubscribing deletes your address.</p>
<p>One exception: after a confirmation email goes out, a scrambled form of the address is kept for one day, even if you unsubscribe, so that this form cannot be used to flood someone's inbox. It cannot be turned back into the address, and it is deleted after a day.</p>
<h2>Where</h2>
<p>In a database on Cloudflare, which also serves this site. Emails go out through Cloudflare's email service. Like any web host, Cloudflare processes request logs to run the site. I do not sell or share the list.</p>
<h2>Your choice</h2>
<p>You can refuse. If you do, you only miss the emails. You can <a href="/unsubscribe/">unsubscribe</a> at any time.</p>
<p>Questions: open an issue at <a href="https://github.com/robfold/robfold.dev/issues">github.com/robfold/robfold.dev</a>.</p>
<p class="meta">Version ${CONSENT_VERSION}</p>`,
    },
    ko: {
      title: "개인정보 안내 — Rob",
      body: `<h1>개인정보 안내</h1>
<p>구독은 선택입니다. 구독하지 않아도 이 사이트의 모든 것을 쓸 수 있습니다.</p>
<h2>수집 항목</h2>
<p>구독하면 이메일 주소, 고른 언어, 구독한 때, 동의한 안내문 판, 확인한 때를 보관합니다. 그 밖에는 없습니다. 이 사이트에는 쿠키, 방문 분석, 광고가 없습니다.</p>
<h2>이용 목적</h2>
<p>새 스킬, 도구, 글이 나오면 메일로 알리고, 나중에 제가 만드는 것을 알리기 위해서입니다. 키트 대기 명단에는 출시 소식을 한 번 알립니다. 첫 소식을 보내기 전에 주소를 확인하는 메일을 한 번 보냅니다. 확인하기 전에는 다른 메일을 보내지 않습니다.</p>
<h2>보유 기간</h2>
<p>구독을 해지할 때까지입니다. 해지하면 이메일 주소를 지웁니다.</p>
<p>예외가 하나 있습니다. 확인 메일을 보내면, 해지하더라도 주소를 알아볼 수 없게 뒤섞은 값을 하루 동안 남깁니다. 이 폼으로 남의 메일함에 메일을 쏟아붓지 못하게 하려는 것입니다. 이 값으로는 주소를 되살릴 수 없고, 하루가 지나면 지웁니다.</p>
<h2>보관 위치</h2>
<p>이 사이트를 제공하는 Cloudflare의 데이터베이스에 보관합니다. 메일은 Cloudflare의 메일 서비스로 보냅니다. 다른 웹 호스팅처럼 Cloudflare는 사이트를 운영하려고 접속 기록을 처리합니다. 목록을 팔거나 남에게 주지 않습니다.</p>
<h2>동의를 거부할 권리</h2>
<p>동의하지 않아도 됩니다. 거부하면 메일을 받지 못하는 것 말고는 불이익이 없습니다. 언제든 <a href="/ko/unsubscribe/">구독을 해지</a>할 수 있습니다.</p>
<p>문의: <a href="https://github.com/robfold/robfold.dev/issues">github.com/robfold/robfold.dev</a>에 이슈를 남겨 주세요.</p>
<p class="meta">판 ${CONSENT_VERSION}</p>`,
    },
  },
  // Same page for new and known addresses, so the form does not reveal who is on the list.
  subscribed: {
    en: { title: "Check your inbox — Rob", body: `<h1>Check your inbox</h1><p>I sent a confirmation link to that address, unless it is already confirmed. Open the link to finish subscribing.</p><p>If you already receive general updates, your subscription stays the same. Signing up with that address won’t add it to the launch list.</p><p>Nothing there? Look in spam, or try again tomorrow.</p><p><a href="/">Back to Rob</a></p>` },
    ko: { title: "메일함을 확인하세요 — Rob", body: `<h1>메일함을 확인하세요</h1><p>그 주소로 확인 링크를 보냈습니다. 이미 확인한 주소라면 보내지 않습니다. 링크를 열어 확인하면 구독이 끝납니다.</p><p>이미 일반 소식을 구독 중이라면 기존 구독은 그대로 유지됩니다. 같은 주소로 신청해도 출시 알림 대기 명단에 따로 추가되지 않습니다.</p><p>메일이 없으면 스팸함을 보거나 내일 다시 신청하세요.</p><p><a href="/ko/">처음으로</a></p>` },
  },
  // The confirmation link opens this page and the Worker fills in the hidden fields. Mail scanners
  // open links on their own, so only the button press confirms.
  confirm: {
    en: {
      title: "Confirm — Rob",
      body: `<h1>Confirm your subscription</h1><p>One click and you're on the list.</p>
<form class="subscribe" method="post" action="/api/confirm"><input type="hidden" name="lang" value="en"><input type="hidden" name="e"><input type="hidden" name="t"><button type="submit">Confirm</button></form>`,
    },
    ko: {
      title: "구독 확인 — Rob",
      body: `<h1>구독을 확인하세요</h1><p>버튼을 누르면 구독이 끝납니다.</p>
<form class="subscribe" method="post" action="/api/confirm"><input type="hidden" name="lang" value="ko"><input type="hidden" name="e"><input type="hidden" name="t"><button type="submit">확인하기</button></form>`,
    },
  },
  confirmed: {
    en: { title: "Subscribed — Rob", body: `<h1>You're subscribed</h1><p>Your email address is confirmed.</p><p>Changed your mind? <a href="/unsubscribe/">Unsubscribe</a>.</p><p><a href="/">Back to Rob</a></p>` },
    ko: { title: "구독 완료 — Rob", body: `<h1>구독했습니다</h1><p>이메일 주소를 확인했습니다.</p><p>마음이 바뀌면 <a href="/ko/unsubscribe/">구독을 해지</a>하세요.</p><p><a href="/ko/">처음으로</a></p>` },
  },
  "confirm-error": {
    en: { title: "Link did not work — Rob", body: `<h1>That link didn't work</h1><p>It may be cut off, or the address was removed from the list. Subscribe again to get a new link.</p><p><a href="/#subscribe">Subscribe</a></p>` },
    ko: { title: "링크 오류 — Rob", body: `<h1>링크가 작동하지 않았습니다</h1><p>링크가 잘렸거나, 목록에서 지운 주소일 수 있습니다. 다시 신청하면 새 링크를 보냅니다.</p><p><a href="/ko/#subscribe">다시 신청</a></p>` },
  },
  "subscribe-error": {
    en: { title: "Not subscribed — Rob", body: `<h1>That didn't go through</h1><p>Enter a valid email address and tick the consent box, then try again.</p><p><a href="/#subscribe">General updates</a> · <a href="/kit/#subscribe-form">Kit launch list</a></p>` },
    ko: { title: "구독 실패 — Rob", body: `<h1>구독하지 못했습니다</h1><p>올바른 이메일 주소를 넣고 동의 칸을 체크한 뒤 다시 시도하세요.</p><p><a href="/ko/#subscribe">일반 구독</a> · <a href="/ko/kit/#subscribe-form">키트 출시 알림</a></p>` },
  },
  unsubscribe: {
    en: {
      title: "Unsubscribe — Rob",
      body: `<h1>Unsubscribe</h1><p>Enter the address you subscribed with. It will be deleted.</p>
<form class="subscribe" method="post" action="/api/unsubscribe"><input type="hidden" name="lang" value="en"><label for="email">Email</label><div class="row"><input id="email" name="email" type="email" required maxlength="254" autocomplete="email"><button type="submit">Unsubscribe</button></div></form>`,
    },
    ko: {
      title: "구독 해지 — Rob",
      body: `<h1>구독 해지</h1><p>구독한 이메일 주소를 넣으세요. 주소를 지웁니다.</p>
<form class="subscribe" method="post" action="/api/unsubscribe"><input type="hidden" name="lang" value="ko"><label for="email">이메일</label><div class="row"><input id="email" name="email" type="email" required maxlength="254" autocomplete="email"><button type="submit">해지하기</button></div></form>`,
    },
  },
  unsubscribed: {
    en: { title: "Unsubscribed — Rob", body: `<h1>Done</h1><p>If that address was on the list, it is deleted now.</p><p><a href="/">Back to Rob</a></p>` },
    ko: { title: "해지 완료 — Rob", body: `<h1>해지했습니다</h1><p>그 주소가 목록에 있었다면 지금 지웠습니다.</p><p><a href="/ko/">처음으로</a></p>` },
  },
};

function llmsTxt(data, notes = []) {
  const lines = [
    "# Rob",
    "",
    "> Open-source skills and tools for working with AI coding agents. Source: https://github.com/robfold",
    "",
  ];
  for (const g of data.groups) {
    const items = data.repos.filter((r) => r.group === g.id);
    if (!items.length) continue;
    lines.push(`## ${g.en}`, "");
    for (const r of items) {
      const install = r.install ? ` Install: \`${r.install}\`` : "";
      const lang = r.lang === "ko" ? " (Korean)" : "";
      lines.push(`- [${r.repo}](https://github.com/robfold/${r.repo})${lang}: ${r.en}${install}`);
    }
    lines.push("");
  }
  const en = notes.filter((n) => n.lang === "en");
  if (en.length) {
    lines.push("## Notes", "");
    for (const n of en) lines.push(`- [${n.title}](${data.site.origin}${notePath(n)}): ${n.summary}`);
    lines.push("");
  }
  lines.push("## Optional", "", `- [Agent Team Kit](${data.site.origin}/kit/)`, `- [Privacy](${data.site.origin}/privacy/)`, `- [Machine-readable list](${data.site.origin}/skills.json)`, "");
  return lines.join("\n");
}

// The GitHub profile README (robfold/robfold), generated from the same sources as the site.
// Same order as the home page: who Rob is, the letter, the kit, everything he made, then the failures as one link.
export function profileReadme(data, doctrine) {
  const origin = data.site.origin;
  const t = T.en;
  const plain = (html) => html.replace(/<a href="([^"]+)">([^<]+)<\/a>/g, (m, href, text) => `[${text}](${href.startsWith("/") ? origin + href : href})`);
  const [intro, work] = t.bio("");
  const groups = data.groups
    .map((g) => {
      const items = data.repos.filter((r) => r.group === g.id);
      if (!items.length) return null;
      return `**${g.en}**: ${items.map((r) => `[${r.repo}](https://github.com/robfold/${r.repo})`).join(" · ")}`;
    })
    .filter(Boolean);
  return [
    "## Rob",
    "",
    `${plain(intro)} ${plain(work)}`,
    "",
    `**[robfold.dev](${origin}/)** · [한국어](${origin}/ko/) · [Get the letter](${origin}/#subscribe)`,
    "",
    `### ${t.kitTitle}`,
    "",
    `${t.kitBody} ${t.kitMeta.replace(/ · /g, ", ")}: [get notified at launch](${origin}/kit/).`,
    "",
    `### ${t.toolsTitle}`,
    "",
    ...groups.flatMap((line) => [line, ""]),
    `Most of these started with something going wrong in my own work: [the seven failures](${origin}/failures/).`,
    "",
    `<sub>Generated from [robfold.dev](https://github.com/robfold/robfold.dev).</sub>`,
    "",
  ].join("\n");
}

function sitemap(data, notes = [], doctrine = null) {
  const langs = [...new Set(notes.map((n) => n.lang))];
  const listed = (r) => (r.site ? r.site.index : REPO_PAGES);
  const repoPaths = data.repos.filter(listed).flatMap((r) => repoPages(r).map((p) => p.path));
  const failurePaths = doctrine ? ["/failures/", "/ko/failures/", ...[...doctrine.failures, doctrine.korean].flatMap((x) => [failurePath(x, "en"), failurePath(x, "ko")])] : [];
  const paths = ["/", "/ko/", "/kit/", "/ko/kit/", "/privacy/", "/ko/privacy/", ...failurePaths, ...repoPaths, ...langs.map((l) => `${prefix(l)}/notes/`), ...notes.map(notePath)];
  const urls = paths.map((p) => `  <url><loc>${data.site.origin}${p}</loc></url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

// Fonts are self-hosted so visitors' browsers never call a third-party font server (see the privacy page).
async function copyFonts(outDir) {
  const nm = join(ROOT, "node_modules");
  const pret = join(nm, "pretendard", "dist", "web", "variable");
  const pretOut = join(outDir, "fonts", "pretendard");
  await cp(join(pret, "woff2-dynamic-subset"), join(pretOut, "woff2-dynamic-subset"), { recursive: true });
  await copyFile(join(pret, "pretendardvariable-dynamic-subset.css"), join(pretOut, "pretendardvariable-dynamic-subset.css"));
  // Literata (reading serif) and Fira Sans (small labels) for Latin, Noto Serif KR for Hangul.
  // Each stylesheet keeps its unicode ranges, so a page downloads only the slices it uses.
  // Only the files a stylesheet names are copied.
  const faces = [
    { dir: "literata", pkg: join("@fontsource-variable", "literata"), css: ["standard.css", "standard-italic.css"] },
    { dir: "fira-sans", pkg: join("@fontsource", "fira-sans"), css: ["500.css", "700.css"] },
    { dir: "noto-serif-kr", pkg: join("@fontsource-variable", "noto-serif-kr"), css: ["wght.css"] },
  ];
  for (const { dir, pkg, css } of faces) {
    const src = join(nm, pkg);
    const out = join(outDir, "fonts", dir);
    const text = (await Promise.all(css.map((f) => readFile(join(src, f), "utf8")))).join("\n");
    await mkdir(join(out, "files"), { recursive: true });
    for (const [, file] of text.matchAll(/url\(\.\/files\/([^)]+)\)/g)) await copyFile(join(src, "files", file), join(out, "files", file));
    await writeFile(join(out, `${dir}.css`), text);
    await copyFile(join(src, "LICENSE"), join(out, "LICENSE.txt"));
  }
  // The pretendard package ships its notice only in the CSS header; the OFL 1.1 body is the same text Literata ships.
  const ofl = await readFile(join(nm, "@fontsource-variable", "literata", "LICENSE"), "utf8");
  const oflBody = ofl.slice(ofl.indexOf("This Font Software is licensed"));
  await writeFile(join(pretOut, "LICENSE.txt"), `Copyright (c) 2021 Kil Hyung-jin, with Reserved Font Name Pretendard.\nhttps://github.com/orioncactus/pretendard\n\n${oflBody}`);
}

export async function build({ outDir = join(ROOT, "public"), data, doctrine, notesDir = join(ROOT, "notes"), contentDir = join(ROOT, "content", "repos") } = {}) {
  data ??= JSON.parse(await readFile(join(ROOT, "skills.json"), "utf8"));
  doctrine ??= JSON.parse(await readFile(join(ROOT, "doctrine.json"), "utf8"));
  validate(data);
  validateDoctrine(doctrine, data);
  const manifestFile = join(contentDir, "manifest.json");
  REPO_PAGES = existsSync(manifestFile);
  const manifest = REPO_PAGES ? JSON.parse(await readFile(manifestFile, "utf8")) : null;
  if (manifest) {
    const missing = data.repos.filter((r) => !manifest.repos[r.repo]).map((r) => r.repo);
    if (missing.length) throw new Error(`content/repos is missing ${missing.join(", ")}; run npm run sync`);
  }
  const notes = (await loadNotes(notesDir)).sort(byDate);
  validateNotes(notes);
  const notesIn = (lang) => notes.filter((n) => n.lang === lang);
  NOTES_BY_LANG = { en: notesIn("en").length, ko: notesIn("ko").length };
  const coverDir = join(ROOT, "static", "covers");
  COVERS = new Set(existsSync(coverDir) ? (await readdir(coverDir)).filter((f) => f.endsWith(".webp")).map((f) => f.slice(0, -5)) : []);
  HERO = existsSync(join(ROOT, "static", "hero.webp"));
  KIT_IMG = existsSync(join(ROOT, "static", "kit.webp"));
  await rm(outDir, { recursive: true, force: true });
  const write = async (rel, content) => {
    const file = join(outDir, rel);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, content);
  };
  for (const lang of ["en", "ko"]) {
    await write(`${prefix(lang).slice(1)}/index.html`.replace(/^\//, ""), homePage(data, doctrine, lang, notesIn(lang)));
    const stories = [...doctrine.failures, doctrine.korean];
    for (const item of stories) await write(`${failurePath(item, lang).slice(1)}index.html`, failurePage(item, stories, doctrine, data, lang));
    await write(`${prefix(lang).slice(1)}${lang === "ko" ? "/" : ""}failures/index.html`, failuresIndex(doctrine, data, lang));
    const kitPath = `${prefix(lang)}/kit/`;
    await write(`${kitPath.slice(1)}index.html`, layout({ lang, path: kitPath, title: lang === "en" ? "Agent Team Kit — Rob" : "에이전트 팀 키트 — Rob", description: lang === "en" ? "An installable operating kit for an AI agent team." : "AI 에이전트 팀을 위한 설치형 운영 키트.", body: kit[lang] + subscribeForm(lang, KIT_WAITLIST_VERSION), data }));
    for (const [slug, page] of Object.entries(PAGES)) {
      const p = page[lang];
      const path = `${prefix(lang)}/${slug}/`;
      await write(`${path.slice(1)}index.html`, layout({ lang, path, title: p.title, description: T[lang].description, body: p.body, data }));
    }
  }
  for (const lang of ["en", "ko"]) {
    const list = notesIn(lang);
    if (!list.length) continue;
    const base = `${prefix(lang).slice(1)}${lang === "ko" ? "/" : ""}notes/`;
    await write(`${base}index.html`, notesIndex(list, data, lang));
    await write(`${base}feed.xml`, notesFeed(list, data, lang));
    for (const n of list) await write(`${base}${n.slug}/index.html`, notePage(n, notes, data, lang));
  }
  if (manifest) {
    const names = new Set(data.repos.map((r) => r.repo));
    for (const r of data.repos) {
      if (r.site) continue;
      for (const page of repoPages(r)) {
        const md = await readFile(join(contentDir, r.repo, page.file), "utf8");
        const html = rewriteReadme(cleanReadme(marked.parse(md)), r.repo, names);
        await write(`${page.path.slice(1)}index.html`, repoPage(r, page, html, data));
      }
      for (const img of manifest.repos[r.repo].images) {
        await mkdir(dirname(join(outDir, r.repo, "_files", img)), { recursive: true });
        await copyFile(join(contentDir, r.repo, "files", img), join(outDir, r.repo, "_files", img));
      }
    }
  }
  const redirects = data.repos.flatMap((r) => (r.aliases ?? []).flatMap((a) => [`/${a} /${r.repo}/ 301`, `/${a}/ /${r.repo}/ 301`]));
  if (redirects.length) await write("_redirects", redirects.join("\n") + "\n");
  await write("404.html", layout({ lang: "en", path: "/404", title: "Not found — Rob", description: T.en.description, body: `<h1>Not found</h1><p><a href="/">Rob</a> · <a href="/ko/" lang="ko">한국어</a></p>`, data }));
  await write("llms.txt", llmsTxt(data, notes));
  await write("skills.json", JSON.stringify(data, null, 2) + "\n");
  await write("sitemap.xml", sitemap(data, notes, doctrine));
  // A landing page that is not ready for search (site.index false) stays out of crawling, as it did on its old address.
  const unlisted = data.repos.filter((r) => r.site && !r.site.index).map((r) => `Disallow: /${r.repo}/\n`).join("");
  await write("robots.txt", `User-agent: *\nAllow: /\nDisallow: /api/\n${unlisted}\nSitemap: ${data.site.origin}/sitemap.xml\n`);
  for (const f of ["styles.css", "copy.js", "favicon.svg", "favicon-32.png", "apple-touch-icon.png", "og-en.png", "og-ko.png"]) {
    await copyFile(join(ROOT, "static", f), join(outDir, f));
  }
  if (COVERS.size) await cp(coverDir, join(outDir, "covers"), { recursive: true });
  if (HERO) await copyFile(join(ROOT, "static", "hero.webp"), join(outDir, "hero.webp"));
  if (KIT_IMG) await copyFile(join(ROOT, "static", "kit.webp"), join(outDir, "kit.webp"));
  await copyFonts(outDir);
  return outDir;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const out = await build();
  console.log(`built ${out}`);
}
