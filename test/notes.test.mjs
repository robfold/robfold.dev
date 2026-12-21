import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build, validateNotes } from "../scripts/build.mjs";

// Builds here run without synced READMEs unless a test provides them.
const NO_CONTENT = join(tmpdir(), "robfold-no-synced-readmes");

const exists = (p) => access(p).then(() => true, () => false);

async function withBuild(files, fn) {
  const dir = await mkdtemp(join(tmpdir(), "robfold-notes-"));
  const notesDir = join(dir, "notes");
  const out = join(dir, "out");
  try {
    await mkdir(notesDir, { recursive: true });
    for (const [rel, text] of Object.entries(files)) {
      await mkdir(join(notesDir, rel, ".."), { recursive: true });
      await writeFile(join(notesDir, rel), text);
    }
    await build({ outDir: out, notesDir, contentDir: NO_CONTENT });
    await fn(out);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const note = (title, date, body = "Body with **bold**.", extra = "") =>
  `---\ntitle: ${title}\ndate: ${date}\nsummary: ${title} in one line.\n${extra}---\n${body}\n`;

test("with no notes, nothing about notes appears", async () => {
  await withBuild({}, async (out) => {
    assert.equal(await exists(join(out, "notes", "index.html")), false);
    assert.equal(await exists(join(out, "ko", "notes", "index.html")), false);
    for (const file of ["index.html", join("ko", "index.html")]) {
      const html = await readFile(join(out, file), "utf8");
      assert.ok(!html.includes("/notes/"), `${file} links notes`);
      assert.ok(!html.includes("latest-notes"), `${file} has a notes section`);
      assert.ok(!html.includes("application/atom+xml"), `${file} links a feed`);
    }
  });
});

test("both home headers link to the published Korean blog alongside the language switch", async () => {
  await withBuild({ "hello/ko.md": note("안녕", "2026-11-28") }, async (out) => {
    assert.ok(await exists(join(out, "ko", "notes", "index.html")));
    for (const [path, label, other] of [["ko/", "블로그", "/"], ["", "Blog (Korean)", "/ko/"]]) {
      const html = await readFile(join(out, path, "index.html"), "utf8");
      const header = html.match(/<header>([\s\S]+?)<\/header>/)[1];
      assert.ok(header.includes(`hreflang="ko" href="/ko/notes/">${label}</a>`));
      assert.ok(header.includes(`href="${other}"`));
    }
  });
});

test("notes build per language, pair across languages, and skip drafts", async () => {
  const files = {
    "hello/en.md": note("Hello", "2026-11-28"),
    "hello/ko.md": note("안녕", "2026-11-28"),
    "only-ko/ko.md": note("한국어만", "2026-11-27"),
    "wip/en.md": note("Draft", "2026-11-29", "secret", "draft: true\n"),
  };
  await withBuild(files, async (out) => {
    const enIndex = await readFile(join(out, "notes", "index.html"), "utf8");
    const koIndex = await readFile(join(out, "ko", "notes", "index.html"), "utf8");
    assert.ok(enIndex.includes('href="/notes/hello/"'));
    assert.ok(!enIndex.includes("only-ko") && !enIndex.includes("Draft"));
    assert.ok(koIndex.includes('href="/ko/notes/hello/"') && koIndex.includes('href="/ko/notes/only-ko/"'));
    assert.ok(koIndex.indexOf("/ko/notes/hello/") < koIndex.indexOf("/ko/notes/only-ko/"), "newest first");
    assert.equal(await exists(join(out, "notes", "wip", "index.html")), false, "draft built");

    const enPost = await readFile(join(out, "notes", "hello", "index.html"), "utf8");
    assert.ok(enPost.includes("<strong>bold</strong>"), "markdown rendered");
    assert.ok(enPost.includes('hreflang="ko" href="https://robfold.dev/ko/notes/hello/"'), "pair linked");
    assert.ok(enPost.includes('id="subscribe"'), "subscribe at the end");
    const koOnly = await readFile(join(out, "ko", "notes", "only-ko", "index.html"), "utf8");
    assert.ok(!koOnly.includes('<link rel="alternate" hreflang="en"'), "no English twin to point at");

    const feed = await readFile(join(out, "notes", "feed.xml"), "utf8");
    assert.match(feed, /^<\?xml/);
    assert.ok(feed.includes("<id>https://robfold.dev/notes/hello/</id>") && !feed.includes("Draft"));
    const sitemap = await readFile(join(out, "sitemap.xml"), "utf8");
    assert.ok(sitemap.includes("https://robfold.dev/notes/hello/") && sitemap.includes("https://robfold.dev/ko/notes/only-ko/"));
    const llms = await readFile(join(out, "llms.txt"), "utf8");
    assert.ok(llms.includes("## Notes") && llms.includes("[Hello](https://robfold.dev/notes/hello/)"));

    const home = await readFile(join(out, "index.html"), "utf8");
    assert.doesNotMatch(home, /latest-notes|href="\/notes\/"/, "the home links to the Korean blog without listing posts");
    assert.ok(home.includes('type="application/atom+xml"'));
  });
});

test("validateNotes rejects bad dates, reserved slugs, and missing fields", () => {
  const ok = { slug: "hello", lang: "en", title: "t", date: "2026-11-28", summary: "s", body: "" };
  assert.doesNotThrow(() => validateNotes([ok]));
  assert.throws(() => validateNotes([{ ...ok, date: "11/28/2026" }]), /YYYY-MM-DD/);
  assert.throws(() => validateNotes([{ ...ok, slug: "feed.xml" }]), /slug/);
  assert.throws(() => validateNotes([{ ...ok, summary: "" }]), /title and summary/);
});
