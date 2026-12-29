import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { siteContent, cached, projects } from "./github.js";

test("bundled routes and links resolve locally", async () => {
  const site = await siteContent(false);
  const routes = new Set([
    "/",
    "/products",
    "/signin",
    "/chat",
    ...site.pages.map((p) => "/" + p.slug),
  ]);
  for (const link of [...site.menu, ...site.actions, ...site.footer]) {
    if (link.href?.startsWith("/")) assert.ok(routes.has(link.href), link.href);
  }
  for (const p of site.pages) {
    assert.doesNotMatch(p.body, /GitHub reconnects/);
    if (p.art) await readFile("public/" + p.art + ".webp");
  }
});
test("refresh pins pages to one revision and accepts menu and body changes", async (t) => {
  const markdown = await readFile("content/site.md", "utf8");
  const demo = await siteContent(false);
  let requests = 0;
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.includes("/commits/")) {
      requests++;
      return Response.json({ sha: "abc123" });
    }
    assert.equal(new URL(url).searchParams.get("ref"), "abc123");
    return new Response(
      url.includes("/contents/content/site.md")
        ? markdown.replace("Pricing", "Plans")
        : "## Remote copy",
    );
  });
  const remote = await siteContent();
  assert.equal(requests, 1);
  assert.equal(remote.pages.length, demo.pages.length);
  assert.ok(remote.menu.some((link) => link.label === "Plans"));
  assert.ok(remote.pages.every((page) => page.body === "## Remote copy"));
});
test("a missing configured document rejects the snapshot", async (t) => {
  const markdown = await readFile("content/site.md", "utf8");
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.includes("/commits/")) return Response.json({ sha: "abc123" });
    if (url.includes("/contents/content/site.md"))
      return new Response(markdown);
    return new Response("", { status: 404 });
  });
  await assert.rejects(siteContent(), /404/);
});
test("simultaneous loads share one request, then keep the last good value on error", async (t) => {
  t.mock.method(console, "warn", () => {});
  let calls = 0;
  const get = cached(
    async () => {
      if (++calls === 1) return "live";
      throw Error("offline");
    },
    "demo",
    0,
  );
  assert.deepEqual(await Promise.all([get(), get()]), ["live", "live"]);
  assert.equal(calls, 1);
  assert.equal(await get(), "live");
  assert.equal(calls, 2);
  const cold = cached(
    async () => {
      throw Error("offline");
    },
    "demo",
    1000,
  );
  assert.equal(await cold(), "demo");
});
test("organization promotion only shows active public originals", async (t) => {
  t.mock.method(globalThis, "fetch", async (url, { headers }) => {
    assert.equal(headers.Authorization, undefined);
    return Response.json([
      { name: "visible" },
      { private: true },
      { archived: true },
      { fork: true },
    ]);
  });
  assert.deepEqual(
    (await projects("IcarusDM")).map((r) => r.name),
    ["visible"],
  );
});
