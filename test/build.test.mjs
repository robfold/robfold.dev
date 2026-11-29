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

test("the home page introduces Rob, then the four core tools, every tool, and the letter and kit at the end, in both languages", async () => {
  const out = await mkdtemp(join(tmpdir(), "robfold-build-"));
  try {
    await build({ outDir: out, data: clone(), contentDir: NO_CONTENT });
    for (const [file, lang] of [["index.html", "en"], [join("ko", "index.html"), "ko"]]) {
      const html = await readFile(join(out, file), "utf8");
      const p = lang === "ko" ? "/ko" : "";
      const at = (s) => html.indexOf(s);
      assert.ok(at('id="about"') > 0 && at('id="about"') < at('class="core"'), `${lang} intro first`);
      assert.ok(at('class="core"') < at('id="projects"') && at('id="projects"') < at('id="subscribe"') && at('id="subscribe"') < at('class="kit-box"'), `${lang} order`);
      const cards = [...html.matchAll(/<li class="core-card" id="core-([a-z0-9-]+)">/g)].map((m) => m[1]);
      assert.deepEqual(cards, source.featured.map((f) => f.repo), `${lang} core tools in order`);
      for (const f of source.featured) assert.ok(html.includes(`<a href="https://github.com/robfold/${f.repo}">★ `), `${lang} star link ${f.repo}`);
      assert.equal(html.split('id="subscribe-form"').length - 1, 1, `${lang} one form`);
      assert.ok(html.includes(`href="${p}/kit/"`), `${lang} links the kit`);
      assert.ok(!html.includes("/failures"), `${lang} no failure links`);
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

test("the profile README introduces Rob, puts the four core tools first, lists every project, and links back to the site", () => {
  const md = profileReadme(clone());
  assert.match(md, /^## Rob\n\nI'm Rob\./);
  assert.match(md, /\]\(https:\/\/robfold\.dev\/\)/);
  assert.ok(md.includes("(https://robfold.dev/#subscribe)"), "letter");
  assert.ok(md.includes("(https://robfold.dev/kit/)"), "kit");
  assert.ok(!md.includes("failures"), "no failures");
  source.featured.forEach((f, i) => assert.ok(md.includes(`${i + 1}. **[${f.repo}](https://github.com/robfold/${f.repo})**`), `core ${f.repo}`));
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

test("every page footer carries the contact address", async () => {
  const out = await mkdtemp(join(tmpdir(), "robfold-build-"));
  try {
    await build({ outDir: out, data: clone(), contentDir: NO_CONTENT });
    const link = '<a href="mailto:rob@robfold.dev">rob@robfold.dev</a>';
    for (const file of ["index.html", join("ko", "index.html"), join("privacy", "index.html"), join("ko", "privacy", "index.html"), join("kit", "index.html"), join("ko", "kit", "index.html")]) {
      const html = await readFile(join(out, file), "utf8");
      const footer = html.slice(html.indexOf("<footer>"), html.indexOf("</footer>"));
      assert.ok(footer.includes(link), `${file} footer contact`);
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
      "/do-the-thing/", "/do-the-thing/ko/", "/lane-desk/",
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
    // Every documented install command once in the index, and again on its core card.
    const coreWithInstall = source.featured.filter((f) => withInstall.some((r) => r.repo === f.repo));
    assert.equal(en.match(/class="install"/g).length, withInstall.length + coreWithInstall.length);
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
  const featured = clone();
  featured.featured[0].repo = "no-such-repo";
  assert.throws(() => validate(featured), /featured: no-such-repo/);
  assert.doesNotThrow(() => validate(clone()));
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
