import { describe, it } from "vitest";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build, cleanReadme, profileReadme } from "../../scripts/build.mjs";

const hidden = ["agent-team-protocol", "agent-team-roles", "copywriting-ko",
  "solo-agent-guards", "ux-writing-ko", "flavored-stack"];

describe("Feature: Retire unfinished tools from the public site", () => {
  it("Given the public catalog, When the site builds, Then retired tools leave the indexes and only unchanged bookmarks lead home", async () => {
    // Given an isolated output directory and the production catalog
    const out = await mkdtemp(join(tmpdir(), "robfold-retired-"));
    try {
      // When the site and its public indexes are built
      await build({ outDir: out });
      const indexes = await Promise.all(["index.html", "ko/index.html", "sitemap.xml", "llms.txt", "skills.json"]
        .map((file) => readFile(join(out, file), "utf8")));
      indexes.push(profileReadme(JSON.parse(indexes.at(-1))));
      const redirects = (await readFile(join(out, "_redirects"), "utf8")).split("\n");
      // Restored pages must not be shadowed by exact or wildcard redirects.
      assert.ok(!redirects.some(line => line.startsWith("/intent-interview")));
      // Then each retired tool is absent and both old language paths redirect
      for (const name of hidden) {
        for (const index of indexes) assert.ok(!index.includes(name), name);
        assert.ok(!existsSync(join(out, name)), name);
        const home = ["ux-writing-ko", "copywriting-ko"].includes(name) ? "/ko/" : "/";
        for (const path of [`/${name}`, `/${name}/`]) assert.equal(redirects.includes(`${path} ${home} 301`), name === "copywriting-ko");
        for (const path of [`/${name}/ko`, `/${name}/ko/`]) assert.equal(redirects.includes(`${path} /ko/ 301`), name !== "agent-team-roles");
        assert.ok(redirects.includes(`/${name}/* ${home} 301`), "unlisted subpaths keep their previous rule");
      }
    } finally {
      await rm(out, { recursive: true, force: true });
    }
  });

  it("Given links in a public README, When it is rendered, Then retired links keep their text and public links still work", () => {
    // Given repo, directory and on-site links, and a similarly named public repo
    const paths = hidden.flatMap((name) => [`https://github.com/robfold/${name}/tree/main`,
      `../${name}/`, `https://robfold.dev/${name}/ko/`, `https://skills.sh/robfold/${name}/example`]);
    const visible = ["https://github.com/robfold/agent-team-roles-example", "https://github.com/robfold/intent-interview"];
    const html = [...paths, ...visible].map((href) => `<a href="${href}">label</a>`).join("");
    // When the other tool's README is rendered
    const result = cleanReadme(html, "https://robfold.dev/ste-ko/");
    // Then both public URLs are clickable and all original labels remain
    assert.deepEqual([...result.matchAll(/href="([^"]+)"/g)].map((m) => m[1]), visible);
    assert.equal(result.match(/>label</g)?.length, paths.length + visible.length);
  });

  it("Given both kit offers, When the kit pages build, Then visitors can switch languages and use the same consent form", async () => {
    // Given a temporary output directory
    const out = await mkdtemp(join(tmpdir(), "robfold-kit-"));
    try {
      // When the kit pages are built
      await build({ outDir: out });
      // Then the offer links, single notification form and consent checks remain in both languages
      for (const [file, other] of [["kit/index.html", "/ko/kit/"], ["ko/kit/index.html", "/kit/"]]) {
        const html = await readFile(join(out, file), "utf8");
        assert.ok(html.includes(`href="${other}" hreflang=`));
        for (const skill of ["agent-team-roles", "agent-team-protocol"]) {
          assert.ok(!html.includes(`href="https://github.com/robfold/${skill}"`), `${file} links to ${skill}`);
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
      assert.doesNotMatch(await readFile(join(out, "llms.txt"), "utf8"), /robfold\.dev\/kit\//);
    } finally {
      await rm(out, { recursive: true, force: true });
    }
  });
});
