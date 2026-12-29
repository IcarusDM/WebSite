import { test } from "node:test";
import assert from "node:assert/strict";
import { parse } from "yaml";
import { plan } from "./plan.js";
import { eligible, onboard, inventory } from "./sync.js";
import {
  API,
  RAW,
  MANIFEST,
  loadProjects,
  publicProjects,
} from "../../src/feed.js";

const repo = {
  id: 1,
  name: "Light",
  full_name: "Org/Light",
  owner: { login: "Org" },
  default_branch: "release/stable",
  description: "A desk lamp controller.",
  visibility: "public",
  private: false,
};
const tree = (...names) => ({
  truncated: false,
  tree: names.map((path) => ({ path, mode: "100644", type: "blob" })),
});

test("new scaffold is discoverable, linked, and stable on the second scan", async () => {
  const files = plan(repo, tree("README.md"));
  const settings = parse(files[MANIFEST]);
  assert.equal(settings.title, repo.name);
  for (const file of ["AGENTS.md", "CLAUDE.md"])
    assert.match(files[file], /docs\/site\/AGENTS.md/);
  assert.match(files["docs/site/AGENTS.md"], /icarus.yml/);
  assert.equal(settings.pages[1].file, "README.md");
  const next = tree("README.md", ...Object.keys(files));
  assert.deepEqual(plan(repo, next, files[MANIFEST]), {});
  const [project] = await loadProjects(
    async (url) => {
      if (url.startsWith(API)) return Response.json([repo]);
      const file = url.slice(
        (RAW + repo.full_name + "/" + repo.default_branch + "/").length,
      );
      return new Response(files[file] || "Readme text");
    },
    { org: "Org" },
  );
  assert.match(project.pages[0].body, /desk lamp controller/);
  assert.deepEqual(
    project.pages.map((p) => p.file),
    ["docs/site/overview.md", "README.md"],
  );
  assert.ok(!project.pages.some((p) => p.file.endsWith("AGENTS.md")));
});

test("preserve custom agents, manifests, pages and deliberate opt-outs", () => {
  const current = tree(
    MANIFEST,
    "docs/site/README.md",
    "AGENTS.md",
    "CLAUDE.md",
  );
  const custom = "pages: [{title: Guide, file: docs/start.md}]";
  assert.deepEqual(Object.keys(plan(repo, current, custom)), [
    "docs/site/AGENTS.md",
  ]);
  assert.deepEqual(plan(repo, current, "hidden: true"), {});
  assert.deepEqual(plan(repo, tree(".no-icarus-docs")), {});
  assert.throws(() => plan(repo, current, "bad: ["));
  assert.throws(() => plan(repo, { truncated: true, tree: [] }));
  assert.throws(() => plan(repo, tree("docs")));
  assert.throws(() => plan(repo, tree("DOCS/site/icarus.yml")));
  const partial = plan(
    repo,
    current,
    "pages: [{title: Help, file: docs/site/overview.md}]",
  );
  assert.ok(partial["docs/site/overview.md"]);
  assert.ok(!partial[MANIFEST]);
});

test("public and private organization projects are eligible for setup", () => {
  assert.ok(eligible(repo, "Org"));
  for (const patch of [
    { private: true },
    { visibility: "internal" },
    { fork: true },
    { archived: true },
    { disabled: true },
    { owner: { login: "Other" } },
    { default_branch: null },
  ]) {
    assert.ok(!eligible({ ...repo, ...patch }, "Org"));
  }
});

test("both readers and automation discover projects beyond the first 100", async () => {
  const first = Array.from({ length: 100 }, (_, n) => ({
    ...repo,
    name: "r" + n,
    full_name: "Org/r" + n,
  }));
  const result = await publicProjects(
    async (url) => Response.json(url.endsWith("&page=2") ? [repo] : first),
    { org: "Org", exclude: ["r0"] },
    "Org/r1",
  );
  assert.equal(result.length, 99);
  assert.equal(result.at(-1).name, "Light");
});

test("one atomic, non-forced update to the scanned branch, with no writes on preview or changed ownership", async () => {
  const calls = [];
  const read = async (path) => {
    if (path.endsWith("/commits/main"))
      return { sha: "head", commit: { tree: { sha: "base" } } };
    if (path.endsWith("/git/trees/base?recursive=1")) return tree("README.md");
    assert.equal(path, "repos/Org/Light");
    return repo;
  };
  const write = async (path, method, value) => {
    calls.push({ path, method, value });
    return { sha: "new" + calls.length };
  };
  const files = await onboard(repo, read, null);
  assert.equal(calls.length, 0);
  await assert.rejects(
    onboard(
      repo,
      async (path) =>
        path.endsWith("Light") ? { ...repo, private: true } : read(path),
      write,
    ),
  );
  assert.equal(calls.length, 0);
  await onboard(repo, read, write);
  assert.equal(calls.length, 3);
  assert.equal(calls[0].value.base_tree, "base");
  assert.deepEqual(
    calls[0].value.tree.map((f) => f.path),
    files,
  );
  assert.deepEqual(calls[1].value.parents, ["head"]);
  assert.deepEqual(calls[2], {
    method: "PATCH",
    path: "repos/Org/Light/git/refs/heads/main",
    value: { sha: "new2", force: false },
  });
});

