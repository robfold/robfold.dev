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

test("both home pages offer only STE-KO and keep existing subscription links working", async () => {
  const out = await mkdtemp(join(tmpdir(), "robfold-build-"));
  try {
    await build({ outDir: out, data: clone(), contentDir: NO_CONTENT });
    for (const [file, lang] of [["index.html", "en"], [join("ko", "index.html"), "ko"]]) {
      const html = await readFile(join(out, file), "utf8");
      assert.match(html, /<h1[^>]*>STE-KO<\/h1>/);
      assert.ok(html.includes('href="/ste-ko-check/"'));
      assert.ok(html.includes('href="https://github.com/robfold/ste-ko"'));
      assert.ok(html.includes('id="projects"') && html.includes('id="subscribe"') && html.includes('href="#subscribe"'));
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

test("the profile README promotes only STE-KO regardless of the featured catalog", () => {
  const data = clone();
  const ste = data.repos.find((r) => r.repo === "ste-ko");
  const md = profileReadme(data);
  assert.match(md, /^## \[STE-KO\]/);
  assert.deepEqual([...md.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]), [
    "https://github.com/robfold/ste-ko",
    "https://robfold.dev/ste-ko-check/",
    "https://github.com/robfold/ste-ko/blob/main/SPEC.md",
  ]);
  assert.ok(md.includes(ste.install));
  assert.doesNotMatch(md, /Agent Team Kit|키트|\$29|\/kit\//i);
  data.repos = [ste];
  data.featured = [];
  assert.equal(profileReadme(data), md);
  data.repos = [];
  assert.throws(() => profileReadme(data), /ste-ko/);
});

test("the profile omits installation instructions when STE-KO has no install command", () => {
  const data = clone();
  data.repos.find((r) => r.repo === "ste-ko").install = null;
  const md = profileReadme(data);
  assert.doesNotMatch(md, /설치하기|npx|```/);
  assert.ok(md.includes("/ste-ko-check/"));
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
    assert.match(en, /<html lang="en">/);
    assert.match(ko, /<html lang="ko">/);
    assert.deepEqual(JSON.parse(await readFile(join(out, "skills.json"), "utf8")), source);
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
      "/", "/ko/", "/privacy/", "/ko/privacy/", "/kit/", "/ko/kit/",
      "/lane-desk/", "/ste-ko-check/",
      "/ko/notes/", "/ko/notes/lane-desk-first-window/",
    ];
    const checker = await readFile(join(out, "ste-ko-check", "index.html"), "utf8");
    for (const asset of ["check.js", "rules.js", "check.css"]) {
      assert.ok(checker.includes(`"${asset}"`));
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

test("both home pages offer just the published STE-KO install command", async () => {
  const out = await mkdtemp(join(tmpdir(), "robfold-build-"));
  try {
    await build({ outDir: out, data: clone(), contentDir: NO_CONTENT });
    const ste = source.repos.find((r) => r.repo === "ste-ko");
    for (const file of ["index.html", "ko/index.html"]) {
      const home = await readFile(join(out, file), "utf8");
      assert.deepEqual([...home.matchAll(/data-copy="([^"]+)"/g)].map((m) => m[1]), [ste.install]);
    }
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
