import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { API, MANIFEST, readConfig } from "../../src/feed.js";
import { plan } from "./plan.js";

// Never follow redirects from a renamed repository with the writer credential.
export function client(token) {
  return async (path, method = "GET", body) => {
    const response = await fetch(API + path, {
      method,
      redirect: "error",
      signal: AbortSignal.timeout(20000),
      headers: {
        "User-Agent": "icarus-site-docs",
        Accept: "application/vnd.github+json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!response.ok) {
      if (
        response.status === 404 &&
        method === "GET" &&
        path.endsWith("/commits/main")
      )
        return null;
      const { message } = await response.json().catch(() => ({}));
      if (
        response.status === 409 &&
        message?.includes("Git Repository is empty")
      )
        return null;
      throw Error(
        method + " " + path + " returned " + response.status + " " + message,
      );
    }
    return response.json();
  };
}

export function eligible(repo, owner) {
  return (
    repo.owner?.login?.toLowerCase() === owner.toLowerCase() &&
    /^[a-z0-9_.-]+$/i.test(repo.name) &&
    repo.full_name.toLowerCase() === (owner + "/" + repo.name).toLowerCase() &&
    ((repo.visibility === "public" && repo.private === false) ||
      (repo.visibility === "private" && repo.private === true)) &&
    !repo.archived &&
    !repo.fork &&
    !repo.disabled &&
    !!repo.default_branch
  );
}

export async function onboard(repo, read, write, target = "main") {
  const root = "repos/" + repo.full_name;
  if (
    typeof target !== "string" ||
    !target ||
    target.split("/").some((s) => !s || s === "." || s === "..")
  )
    throw Error("Invalid documentation branch");
  const branch = target.split("/").map(encodeURIComponent).join("/");
  let base = await read(root + "/commits/" + branch);
  let initialized = [];
  if (!base) {
    if (target !== "main") throw Error("Missing target branch");
    // Do not copy an unpublished development branch to main. Only bootstrap
    // an entirely empty repository. GitHub requires its first file via Contents.
    const branches = await read(root + "/branches?per_page=1");
    if (branches.length) throw Error("Waiting for a main branch");
    const empty = { truncated: false, tree: [] };
    const files = plan(repo, empty);
    if (!write) return Object.keys(files);
    await verify(repo, read);
    const first = "docs/site/AGENTS.md";
    const created = await write(root + "/contents/" + first, "PUT", {
      branch: "main",
      message: "Initialize Icarus docs on main",
      content: Buffer.from(files[first]).toString("base64"),
    });
    base = { sha: created.commit.sha, commit: created.commit };
    initialized = [first];
  }
  const tree = await read(
    root + "/git/trees/" + base.commit.tree.sha + "?recursive=1",
  );
  if (tree.truncated) throw Error("Tree is incomplete");
  const manifest = tree.tree.find((item) => item.path === MANIFEST);
  let existing;
  if (manifest) {
    if (manifest.mode !== "100644" && manifest.mode !== "100755")
      throw Error("Unsafe manifest path");
    const blob = await read(root + "/git/blobs/" + manifest.sha);
    if (blob.encoding !== "base64") throw Error("Unexpected GitHub response");
    existing = Buffer.from(blob.content, "base64").toString("utf8");
  }
  const additions = plan(repo, tree, existing);
  const paths = Object.keys(additions);
  if (!paths.length || !write) return initialized.concat(paths);

  // Check again immediately before writing. A non-fast-forward ref update
  // will fail if another author commits while these objects are being built.
  await verify(repo, read);
  const created = await write(root + "/git/trees", "POST", {
    base_tree: base.commit.tree.sha,
    tree: Object.entries(additions).map(([path, content]) => ({
      path,
      mode: "100644",
      type: "blob",
      content,
    })),
  });
  const commit = await write(root + "/git/commits", "POST", {
    message: "Set up Icarus project docs and agent guidance",
    tree: created.sha,
    parents: [base.sha],
  });
  await write(root + "/git/refs/heads/" + branch, "PATCH", {
    sha: commit.sha,
    force: false,
  });
  return initialized.concat(paths);
}

async function verify(repo, read) {
  const current = await read("repos/" + repo.full_name);
  if (
    !eligible(current, repo.owner.login) ||
    current.id !== repo.id ||
    current.default_branch !== repo.default_branch ||
    current.visibility !== repo.visibility
  )
    throw Error("Repository changed during scan");
}

// This inventory stays inside the docs workflow. Never return it from the site API.
export async function inventory(read, config, self, id) {
  const excluded = new Set(
    [self.split("/")[1], ...(config.exclude || [])].map((n) => n.toLowerCase()),
  );
  const repos = [];
  if (id) {
    if (!/^[1-9][0-9]{0,18}$/.test(id)) throw Error("Invalid repository ID");
    const repo = await read("repositories/" + id);
    if (String(repo.id) !== id) throw Error("Unexpected repository ID");
    repos.push(repo);
  } else {
    for (let page = 1; ; page++) {
      const items = await read(
        "orgs/" +
          config.org +
          "/repos?type=all&sort=full_name&per_page=100&page=" +
          page,
      );
      repos.push(...items);
      if (items.length < 100) break;
    }
  }
  return repos.filter(
    (repo) =>
      eligible(repo, config.org) && !excluded.has(repo.name.toLowerCase()),
  );
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length > 1 || args.some((a) => a !== "--apply"))
    throw Error("Use --apply to write or omit for a preview");
  const config = readConfig(await readFile("content/site.md", "utf8"));
  const self = process.env.GITHUB_REPOSITORY || "IcarusDM/WebSite";
  const [owner] = self.split("/");
  if (
    owner.toLowerCase() !== config.org.toLowerCase() ||
    self.toLowerCase() !== "IcarusDM/WebSite".toLowerCase()
  )
    throw Error("Incorrect publishing account");
  const review = new Set(
    (config.reviewDocs || []).map((name) => name.toLowerCase()),
  );
  const apply = args.includes("--apply");
  const token = process.env.ICARUS_DOCS_TOKEN;
  if (apply && !token)
    throw Error("Set ICARUS_DOCS_TOKEN in Actions secrets first");
  const read = client(token || process.env.GITHUB_TOKEN);
  const write = apply ? read : null;
  const repos = await inventory(read, config, self, process.env.DOCS_REPO_ID);
  let failed = 0,
    changes = 0,
    reviews = 0;
  for (const repo of repos) {
    // WebSite Actions logs and summaries are public.
    const label = repo.private ? "Private project" : repo.full_name;
    try {
      const manual = review.has(repo.name.toLowerCase());
      const target = config.docsBranches?.[repo.name] ?? "main";
      const paths = await onboard(repo, read, manual ? null : write, target);
      if (manual && paths.length) {
        reviews++;
        console.log(label, "review required:", paths.join(", "));
        continue;
      }
      if (paths.length) changes++;
      console.log(
        label + "@" + target,
        paths.length
          ? (apply ? "added" : "would add") + " " + paths.join(", ")
          : "no additions",
      );
    } catch (e) {
      failed++;
      console.error(
        label,
        repo.private
          ? "Check access, main branch and repository rules."
          : e.message,
      );
    }
  }
  console.log(
    changes +
      " repositories " +
      (apply ? "updated" : "with missing files") +
      ", " +
      reviews +
      " need review, " +
      failed +
      " failed.",
  );
  if (failed) process.exitCode = 1;
  if (!apply && changes && !token && process.env.GITHUB_ACTIONS === "true") {
    console.log(
      "::warning::Preview only. Supply ICARUS_DOCS_TOKEN and run in apply mode to add missing documentation.",
    );
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await main();