test("a docs branch uses its own base tree and ref while the release branch stays the default", async () => {
  const calls = [];
  const read = async (path) => {
    if (path.endsWith("/commits/Alpha"))
      return { sha: "alpha", commit: { tree: { sha: "base" } } };
    if (path.endsWith("/git/trees/base?recursive=1"))
      return tree("README.md", "AGENTS.md", "CLAUDE.md");
    assert.equal(path, "repos/Org/Light");
    return repo;
  };
  const write = async (path, method, value) => {
    calls.push({ path, method, value });
    return { sha: "created" };
  };
  const additions = await onboard(repo, read, write, "Alpha");
  assert.ok(additions.includes(MANIFEST));
  assert.ok(!additions.includes("AGENTS.md"));
  assert.deepEqual(calls[1].value.parents, ["alpha"]);
  assert.equal(calls[2].path, "repos/Org/Light/git/refs/heads/Alpha");
  assert.equal(calls[2].value.force, false);
  await assert.rejects(onboard(repo, read, write, "../main"));
  await assert.rejects(
    onboard(
      repo,
      async () => {
        throw Error("404");
      },
      write,
      "missing",
    ),
    /404/,
  );
  assert.equal(calls.length, 3);
});

const privateRepo = {
  ...repo,
  id: 2,
  visibility: "private",
  private: true,
  name: "Private",
  full_name: "Org/Private",
};
test("the automation can discover private projects, but the public feed gets no project or content", async () => {
  const config = { org: "Org" };
  const read = async (path) => {
    assert.match(path, /^orgs\/Org\/repos\?type=all&/);
    return [repo, privateRepo];
  };
  assert.deepEqual(await inventory(read, config, "Org/Site"), [
    repo,
    privateRepo,
  ]);
  const projects = await loadProjects(async (url) => {
    assert.ok(!url.includes("Org/Private"));
    return url.startsWith(API)
      ? Response.json([privateRepo])
      : new Response("never");
  }, config);
  assert.deepEqual(projects, []);
  const files = plan(privateRepo, tree("README.md"));
  const manifest = parse(files[MANIFEST]);
  assert.equal(manifest.hidden, true);
  assert.deepEqual(
    manifest.pages.map((p) => p.file),
    ["docs/site/overview.md"],
  );
  assert.ok(!files["docs/site/overview.md"].includes(repo.description));
  assert.deepEqual(
    plan(
      privateRepo,
      tree("README.md", ...Object.keys(files)),
      files[MANIFEST],
    ),
    {},
  );
});
test("a delivery selects exactly one eligible ID, with no cross-org writes", async () => {
  const read = async (path) => {
    assert.equal(path, "repositories/2");
    return privateRepo;
  };
  const config = { org: "Org" };
  assert.deepEqual(await inventory(read, config, "Org/Site", "2"), [
    privateRepo,
  ]);
  assert.deepEqual(
    await inventory(read, { ...config, exclude: ["private"] }, "Org/Site", "2"),
    [],
  );
  assert.deepEqual(
    await inventory(read, { org: "Other" }, "Other/Site", "2"),
    [],
  );
  await assert.rejects(inventory(read, config, "Org/Site", "2/../3"));
});
test("new empty project initializes on main and uses the created tree for the remaining files", async () => {
  const writes = [];
  const read = async (path) => {
    if (path.endsWith("/commits/main")) return null;
    if (path.endsWith("/branches?per_page=1")) return [];
    if (path.endsWith("/git/trees/first?recursive=1"))
      return tree("docs/site/AGENTS.md");
    assert.equal(path, "repos/Org/Light");
    return repo;
  };
  const write = async (path, method, value) => {
    writes.push({ path, method, value });
    if (method === "PUT")
      return { commit: { sha: "initial", tree: { sha: "first" } } };
    return { sha: "next" };
  };
  const preview = await onboard(repo, read, null);
  assert.equal(writes.length, 0);
  const paths = await onboard(repo, read, write);
  assert.deepEqual(paths.sort(), preview.sort());
  assert.equal(writes[0].value.branch, "main");
  assert.equal(writes[0].value.sha, undefined);
  assert.equal(writes[1].value.base_tree, "first");
  assert.deepEqual(writes[2].value.parents, ["initial"]);
  assert.equal(writes[3].value.force, false);
  await assert.rejects(
    onboard(
      repo,
      (p) => (p.includes("/branches?") ? [{ name: "development" }] : read(p)),
      write,
    ),
    /main/,
  );
  assert.equal(writes.length, 4);
});
