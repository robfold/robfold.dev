import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "../scripts/build.mjs";
import { imagePaths } from "../scripts/sync-readmes.mjs";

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
    for (const r of source.repos) {
      const html = await readFile(join(out, r.repo, "index.html"), "utf8");
      assert.equal((html.match(/<h1\b/g) || []).length, 1, `${r.repo} keeps only the page title`);
      assert.match(html, new RegExp(`<html lang="${r.lang === "ko" ? "ko" : "en"}">`), `${r.repo} lang`);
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
    assert.ok(homeEn.includes('<h4><a href="/ste-ko/">ste-ko</a>'));
    assert.ok(homeKo.includes('<h4><a href="/user-stories/ko/">user-stories</a>'));
    assert.ok(homeKo.includes('<h4><a href="/do-the-thing/">do-the-thing</a>'), "falls back to the only page");
    const sitemap = await readFile(join(out, "sitemap.xml"), "utf8");
    assert.ok(sitemap.includes("https://robfold.dev/scope-harisen/ko/") && sitemap.includes("https://robfold.dev/ste-ko/"));
    const redirects = await readFile(join(out, "_redirects"), "utf8");
    assert.ok(redirects.includes("/write-adr /architecture-decisions/ 301"));
    assert.ok(redirects.includes("/write-user-stories/ /user-stories/ 301"));
  });
});

test("a build with a stale sync (a repo missing) stops instead of shipping a hole", async () => {
  await withContent(async (content, out) => {
    await assert.rejects(build({ outDir: out, contentDir: content, notesDir: join(content, "no-notes") }), /missing lane-desk; run npm run sync/);
  }, { drop: "lane-desk" });
});

test("imagePaths finds relative images in markdown and HTML, and nothing else", () => {
  const md = `![a](assets/a.png) ![b](./b.gif "t") ![c](https://x.test/c.png) ![d](/d.png) ![e](../e.png)\n<img src="assets/f.png"> <IMG alt="" SRC='g.svg'>`;
  assert.deepEqual(imagePaths(md).sort(), ["assets/a.png", "assets/f.png", "b.gif", "g.svg"]);
});
