import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build, cleanReadme, validate } from "../scripts/build.mjs";
import { imagePaths, isRasterImage } from "../scripts/sync-readmes.mjs";

const source = JSON.parse(await readFile(new URL("../skills.json", import.meta.url), "utf8"));
const exists = (p) => access(p).then(() => true, () => false);
const readme = (repo, lang) =>
  `# ${repo}\n\n${lang === "ko" ? "[English](README.md)" : "[한국어](README.ko.md)"} · [skill](skills/x/SKILL.md) · [old site](https://${repo}.some-sub.workers.dev/ko/)\n\n![demo](assets/demo.gif)\n\n<img src="./assets/hero.png" alt="">\n`;

async function withContent(fn, { drop } = {}) {
  const dir = await mkdtemp(join(tmpdir(), "robfold-repos-"));
  const content = join(dir, "content");
  const out = join(dir, "out");
  try {
    const manifest = { fetchedAt: "2026-11-28T00:00:00Z", repos: {} };
    for (const r of source.repos) {
      if (r.repo === drop) continue;
      await mkdir(join(content, r.repo, "files", "assets"), { recursive: true });
      await writeFile(join(content, r.repo, "README.md"), readme(r.repo, r.lang));
      if (r.koReadme) await writeFile(join(content, r.repo, "README.ko.md"), readme(r.repo, "ko"));
      await writeFile(join(content, r.repo, "files", "assets", "demo.gif"), "GIF");
      await writeFile(join(content, r.repo, "files", "assets", "hero.png"), "PNG");
      manifest.repos[r.repo] = { readmes: ["README.md"], images: ["assets/demo.gif", "assets/hero.png"] };
    }
    await writeFile(join(content, "manifest.json"), JSON.stringify(manifest));
    await fn(content, out);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test("every repo gets a page built from its README, with links pointing at this site", async () => {
  await withContent(async (content, out) => {
    await build({ outDir: out, contentDir: content, notesDir: join(content, "no-notes") });
    for (const r of source.repos.filter((r) => !r.site)) {
      const html = await readFile(join(out, r.repo, r.repo === "ste-ko" ? "readme" : "", "index.html"), "utf8");
      assert.equal(html.includes('data-copy="'), Boolean(r.install), r.repo + " install command");
      assert.equal((html.match(/<h1\b/g) || []).length, 1, `${r.repo} keeps only the page title`);
      assert.match(html, new RegExp(`<html lang="${r.lang === "ko" ? "ko" : "en"}">`), `${r.repo} lang`);
      if (r.summaryOnly) {
        assert.ok(html.includes(r[r.lang]));
        assert.ok(!html.includes("skills/x/SKILL.md"));
        continue;
      }
      assert.ok(html.includes(`href="https://github.com/robfold/${r.repo}/blob/HEAD/skills/x/SKILL.md"`), `${r.repo} file link`);
      assert.ok(html.includes(`src="/${r.repo}/_files/assets/demo.gif"`) && html.includes(`src="/${r.repo}/_files/assets/hero.png"`), `${r.repo} images`);
      assert.ok(!html.includes(".workers.dev"), `${r.repo} still links the old site`);
      assert.ok(await exists(join(out, r.repo, "_files", "assets", "demo.gif")), `${r.repo} image copied`);
      const body = html.slice(html.indexOf('<div class="readme-body">'), html.indexOf("</article>"));
      assert.ok(!body.includes("README.ko.md") && !body.includes("README.md"), `${r.repo} README body still links README files`);
      if (r.koReadme) {
        assert.ok(body.includes(`href="/${r.repo}/ko/"`), `${r.repo} README body links its Korean page`);
        assert.ok(html.includes(`hreflang="ko" href="https://robfold.dev/${r.repo}/ko/"`), `${r.repo} hreflang`);
        const ko = await readFile(join(out, r.repo, "ko", "index.html"), "utf8");
        assert.match(ko, /<html lang="ko">/);
        assert.ok(ko.includes(`href="/${r.repo}/"`), `${r.repo} ko links back`);
      } else {
        assert.equal(await exists(join(out, r.repo, "ko", "index.html")), false, `${r.repo} has no Korean README`);
      }
    }
    const homeEn = await readFile(join(out, "index.html"), "utf8");
    const homeKo = await readFile(join(out, "ko", "index.html"), "utf8");
    for (const home of [homeEn, homeKo]) {
      assert.ok(home.includes('href="https://github.com/robfold/ste-ko"'));
      assert.ok(!home.includes("user-stories"));
    }
    const sitemap = await readFile(join(out, "sitemap.xml"), "utf8");
    const story = await readFile(join(out, "ste-ko", "index.html"), "utf8");
    assert.ok(story.includes('href="/ste-ko/readme/"') && sitemap.includes("/ste-ko/readme/"));
    assert.ok(sitemap.includes("https://robfold.dev/scope-harisen/ko/") && sitemap.includes("https://robfold.dev/ste-ko/"));
    const redirects = await readFile(join(out, "_redirects"), "utf8");
    assert.ok(redirects.includes("/write-adr /architecture-decisions/ 301"));
    assert.ok(redirects.includes("/write-user-stories/ /user-stories/ 301"));
  });
});

test("restored interview pages and spec guidance have localized canonical content and working internal links", async () => {
  await withContent(async (content, out) => {
    await build({ outDir: out, contentDir: content, notesDir: join(content, "no-notes") });
    const sitemap = await readFile(join(out, "sitemap.xml"), "utf8");
    const redirects = await readFile(join(out, "_redirects"), "utf8");
    assert.doesNotMatch(redirects, /^\/intent-interview/m);
    for (const lang of ["en", "ko"]) {
      const suffix = lang === "ko" ? "ko/" : "";
      const path = `/intent-interview/${suffix}`;
      const html = await readFile(join(out, path, "index.html"), "utf8");
      assert.ok(html.includes(`<html lang="${lang}">`));
      assert.ok(html.includes(`rel="canonical" href="https://robfold.dev${path}"`));
      assert.ok(html.includes('hreflang="en" href="https://robfold.dev/intent-interview/"'));
      assert.ok(html.includes('hreflang="ko" href="https://robfold.dev/intent-interview/ko/"'));
      assert.ok(sitemap.includes(`https://robfold.dev${path}</loc>`));
      assert.ok(html.includes(`href="/painless-spec/${suffix}"`));
      const spec = await readFile(join(out, "painless-spec", suffix, "index.html"), "utf8");
      assert.match(spec, /id="spec-example"/);
      assert.match(spec, lang === "ko" ? /미결정: 본문도 검색할지/ : /Open questions: should the search include/);
      for (const repo of ["intent-interview", "user-stories", "one-word-one-thing"]) {
        assert.ok(spec.includes(`href="/${repo}/${suffix}"`));
        const related = await readFile(join(out, repo, suffix, "index.html"), "utf8");
        assert.ok(related.includes(`href="/painless-spec/${suffix}"`));
      }
    }
    for (const path of ["agent-team-roles", "agent-team-protocol", "flavored-stack", "solo-agent-guards", "ux-writing-ko"]) {
      assert.ok(!sitemap.includes(`/${path}/`));
    }
  });
});

test("external landing pages keep their routes and indexing settings off the home pages", async () => {
  await withContent(async (content, out) => {
    await build({ outDir: out, contentDir: content, notesDir: join(content, "no-notes") });
    assert.deepEqual(source.repos.filter((r) => r.site).map((r) => r.repo).sort(), ["ctx-registry", "lane-desk"]);
    for (const r of source.repos.filter((r) => r.site)) assert.equal(await exists(join(out, r.repo)), false, `${r.repo} built here; its route would hide it`);
    const homeEn = await readFile(join(out, "index.html"), "utf8");
    const homeKo = await readFile(join(out, "ko", "index.html"), "utf8");
    for (const home of [homeEn, homeKo]) assert.doesNotMatch(home, /lane-desk|ctx-registry/);
    const sitemap = await readFile(join(out, "sitemap.xml"), "utf8");
    for (const p of ["/lane-desk/"]) assert.ok(sitemap.includes(`<loc>https://robfold.dev${p}</loc>`), `sitemap lists ${p}`);
    for (const p of ["/lane-desk/ko/", "/ctx-registry/", "/ctx-registry/ko/"]) assert.ok(!sitemap.includes(`<loc>https://robfold.dev${p}</loc>`), `sitemap lists ${p}`);
    const robots = await readFile(join(out, "robots.txt"), "utf8");
    assert.match(robots, /^Disallow: \/ctx-registry\/$/m);
    assert.doesNotMatch(robots, /Disallow: \/lane-desk\//);
    assert.match(robots, /\n\nSitemap: https:\/\/robfold\.dev\/sitemap\.xml\n$/);

    // No listed repo has a Korean landing page that search may index, or a Korean landing page with an English-only
    // README. A copy of the data with ctx-registry set that way keeps both rules measured.
    const data = structuredClone(source);
    Object.assign(data.repos.find((r) => r.repo === "ctx-registry"), { koReadme: false, site: { ko: true, index: true } });
    const indexed = join(out, "..", "out-indexed");
    await build({ outDir: indexed, data, contentDir: content, notesDir: join(content, "no-notes") });
    const indexedKo = await readFile(join(indexed, "ko", "index.html"), "utf8");
    assert.ok(!indexedKo.includes("ctx-registry"), "indexing is independent of home visibility");
    const indexedSitemap = await readFile(join(indexed, "sitemap.xml"), "utf8");
    for (const p of ["/ctx-registry/", "/ctx-registry/ko/"]) assert.ok(indexedSitemap.includes(`<loc>https://robfold.dev${p}</loc>`), `sitemap lists ${p}`);
    assert.doesNotMatch(await readFile(join(indexed, "robots.txt"), "utf8"), /Disallow: \/ctx-registry\//);
  });
});

test("home links to the STE-KO source and the case page retains the checker before syncing READMEs", async () => {
  const dir = await mkdtemp(join(tmpdir(), "robfold-nosync-"));
  try {
    await build({ outDir: dir, contentDir: join(dir, "no-content"), notesDir: join(dir, "no-notes") });
    const homeKo = await readFile(join(dir, "ko", "index.html"), "utf8");
    assert.ok(homeKo.includes('href="https://github.com/robfold/ste-ko"'));
    assert.doesNotMatch(homeKo, /href="\/ste-ko(-check)?\//);
    const story = await readFile(join(dir, "ste-ko", "index.html"), "utf8");
    assert.ok(story.includes('href="/ste-ko-check/"'));
    assert.ok(story.includes('href="https://github.com/robfold/ste-ko"'));
    assert.ok(!story.includes('href="/ste-ko/readme/"'), "README page waits for a sync");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("validate refuses a malformed site marker", () => {
  const repo = source.repos.find((r) => r.repo === "lane-desk");
  for (const site of [true, { ko: "yes", index: true }, { ko: true }]) {
    assert.throws(() => validate({ ...source, repos: [{ ...repo, site }] }), /site must be \{ ko, index \}/, JSON.stringify(site));
  }
  assert.doesNotThrow(() => validate({ ...source, featured: [], repos: [{ ...repo, site: { ko: false, index: false } }] }));
});

test("a build with a stale sync (a repo missing) stops instead of shipping a hole", async () => {
  await withContent(async (content, out) => {
    await assert.rejects(build({ outDir: out, contentDir: content, notesDir: join(content, "no-notes") }), /missing lane-desk; run npm run sync/);
  }, { drop: "lane-desk" });
});

test("imagePaths finds relative raster images in markdown and HTML, and nothing else", () => {
  const md = `![a](assets/a.png) ![b](./b.gif "t") ![c](https://x.test/c.png) ![d](/d.png) ![e](../e.png)\n<img src="assets/f.JPG"> <IMG alt="" SRC='g.svg'> <img src="x.js"> ![h](h.html)`;
  assert.deepEqual(imagePaths(md).sort(), ["assets/a.png", "assets/f.JPG", "b.gif"]);
});

test("isRasterImage accepts PNG, JPEG, GIF, and WebP bytes and refuses SVG", () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const gif = Buffer.from("GIF89a\0\0\0\0\0\0");
  const webp = Buffer.from("RIFF\0\0\0\0WEBP");
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  for (const b of [png, jpg, gif, webp]) assert.equal(isRasterImage(b), true);
  assert.equal(isRasterImage(svg), false);
});

test("cleanReadme drops scripts, event handlers, frames, forms, and javascript: links", () => {
  const dirty = `<p>ok <a href="javascript:alert(1)">x</a> <a href="https://a.test/">y</a> <a href="skills/z.md">z</a></p>
<script>alert(1)</script><img src="assets/a.png" onerror="alert(1)" alt="a"><iframe src="https://e.test"></iframe>
<form action="/api/unsubscribe"><input name="email"></form><style>body{}</style><table><tr><td align="right">t</td></tr></table>`;
  const clean = cleanReadme(dirty);
  for (const bad of ["<script", "onerror", "javascript:", "<iframe", "<form", "<input", "<style"]) assert.ok(!clean.includes(bad), bad);
  for (const good of ['href="https://a.test/"', 'href="skills/z.md"', 'src="assets/a.png"', 'alt="a"', "<table>", 'align="right"']) assert.ok(clean.includes(good), good);
});
