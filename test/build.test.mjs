import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build, validate, validateDoctrine, profileReadme, skillRef } from "../scripts/build.mjs";

// Builds here run without synced READMEs unless a test provides them.
const NO_CONTENT = join(tmpdir(), "robfold-no-synced-readmes");

const source = JSON.parse(await readFile(new URL("../skills.json", import.meta.url), "utf8"));
const doctrine = JSON.parse(await readFile(new URL("../doctrine.json", import.meta.url), "utf8"));
const clone = () => structuredClone(source);

test("the home page leads with the letter, then the kit, who Rob is, and every project, in both languages", async () => {
  const out = await mkdtemp(join(tmpdir(), "robfold-build-"));
  try {
    await build({ outDir: out, data: clone(), contentDir: NO_CONTENT });
    for (const [file, lang] of [["index.html", "en"], [join("ko", "index.html"), "ko"]]) {
      const html = await readFile(join(out, file), "utf8");
      const p = lang === "ko" ? "/ko" : "";
      const at = (s) => html.indexOf(s);
      assert.ok(at('id="subscribe"') > 0 && at('id="subscribe"') < at('class="feature"'), `${lang} letter first`);
      assert.ok(at('class="feature"') < at('id="about"') && at('id="about"') < at('id="projects"'), `${lang} order`);
      assert.equal(html.split('id="subscribe-form"').length - 1, 1, `${lang} one form`);
      assert.ok(html.includes(`href="${p}/kit/"`), `${lang} links the kit`);
      assert.ok(html.includes(`href="${p}/failures/"`), `${lang} links the failures`);
      const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
      const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
      assert.deepEqual(dupes, [], `${lang} duplicate ids`);
    }
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});

test("the failures page lists the seven failures and their skills, in both languages", async () => {
  const out = await mkdtemp(join(tmpdir(), "robfold-build-"));
  try {
    await build({ outDir: out, data: clone(), contentDir: NO_CONTENT });
    for (const [file, lang] of [[join("failures", "index.html"), "en"], [join("ko", "failures", "index.html"), "ko"]]) {
      const html = await readFile(join(out, file), "utf8");
      assert.ok(html.indexOf(`<h1>${doctrine.hero[lang].title}</h1>`) > 0, `${lang} hero`);
      for (const f of doctrine.failures) {
        assert.ok(html.indexOf(`id="failure-${f.n}"`) > 0, `${lang} failure ${f.n}`);
        for (const s of f.skills) assert.ok(html.includes(`href="${skillRef(s).url}"`), `${lang} ${f.n} ${s}`);
        for (const s of f.unreleased ?? []) assert.ok(!html.includes(`github.com/robfold/${s}"`), `${lang} links unreleased ${s}`);
      }
      assert.ok(html.indexOf('id="failure-7"') < html.indexOf('id="subscribe"'), `${lang} failures come before subscribe`);
      assert.ok(html.includes('id="failure-korean"'), `${lang} korean`);
      const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
      const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
      assert.deepEqual(dupes, [], `${lang} duplicate ids`);
    }
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});

test("each failure has its own page with its cover, rule, and skills, linked from the failures page", async () => {
  const out = await mkdtemp(join(tmpdir(), "robfold-build-"));
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#39;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  try {
    await build({ outDir: out, data: clone(), contentDir: NO_CONTENT });
    for (const lang of ["en", "ko"]) {
      const p = lang === "ko" ? "/ko" : "";
      const index = await readFile(join(out, p, "failures", "index.html"), "utf8");
      for (const item of [...doctrine.failures, doctrine.korean]) {
        const path = `${p}/failures/${item.n ?? "korean"}/`;
        assert.ok(index.includes(`href="${path}"`), `${lang} failures page links ${path}`);
        const html = await readFile(join(out, path, "index.html"), "utf8");
        assert.ok(html.includes(`<h1>${esc(item[lang].title)}</h1>`), `${lang} ${path} title`);
        assert.ok(html.includes(esc(item[lang].rule)), `${lang} ${path} rule`);
        if (item.n) {
          assert.ok(html.includes(`src="/covers/failure-${item.n}.webp"`), `${lang} ${path} cover`);
          await readFile(join(out, "covers", `failure-${item.n}.webp`));
        }
        for (const s of item.skills) assert.ok(html.includes(`href="${skillRef(s).url}"`), `${lang} ${path} ${s}`);
        for (const s of item.unreleased ?? []) assert.ok(!html.includes(`github.com/robfold/${s}"`), `${lang} ${path} links unreleased ${s}`);
      }
    }
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});

test("the profile README introduces Rob, lists every project, and links back to the site", () => {
  const md = profileReadme(clone(), structuredClone(doctrine));
  assert.match(md, /^## Rob\n\nI'm Rob\./);
  assert.match(md, /\]\(https:\/\/robfold\.dev\/\)/);
  assert.ok(md.includes("(https://robfold.dev/#subscribe)"), "letter");
  assert.ok(md.includes("(https://robfold.dev/kit/)"), "kit");
  assert.ok(md.includes("(https://robfold.dev/failures/)"), "failures");
  for (const r of source.repos) assert.ok(md.includes(`[${r.repo}](https://github.com/robfold/${r.repo})`), `repo ${r.repo}`);
  assert.ok(!/<[a-z]/.test(md.replace(/<\/?sub>/g, "")), "no HTML left from the site strings");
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

test("validateDoctrine rejects unknown skills, renumbering, and public skills marked unreleased", () => {
  const unknown = structuredClone(doctrine);
  unknown.failures[0].skills = ["no-such-repo"];
  assert.throws(() => validateDoctrine(unknown, source), /not in skills\.json/);
  const order = structuredClone(doctrine);
  order.failures[1].n = 9;
  assert.throws(() => validateDoctrine(order, source), /numbered 1\.\.7/);
  const pub = structuredClone(doctrine);
  pub.failures[1].unreleased = ["ste-ko"];
  assert.throws(() => validateDoctrine(pub, source), /is public/);
  assert.doesNotThrow(() => validateDoctrine(structuredClone(doctrine), source));
});

test("the build lists every repo in both languages and in llms.txt", async () => {
  const out = await mkdtemp(join(tmpdir(), "robfold-build-"));
  try {
    await build({ outDir: out, data: clone(), contentDir: NO_CONTENT });
    const en = await readFile(join(out, "index.html"), "utf8");
    const ko = await readFile(join(out, "ko", "index.html"), "utf8");
    const llms = await readFile(join(out, "llms.txt"), "utf8");
    for (const r of source.repos) {
      assert.ok(en.includes(`id="${r.repo}"`), `en missing ${r.repo}`);
      assert.ok(ko.includes(`id="${r.repo}"`), `ko missing ${r.repo}`);
      assert.ok(llms.includes(`[${r.repo}](https://github.com/robfold/${r.repo})`), `llms missing ${r.repo}`);
    }
    assert.match(en, /<html lang="en">/);
    assert.match(ko, /<html lang="ko">/);
    assert.deepEqual(JSON.parse(await readFile(join(out, "skills.json"), "utf8")), source);
    const sitemap = await readFile(join(out, "sitemap.xml"), "utf8");
    // These pages exist even when repository READMEs have not been synced.
    const expectedPaths = [
      "/", "/ko/", "/privacy/", "/ko/privacy/", "/kit/", "/ko/kit/",
      "/do-the-thing/", "/do-the-thing/ko/", "/lane-desk/", "/failures/", "/ko/failures/",
      ...["1", "2", "3", "4", "5", "6", "7", "korean"].flatMap((s) => [`/failures/${s}/`, `/ko/failures/${s}/`]),
    ];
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

test("install commands appear only where a repo documents one", async () => {
  const out = await mkdtemp(join(tmpdir(), "robfold-build-"));
  try {
    await build({ outDir: out, data: clone(), contentDir: NO_CONTENT });
    const en = await readFile(join(out, "index.html"), "utf8");
    const withInstall = source.repos.filter((r) => r.install);
    assert.equal(en.match(/class="install"/g).length, withInstall.length);
    for (const r of withInstall) assert.ok(en.includes(`data-copy="${r.install}"`), r.repo);
  } finally {
    await rm(out, { recursive: true, force: true });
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
  assert.doesNotThrow(() => validate(clone()));
});

test("a skill inside a repo links to its folder, a repo links to the repo", () => {
  assert.deepEqual(skillRef("ste-ko"), { label: "ste-ko", url: "https://github.com/robfold/ste-ko" });
  assert.deepEqual(skillRef("solo-agent-guards/done-checklist"), {
    label: "done-checklist",
    url: "https://github.com/robfold/solo-agent-guards/tree/main/skills/done-checklist",
  });
  const bad = structuredClone(doctrine);
  bad.failures[5].skills = ["no-such-repo/done-checklist"];
  assert.throws(() => validateDoctrine(bad, source), /not in skills\.json/);
});


test("kit pages link both offers to a single launch notification form", async () => {
  const out = await mkdtemp(join(tmpdir(), "robfold-kit-"));
  try {
    await build({ outDir: out, data: clone(), contentDir: NO_CONTENT });
    for (const [file, other] of [["kit/index.html", "/ko/kit/"], ["ko/kit/index.html", "/kit/"]]) {
      const html = await readFile(join(out, file), "utf8");
      assert.ok(html.includes(`href="${other}" hreflang=`));
      for (const skill of ["agent-team-roles", "agent-team-protocol"]) {
        assert.ok(html.includes(`href="https://github.com/robfold/${skill}"`), `${file} missing ${skill}`);
      }
      const label = file.startsWith("ko/") ? "출시 알림 받기" : "Get notified at launch";
      assert.equal(html.split(`href="#subscribe-form">${label}</a>`).length - 1, 4);
      assert.equal(html.split('id="subscribe-form"').length - 1, 1);
      assert.match(html, /method="post" action="\/api\/subscribe"/);
      assert.match(html, /name="consent_version" value="kit-waitlist-1"/);
      assert.match(html, /name="consent" value="yes" required/);
      assert.match(html, /name="company"/);
      assert.match(html, file.startsWith("ko/") ? /출시 알림 메일을 한 번/ : /one email when the kit and setup launch/);
      const titles = file.startsWith("ko/") ? ["키트", "고정가 셋업"] : ["Kit", "Fixed-price setup"];
      for (const [index, price] of ["$29", "$299"].entries()) {
        const heading = `<h3>${titles[index]} · ${price}</h3>`;
        assert.equal(html.split(heading).length - 1, 2, `${file} shows ${heading} in both offer sections`);
      }
      assert.doesNotMatch(html, /href="#buy"|payment provider|19–29/);
    }
    const sitemap = await readFile(join(out, "sitemap.xml"), "utf8");
    assert.match(sitemap, /robfold\.dev\/ko\/kit\//);
    assert.match(await readFile(join(out, "llms.txt"), "utf8"), /robfold\.dev\/kit\//);
  } finally { await rm(out, { recursive: true, force: true }); }
});
