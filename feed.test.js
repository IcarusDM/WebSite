import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { loadProjects, readConfig, API, RAW, MANIFEST } from "./src/feed.js";

const repo = (name, extra = {}) => ({
  name,
  full_name: "Acme/" + name,
  default_branch: "main",
  html_url: "https://github.com/Acme/" + name,
  pushed_at: "2026-01-01T00:00:00Z",
  ...extra,
});
function fake(repos, files) {
  return async (url) => {
    if (url.startsWith(API + "orgs/")) return Response.json(repos);
    const body = files[url.slice(RAW.length)];
    return body === undefined
      ? new Response("", { status: 404 })
      : new Response(body);
  };
}

test("private, forked, archived, excluded and hidden repositories stay off", async () => {
  const projects = await loadProjects(
    fake(
      [
        repo("shown"),
        repo("secret", { private: true }),
        repo("copy", { fork: true }),
        repo("old", { archived: true }),
        repo("Skipped"),
        repo("quiet"),
      ],
      {
        "Acme/shown/main/README.md": "# Hi",
        ["Acme/quiet/main/" + MANIFEST]: "hidden: true",
      },
    ),
    { org: "Acme", exclude: ["skipped"] },
  );
  assert.deepEqual(
    projects.map((p) => p.name),
    ["shown"],
  );
});
test("the website's own repository is never listed", async () => {
  const projects = await loadProjects(
    fake([repo("Site"), repo("app")], {}),
    { org: "Acme" },
    {},
    "acme/site",
  );
  assert.deepEqual(
    projects.map((p) => p.name),
    ["app"],
  );
});
test("a manifest chooses pages and order, and unsafe paths are dropped", async () => {
  const manifest = [
    "title: Tool",
    "order: 1",
    "pages:",
    "  - {title: Guide, file: docs/guide.md}",
    "  - {title: Escape, file: ../other/x.md}",
    "  - {title: Code, file: main.py}",
    "  - {title: Gone, file: docs/gone.md}",
  ].join("\n");
  const [tool, plain] = await loadProjects(
    fake([repo("plain"), repo("tool")], {
      ["Acme/tool/main/" + MANIFEST]: manifest,
      "Acme/tool/main/docs/guide.md": "guide",
      "Acme/plain/main/docs/README.md": "fallback",
    }),
    { org: "Acme" },
  );
  assert.equal(tool.title, "Tool");
  assert.deepEqual(
    tool.pages.map((p) => p.slug),
    ["guide"],
  );
  assert.equal(plain.pages[0].body, "fallback");
});
test("a preview ref reads another branch and a rate limit fails the refresh", async () => {
  const [p] = await loadProjects(
    fake([repo("a")], { "Acme/a/next/README.md": "next" }),
    { org: "Acme" },
    { "Acme/a": "next" },
  );
  assert.equal(p.pages[0].body, "next");
  await assert.rejects(
    loadProjects(async () => new Response("", { status: 403 }), { org: "Acme" }),
    /403/,
  );
});
test("the shipped settings parse", async () => {
  assert.equal(
    readConfig(await readFile("content/site.md", "utf8")).org,
    "IcarusDM",
  );
});
