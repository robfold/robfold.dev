import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build, validate, profileReadme } from "../scripts/build.mjs";

// Builds here run without synced READMEs unless a test provides them.
const NO_CONTENT = join(tmpdir(), "robfold-no-synced-readmes");

const source = JSON.parse(await readFile(new URL("../skills.json", import.meta.url), "utf8"));
const clone = () => structuredClone(source);

test("both home pages show STE-KO then intent-interview and preserve legacy anchors", async () => {
  const out = await mkdtemp(join(tmpdir(), "robfold-build-"));
  try {
    await build({ outDir: out, data: clone(), contentDir: NO_CONTENT });
    for (const [file, lang] of [["index.html", "en"], [join("ko", "index.html"), "ko"]]) {
      const html = await readFile(join(out, file), "utf8");
      assert.match(html, /<h1 class="seed-text seed-text--textStyle_t6Bold">Rob<\/h1>/);
      assert.ok(html.includes('href="https://github.com/robfold/ste-ko">STE-KO'));
      assert.ok(html.includes('href="https://github.com/robfold/ste-ko/blob/v0.8.0/SPEC.md#62-'));
      const projects = html.match(/<div id="projects">([\s\S]+?)<\/div>/)[1];
      assert.deepEqual([...projects.matchAll(/<h2 id="([^"]+)"/g)].map(m => m[1]), ["ste-ko", "intent-interview"]);
      assert.ok(projects.includes('href="https://github.com/robfold/intent-interview">intent-interview'));
      assert.ok(projects.includes('href="https://github.com/robfold/intent-interview/blob/main/examples/sales.ko.md">'));
      assert.ok(projects.includes(lang === "ko" ? "영업팀 대화 예시" : "Read the sales interview in Korean"));
      if (lang === "ko") {
        assert.ok(projects.includes("“로그는 아직 못 봤어”를"));
        assert.ok(projects.includes("“영업팀 화면이 필요해”라고 하면,"));
      }
      assert.ok(html.includes('href="https://github.com/robfold"'));
      assert.ok(html.includes('href="/profile.css"') && html.includes('href="/seed-profile.css"'));
      const intro = html.match(/<p id="work" class="seed-text seed-text--textStyle_articleBody">(.*?)<\/p>/)?.[1];
      assert.ok(intro);
      const credit = html.match(/<footer>\s*<p class="seed-text seed-text--textStyle_articleBody">(.+?)<\/p>/)?.[1];
      assert.ok(credit?.includes('<a href="https://seed-design.io/">SEED Design</a>'));
      assert.ok(credit.includes(lang === "ko" ? "한글 본문의 줄 간격" : "line spacing for Korean text"));
      assert.equal(html.match(/seed-text--textStyle_articleBody/g).length, 6);
      const parts = [...intro.matchAll(/<span>([^<]+)<\/span>/g)].map(m => m[1]);
      assert.equal(parts.join(" "), html.match(/<meta name="description" content="([^"]+)"/)?.[1]);
      if (lang === "ko") assert.deepEqual(parts, [
        "제품을 만들고 알리는 일을 합니다.", "누가 무엇에 돈을 내는지 살피고,", "반복되는 일은 AI와 코드로 줄입니다."
      ]);
      assert.ok(html.includes('src="/rob-r.webp"'));
      assert.ok(html.includes(lang === "ko" ? 'hreflang="en" href="/">English' : 'hreflang="ko" href="/ko/">한국어'));
      assert.doesNotMatch(html, /<script(?! type="application\/ld\+json")\b|<details|<textarea|id="theme"|class="sample"|\/ste-ko-check\/|\/design\/|\/releases\//);
      for (const id of ["work", "log", "projects", "subscribe"]) assert.ok(html.includes(`id="${id}"`));
      assert.doesNotMatch(html, /href="#subscribe"|<script(?! type="application\/ld\+json")(?![^>]*src=)|<style\b|noindex/);
      assert.equal(html.split('id="subscribe-form"').length - 1, 1);
      assert.doesNotMatch(html, /\/kit\/|키트|Agent Team Kit|\$29|class="kit-box"|latest-notes|\/bookclub\/|\/skills\.json|\/llms\.txt|\/failures/);
      for (const r of source.repos) {
        if (r.repo !== "ste-ko") assert.ok(!html.includes("/" + r.repo + "/") && !html.includes("robfold/" + r.repo + '"') && !html.includes('id="' + r.repo + '"'), lang + " lists " + r.repo);
      }
      const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
      const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
      assert.deepEqual(dupes, [], `${lang} duplicate ids`);
    }
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});

test("the old failure pages are gone and their addresses go to the home page", async () => {
  const out = await mkdtemp(join(tmpdir(), "robfold-build-"));
  try {
    await build({ outDir: out, data: clone(), contentDir: NO_CONTENT });
    const redirects = await readFile(join(out, "_redirects"), "utf8");
    for (const line of ["/failures / 301", "/failures/* / 301", "/ko/failures /ko/ 301", "/ko/failures/* /ko/ 301"]) assert.ok(redirects.includes(line), line);
    await assert.rejects(readFile(join(out, "failures", "index.html")));
    await assert.rejects(readFile(join(out, "covers", "failure-1.webp")));
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});

test("the GitHub profile lists Rob's interests and contact links independently of the project catalog", () => {
  const data = clone();
  const md = profileReadme(data);
  assert.deepEqual(md.trim().split("\n"), [
    "- 사람들이 무엇에 돈을 내는지 연구합니다.",
    "- AI와 코드로 반복되는 업무를 줄입니다.",
    "- AI가 사람의 의도를 정확히 이해하고 전달하는 방법에 관심이 있습니다.",
    "",
    "[Website](https://robfold.dev/ko/) · [Blog](https://robfold.dev/ko/notes/) · [X](https://x.com/robfold) · [Email](mailto:rob@robfold.dev)",
  ]);
  data.repos = [];
  data.featured = [];
  assert.equal(profileReadme(data), md);
});

test("every page carries the R. mark icons and a link-preview image in its language", async () => {
  const out = await mkdtemp(join(tmpdir(), "robfold-build-"));
  try {
    await build({ outDir: out, data: clone(), contentDir: NO_CONTENT });
    for (const f of ["favicon.svg", "favicon-32.png", "apple-touch-icon.png", "og-en.png", "og-ko.png"]) await readFile(join(out, f));
    for (const [file, lang] of [["index.html", "en"], [join("ko", "index.html"), "ko"], [join("privacy", "index.html"), "en"], [join("ko", "privacy", "index.html"), "ko"]]) {
      const html = await readFile(join(out, file), "utf8");
      assert.ok(html.includes(`<meta property="og:image" content="https://robfold.dev/og-${lang}.png">`), `${file} og:image`);
      assert.ok(html.includes('<link rel="apple-touch-icon" href="/apple-touch-icon.png">'), `${file} touch icon`);
    }
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});

test("every page footer carries the contact address", async () => {
  const out = await mkdtemp(join(tmpdir(), "robfold-build-"));
  try {
    await build({ outDir: out, data: clone(), contentDir: NO_CONTENT });
    const link = 'href="mailto:rob@robfold.dev">';
    for (const file of ["index.html", join("ko", "index.html"), join("privacy", "index.html"), join("ko", "privacy", "index.html"), join("kit", "index.html"), join("ko", "kit", "index.html")]) {
      const html = await readFile(join(out, file), "utf8");
      const footer = html.slice(html.indexOf("<footer>"), html.indexOf("</footer>"));
      assert.ok(footer.includes(link) && footer.includes("rob@robfold.dev</"), `${file} footer contact`);
    }
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});

test("fonts are self-hosted with their licenses", async () => {
  const out = await mkdtemp(join(tmpdir(), "robfold-build-"));
  try {
    await build({ outDir: out, data: clone(), contentDir: NO_CONTENT });
    const pret = await readFile(join(out, "fonts", "pretendard", "LICENSE.txt"), "utf8");
    assert.match(pret, /Pretendard/);
    assert.match(pret, /SIL OPEN FONT LICENSE/i);
    const css = await readFile(join(out, "fonts", "pretendard", "pretendardvariable-dynamic-subset.css"), "utf8");
    assert.doesNotMatch(css, /url\(\s*['"]?https?:/, "font files must load from this site, not a remote server");
    for (const pkg of ["literata", "fira-sans", "noto-serif-kr"]) {
      assert.match(await readFile(join(out, "fonts", pkg, "LICENSE.txt"), "utf8"), /SIL OPEN FONT LICENSE/i, `${pkg} license`);
      const serif = await readFile(join(out, "fonts", pkg, `${pkg}.css`), "utf8");
      assert.doesNotMatch(serif, /url\(\s*['"]?https?:/, `${pkg} must load from this site`);
      // Every file the stylesheet names is there.
      for (const [, file] of serif.matchAll(/url\(\.\/files\/([^)]+)\)/g)) await readFile(join(out, "fonts", pkg, "files", file));
    }
    const home = await readFile(join(out, "index.html"), "utf8");
    for (const [, href] of home.matchAll(/<link rel="(?:stylesheet|preload)" href="(\/fonts\/[^"]+)"/g)) await readFile(join(out, href));
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});

test("the full catalog remains available to tools without appearing on the home pages", async () => {
  const out = await mkdtemp(join(tmpdir(), "robfold-build-"));
  try {
    await build({ outDir: out, data: clone(), contentDir: NO_CONTENT });
    const en = await readFile(join(out, "index.html"), "utf8");
    const ko = await readFile(join(out, "ko", "index.html"), "utf8");
    const llms = await readFile(join(out, "llms.txt"), "utf8");
    for (const r of source.repos) {
      assert.ok(llms.includes(`[${r.repo}](https://github.com/robfold/${r.repo})`), `llms missing ${r.repo}`);
    }
    assert.match(en, /<html lang="en" data-seed-color-mode="light-only">/);
    assert.match(ko, /<html lang="ko" data-seed-color-mode="light-only">/);
    assert.deepEqual(JSON.parse(await readFile(join(out, "skills.json"), "utf8")), source);
    assert.deepEqual(source.featured.map(f => f.repo), ["ste-ko"]);
    assert.doesNotMatch(llms, /Agent Team Kit|\/kit\//);
    const sitemap = await readFile(join(out, "sitemap.xml"), "utf8");
    // These pages exist even when repository READMEs have not been synced.
    const club = JSON.parse(await readFile(new URL("../scripts/club.json", import.meta.url), "utf8"));
    assert.equal(club.books.length, 33);
    for (const b of club.books) {
      const html = await readFile(join(out, "bookclub", b.slug, "index.html"), "utf8");
      assert.ok(!html.includes(`href="null"`));
    }
    assert.equal(club.debates.length, 8);
    assert.equal(club.stages.length, 12);
    const expectedPaths = [
      "/bookclub/", "/bookclub/marketing/",
      ...club.books.map(b=>"/bookclub/"+b.slug+"/"),
      ...club.debates.map((_,i)=>"/bookclub/issues/"+String(i+1).padStart(2,"0")+"/"),
      "/", "/ko/", "/design/", "/ko/design/", "/privacy/", "/ko/privacy/", "/kit/", "/ko/kit/",
      "/lane-desk/", "/ste-ko-check/", "/ste-ko-check/en/", "/ste-ko/", "/ste-ko/en/",
      "/ko/notes/", "/ko/notes/lane-desk-first-window/",
      "/ko/notes/emdash-01/", "/ko/notes/emdash-02/", "/ko/notes/emdash-navigation/",
    ];
    for (const episode of ["01", "02"]) {
      const url = "/ko/notes/emdash-" + episode + "/";
      const page = await readFile(join(out, url, "index.html"), "utf8");
      assert.ok(page.includes('rel="canonical" href="https://robfold.dev' + url + '"'));
      assert.ok(page.includes('src="/emdash/' + episode + '.js"'));
      assert.ok(page.includes('href="/ko/notes/emdash-' + (episode === "01" ? "02" : "01") + '/"'));
      assert.doesNotMatch(page, /<style\b|\sstyle=|<script(?![^>]*src=)|noindex|file:\/\/|\/Users\//);
      for (const [, asset] of page.matchAll(/(?:src|href)="(\/emdash\/[^"]+)"/g)) {
        await readFile(join(out, asset));
      }
    }
    const extra = await readFile(join(out, "ko/notes/emdash-navigation/index.html"), "utf8");
    assert.ok(extra.includes('href="/emdash/navigation.css"'));
    await readFile(join(out, "emdash/navigation.css"));
    assert.ok(extra.includes("<b>별편</b>"));
    assert.doesNotMatch(extra, /navigation\.js|<dialog|noindex/);
    const checker = await readFile(join(out, "ste-ko-check", "index.html"), "utf8");
    for (const asset of ["check.js", "rules.js", "check.css"]) {
      assert.ok(checker.includes(`"/ste-ko-check/${asset}"`));
      await readFile(join(out, "ste-ko-check", asset));
    }
    for (const issue of [13, 14]) {
      assert.ok(checker.includes(`href="https://github.com/robfold/ste-ko/issues/${issue}"`));
    }
    const locations = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), match => match[1]);
    assert.deepEqual(locations.sort(), expectedPaths.map(path => source.site.origin + path).sort());
    for (const page of ["privacy", "subscribed", "subscribe-error", "unsubscribe", "unsubscribed", "confirm", "confirmed", "confirm-error"]) {
      await readFile(join(out, page, "index.html"));
      await readFile(join(out, "ko", page, "index.html"));
    }
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});

test("the SEED guide and checker share self-hosted recipes and the same lint engine", async () => {
  const out = await mkdtemp(join(tmpdir(), "robfold-seed-"));
  try {
    await build({outDir: out, data: clone(), contentDir: NO_CONTENT});
    const read = file => readFile(join(out, file), "utf8");
    const css = await read("seed.css");
    const textRecipe = await readFile(new URL("../node_modules/@seed-design/css/recipes/text.layered.css", import.meta.url), "utf8");
    assert.ok((await read("seed-profile.css")).includes(textRecipe));
    for (const recipe of ["seed-action-button", "seed-badge__root", "seed-segmented-control__item", "seed-text-input__value"]) {
      assert.ok(css.includes("." + recipe));
    }
    assert.match(await read("seed-notice.txt"), /SEED Design/);
    assert.match(await read("seed-license.txt"), /Apache License/);
    for (const [home, suffix] of [["ko/", ""], ["", "en/"]]) {
      const path = home + "design/";
      const system = await read(path + "index.html");
      const checker = await read("ste-ko-check/" + suffix + "index.html");
      assert.ok(system.includes(`rel="canonical" href="https://robfold.dev/${path}"`));
      assert.ok(system.includes('id="demo-text"') && system.includes('src="/design.js"'));
      assert.ok(!system.includes('src="/ste-ko-check/check.js"'));
      for (const page of [system, checker]) {
        assert.ok(page.includes('src="/ste-ko-check/lint.js"'));
        assert.ok(page.includes('class="seed-text-input__value '));
      }
      for (const page of [system, checker, await read("ste-ko/"+suffix+"index.html")]) {
        assert.ok(page.includes(`href="/${path}"`));
        assert.ok(page.includes('href="/seed.css"') && page.includes('id="theme"'));
        // The legacy tool, case study and reference pages share their own header.
        assert.equal(page.match(/class="page-head"/g)?.length, 1);
        assert.match(page, /<main [^>]+>\s*<section class="page-head">\s*<h1>[^]*?<\/h1>\s*<p class="page-intro">/);
        assert.equal(page.match(/class="page-controls"/g)?.length, 1);
        assert.equal(page.match(/class="art"/g)?.length, 1);
        assert.doesNotMatch(page, /class="(?:back|sys-hero|hero|tagline)"/);
        assert.doesNotMatch(page, /<style\b|\sstyle=|<script(?![^>]*src=)|\/(?:ko\/)?kit\//);
      }
    }
  } finally {
    await rm(out, {recursive: true, force: true});
  }
});

test("localized stories own installation instructions and checker links, even before README sync", async () => {
  const out = await mkdtemp(join(tmpdir(), "robfold-build-"));
  try {
    await build({ outDir: out, data: clone(), contentDir: NO_CONTENT });
    const ste = source.repos.find((r) => r.repo === "ste-ko");
    for (const [lang, home, suffix] of [["ko", "ko/", ""], ["en", "", "en/"]]) {
      const landing = await readFile(join(out, home, "index.html"), "utf8");
      assert.ok(!landing.includes(ste.install));
      const story = await readFile(join(out, "ste-ko", suffix, "index.html"), "utf8");
      assert.equal(story.split(`<code>${ste.install}</code>`).length, 2);
      assert.ok(story.includes("claude plugin install ste-ko@ste-ko --scope user"));
      assert.ok(story.includes('id="install"') && story.includes('href="https://github.com/robfold/ste-ko"'));
      assert.ok(story.includes(`href="/ste-ko-check/${suffix}"`));
      assert.ok(!story.includes('href="/ste-ko/readme/"'));
      const checker = await readFile(join(out, "ste-ko-check", suffix, "index.html"), "utf8");
      assert.ok(checker.includes(`href="/ste-ko/${suffix}#install"`));
      for (const page of [story, checker]) {
        assert.ok(page.includes(`<html lang="${lang}" data-seed-color-mode="dark-only">`));
        assert.match(page, /<link rel="canonical"/);
        assert.doesNotMatch(page, /\/kit\/|#projects|\/bookclub\/|noindex|<form|<style\b|<script(?![^>]*src=)/);
      }
    }
    for (const path of ["portfolio.js","portfolio.css","rob-r.webp","rob-r-full.webp"]) await readFile(join(out, path));
    for (const file of ["privacy/index.html", "ko/unsubscribe/index.html", "bookclub/index.html"]) {
      const html = await readFile(join(out, file), "utf8");
      const header = html.slice(html.indexOf("<header"),html.indexOf("</header>"));
      assert.doesNotMatch(header, /\/kit\/|#projects|\/bookclub\//);
      assert.ok(header.includes("/ste-ko/") && header.includes("/ste-ko-check/"));
    }
  } finally {
    await rm(out, {recursive: true, force: true});
  }
});

test("the subscribe form requires consent and carries the honeypot", async () => {
  const out = await mkdtemp(join(tmpdir(), "robfold-build-"));
  try {
    await build({ outDir: out, data: clone(), contentDir: NO_CONTENT });
    for (const file of ["index.html", join("ko", "index.html")]) {
      const html = await readFile(join(out, file), "utf8");
      assert.match(html, /name="consent" value="yes" required/);
      assert.match(html, /name="company" tabindex="-1"/);
      assert.match(html, /action="\/api\/subscribe"/);
    }
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});

test("validate rejects reserved, duplicate, and badly grouped repos", () => {
  const reserved = clone();
  reserved.repos[0].repo = "ko";
  assert.throws(() => validate(reserved), /reserved path/);
  const dup = clone();
  dup.repos[1].repo = dup.repos[0].repo;
  assert.throws(() => validate(dup), /duplicate/);
  const group = clone();
  group.repos[0].group = "nope";
  assert.throws(() => validate(group), /unknown group/);
  const featured = clone();
  featured.featured[0].repo = "no-such-repo";
  assert.throws(() => validate(featured), /featured: no-such-repo/);
  assert.doesNotThrow(() => validate(clone()));
});

test("home structured data, locale, page summaries, contact and error metadata", async () => {
  const out = await mkdtemp(join(tmpdir(), "site-metadata-"));
  try {
    await build({ outDir: out, data: clone(), contentDir: NO_CONTENT });
    for (const [file, locale] of [["index.html", "en_US"], ["ko/index.html", "ko_KR"]]) {
      const html = await readFile(join(out, file), "utf8");
      const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
      assert.equal(scripts.length, 1);
      assert.equal(scripts[0][1], ' type="application/ld+json"');
      const graph = JSON.parse(scripts[0][2]);
      assert.equal(graph["@context"], "https://schema.org");
      assert.deepEqual(graph["@graph"].map(node => node["@type"]), ["Person", "WebSite"]);
      assert.equal(graph["@graph"][0].name, source.site.author);
      assert.equal(graph["@graph"][1].publisher["@id"], graph["@graph"][0]["@id"]);
      assert.ok(html.includes(`property="og:locale" content="${locale}"`));
      assert.ok(html.includes('id="contact"'));
      assert.ok(html.includes(`href="mailto:${source.site.email}"`));
    }
    const privacy = await readFile(join(out, "privacy/index.html"), "utf8");
    const notes = await readFile(join(out, "ko/notes/index.html"), "utf8");
    assert.match(privacy, /name="description" content="What subscription data/);
    assert.match(notes, /name="description" content="AI 코딩 에이전트와 도구를 직접 쓰며 기록한/);
    assert.match(notes, /property="og:locale" content="ko_KR"/);
    const note = await readFile(join(out, "ko/notes/lane-desk-first-window/index.html"), "utf8");
    assert.ok(note.includes('href="/ko/#contact"'));
    assert.doesNotMatch(note, /issues\/new/);
    const missing = await readFile(join(out, "404.html"), "utf8");
    assert.match(missing, /name="robots" content="noindex, nofollow"/);
    assert.doesNotMatch(missing.split("</head>")[0], /rel="canonical"|hreflang=|property="og:url"/);
  } finally {
    await rm(out, {recursive: true, force: true});
  }
});
