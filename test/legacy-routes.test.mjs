import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker.js";

test("six retired URLs return 410 before assets, with slash and query variants", async () => {
  const paths = ["/agent-team-roles", "/agent-team-roles/ko", "/agent-team-protocol", "/flavored-stack", "/solo-agent-guards", "/ux-writing-ko"];
  const env = { ASSETS: { fetch() { throw new Error("Retired URL reached assets"); } } };
  for (const path of paths) for (const slash of ["", "/"]) for (const query of ["", "?next=https%3A%2F%2Fexample.org&text=%0D%0ALocation%3Aevil"]) {
    for (const method of ["GET", "HEAD"]) {
      const res = await worker.fetch(new Request("https://robfold.dev" + path + slash + query, { method }), env);
      assert.equal(res.status, 410);
      assert.equal(res.headers.get("Location"), null);
      assert.equal(res.headers.get("Link"), null);
      assert.equal(res.headers.get("X-Content-Type-Options"), "nosniff");
      const body = await res.text();
      assert.doesNotMatch(body, /canonical|https?:|Location/);
      if (method === "HEAD") assert.equal(body, "");
      else assert.match(body, path.endsWith("/ko") || path === "/ux-writing-ko" ? /삭제/ : /removed/);
    }
  }
});

test("restored language routes reach assets directly and slash redirects preserve queries once", async () => {
  const requests = [];
  const env = { ASSETS: { fetch(request) { requests.push(request.url); return new Response("restored content"); } } };
  for (const path of ["/intent-interview", "/intent-interview/ko"]) for (const query of ["", "?from=old&next=https%3A%2F%2Fexample.org"]) {
    const redirected = await worker.fetch(new Request("https://robfold.dev" + path + query), env);
    assert.equal(redirected.status, 301);
    assert.equal(redirected.headers.get("Location"), path + "/" + query);
    const final = await worker.fetch(new Request(new URL(redirected.headers.get("Location"), "https://robfold.dev")), env);
    assert.equal(final.status, 200);
    assert.equal(final.headers.get("Location"), null);
    assert.equal(await final.text(), "restored content");
  }
  assert.equal(requests.length, 4);
  const image = await worker.fetch(new Request("https://robfold.dev/intent-interview/_files/assets/demo.gif"), env);
  assert.equal(image.status, 200);
});

test("unlisted old subpaths and unrelated paths retain their previous routing", async () => {
  const env = { ASSETS: { fetch() { return new Response("existing asset routing", { status: 202 }); } } };
  for (const path of ["/intent-interview/old", "/intent-interview/ko/old"]) {
    const res = await worker.fetch(new Request("https://robfold.dev" + path + "?from=old"), env);
    assert.equal(res.status, 301);
    assert.equal(res.headers.get("Location"), "/?from=old");
  }
  for (const path of ["/copywriting-ko/", "/agent-team-protocol/ko/", "/agent-team-roles/old", "/painless-spec/", "/intent-interview-example/"]) {
    const res = await worker.fetch(new Request("https://robfold.dev" + path), env);
    assert.equal(res.status, 202);
  }
});
