// Fetches each repo's README.md (and README.ko.md where skills.json says it exists) from GitHub, plus every
// image a README references by relative path, into content/repos/<repo>/. The build turns them into
// /<repo>/ pages. GitHub stays the source; this folder is a disposable copy and is not committed.
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "content", "repos");
const raw = (repo, path) => `https://raw.githubusercontent.com/robfold/${repo}/HEAD/${path}`;

// Relative image paths a README uses, in markdown or raw HTML.
export function imagePaths(markdown) {
  const found = new Set();
  for (const m of markdown.matchAll(/!\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) found.add(m[1]);
  for (const m of markdown.matchAll(/<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi)) found.add(m[1]);
  return [...found]
    .filter((p) => !/^[a-z][a-z0-9+.-]*:/i.test(p) && !p.startsWith("/") && !p.startsWith("#"))
    .map((p) => posix.normalize(p.replace(/^\.\//, "")))
    .filter((p) => !p.startsWith(".."));
}

async function get(url, binary = false) {
  const res = await fetch(url, { headers: { "User-Agent": "robfold.dev-sync" } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return binary ? Buffer.from(await res.arrayBuffer()) : res.text();
}

export async function sync() {
  const data = JSON.parse(await readFile(join(ROOT, "skills.json"), "utf8"));
  await rm(OUT, { recursive: true, force: true });
  const manifest = { fetchedAt: new Date().toISOString(), repos: {} };
  for (const r of data.repos) {
    const dir = join(OUT, r.repo);
    await mkdir(dir, { recursive: true });
    const files = { "README.md": await get(raw(r.repo, "README.md")) };
    if (r.koReadme) files["README.ko.md"] = await get(raw(r.repo, "README.ko.md"));
    const images = [...new Set(Object.values(files).flatMap(imagePaths))];
    for (const [name, text] of Object.entries(files)) await writeFile(join(dir, name), text);
    for (const img of images) {
      const dest = join(dir, "files", img);
      await mkdir(dirname(dest), { recursive: true });
      await writeFile(dest, await get(raw(r.repo, img), true));
    }
    manifest.repos[r.repo] = { readmes: Object.keys(files), images };
    console.log(`${r.repo}: ${Object.keys(files).join(", ")}${images.length ? `, ${images.length} image(s)` : ""}`);
  }
  await writeFile(join(OUT, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
}

if (import.meta.url === `file://${process.argv[1]}`) await sync();
