import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { API, MANIFEST, publicProjects, readConfig } from "../../src/feed.js";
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
    repo.visibility === "public" &&
    repo.private === false &&
    !repo.archived &&
    !repo.fork &&
    !repo.disabled &&
    !!repo.default_branch
  );
}

export async function onboard(repo, read, write, target = repo.default_branch) {
  const root = "repos/" + repo.full_name;
  if (
    typeof target !== "string" ||
    !target ||
    target.split("/").some((s) => !s || s === "." || s === "..")
  )
    throw Error("Invalid documentation branch");
  const branch = target.split("/").map(encodeURIComponent).join("/");
  const base = await read(root + "/commits/" + branch);
  if (!base) return []; // Empty repository. Its first push will initialize the branch.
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
  if (!paths.length || !write) return paths;

  // Check again immediately before writing. A non-fast-forward ref update
  // will fail if another author commits while these objects are being built.
  const latest = await read(root);
  if (
    !eligible(latest, repo.owner.login) ||
    latest.id !== repo.id ||
    latest.default_branch !== repo.default_branch
  )
    throw Error("Repository changed during scan");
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
    message: "Set up Icarus public docs and agent guidance",
    tree: created.sha,
    parents: [base.sha],
  });
  await write(root + "/git/refs/heads/" + branch, "PATCH", {
    sha: commit.sha,
    force: false,
  });
  return paths;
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
  const read = client(process.env.GITHUB_TOKEN);
  const write = apply ? client(token) : null;
  const repos = await publicProjects(
    async (url) => Response.json(await read(url.slice(API.length))),
    config,
    self,
  );
  let failed = 0,
    changes = 0,
    reviews = 0;
  for (const repo of repos) {
    if (!eligible(repo, owner)) {
      console.log(
        "Skipped",
        repo.full_name,
        "(not a public project with a default branch)",
      );
      continue;
    }
    try {
      const manual = review.has(repo.name.toLowerCase());
      const target = config.docsBranches?.[repo.name] ?? repo.default_branch;
      const paths = await onboard(repo, read, manual ? null : write, target);
      if (manual && paths.length) {
        reviews++;
        console.log(repo.full_name, "review required:", paths.join(", "));
        continue;
      }
      if (paths.length) changes++;
      console.log(
        repo.full_name + "@" + target,
        paths.length
          ? (apply ? "added" : "would add") + " " + paths.join(", ")
          : "no additions",
      );
    } catch (e) {
      failed++;
      console.error(repo.full_name, e.message);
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
