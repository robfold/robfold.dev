import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build, validate } from "../scripts/build.mjs";

const source = JSON.parse(await readFile(new URL("../skills.json", import.meta.url), "utf8"));
const clone = () => structuredClone(source);

test("the build lists every repo in both languages and in llms.txt", async () => {
  const out = await mkdtemp(join(tmpdir(), "robfold-build-"));
  try {
    await build({ outDir: out, data: clone() });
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
    assert.equal(sitemap.match(/<loc>/g).length, 4);
    for (const page of ["privacy", "subscribed", "subscribe-error", "unsubscribe", "unsubscribed"]) {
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
    await build({ outDir: out, data: clone() });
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
    await build({ outDir: out, data: clone() });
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
