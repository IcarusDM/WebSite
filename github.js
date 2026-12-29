import { readFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { parse } from "yaml";

const repository = process.env.SITE_REPO || "IcarusDM/WebSite";
const branch = process.env.SITE_REF || "main";
const namePattern = /^[a-zA-Z0-9-]+\/[\w.-]+$/;
const allowedRepos = new Set(
  [repository, ...(process.env.DOC_REPOS || "").split(",")].map((s) =>
    s.trim().toLowerCase(),
  ),
);
function checkRepository(repo) {
  if (!namePattern.test(repo) || !allowedRepos.has(repo.toLowerCase()))
    throw Error("Check the repository allowlist");
}

async function credentials() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
  if (process.env.USE_GH_CLI === "1") {
    const { stdout } = await promisify(execFile)(
      "gh",
      ["auth", "token", "--hostname", "github.com"],
      { timeout: 3000 },
    );
    return stdout.trim();
  }
}

async function github(path, token, raw = false) {
  const headers = {
    Accept: raw
      ? "application/vnd.github.raw+json"
      : "application/vnd.github+json",
  };
  if (token) headers.Authorization = "Bearer " + token;
  const result = await fetch("https://api.github.com/" + path, {
    headers,
    signal: AbortSignal.timeout(8000),
    redirect: "error",
  });
  if (!result.ok) throw Error("GitHub returned " + result.status);
  return raw ? result.text() : result.json();
}

function validateLinks(links, dropdown = false) {
  for (const item of links) {
    if (typeof item.label !== "string" || !item.label.trim())
      throw Error("Missing menu label");
    if (dropdown && item.group === "products") continue;
    if (dropdown && Array.isArray(item.items) && item.items.length) {
      validateLinks(item.items);
      continue;
    }
    if (
      typeof item.href !== "string" ||
      !/^(?:\/(?![\/\\])|https:\/\/|mailto:)/i.test(item.href)
    )
      throw Error("Invalid menu URL");
  }
}
function readConfig(markdown) {
  const match = markdown.match(/^```yaml\s*\n([\s\S]*?)^```/m);
  if (!match) throw Error("Missing YAML configuration");
  return parse(match[1], { maxAliasCount: 0 });
}

async function remoteFile(repo, ref, path, token) {
  if (
    !namePattern.test(repo) ||
    !path.endsWith(".md") ||
    path.split("/").some((part) => !part || part === "." || part === "..")
  )
    throw Error("Invalid Markdown source");
  const file = path.split("/").map(encodeURIComponent).join("/");
  return github(
    "repos/" + repo + "/contents/" + file + "?ref=" + encodeURIComponent(ref),
    token,
    true,
  );
}

export async function siteContent(remote = true, publishing = false) {
  const token = remote || publishing ? await credentials() : null;
  const local = (file) =>
    readFile(new URL("./content/" + file, import.meta.url), "utf8");
  const revisions = new Map();
  function revision(repo, ref) {
    checkRepository(repo);
    const key = repo + "@" + ref;
    if (!revisions.has(key))
      revisions.set(
        key,
        github(
          "repos/" + repo + "/commits/" + encodeURIComponent(ref),
          token,
        ).then((data) => data.sha),
      );
    return revisions.get(key);
  }
  const sha = remote ? await revision(repository, branch) : null;
  const config = readConfig(
    remote
      ? await remoteFile(repository, sha, "content/site.md", token)
      : await local("site.md"),
  );
  for (const key of [
    "actions",
    "menu",
    "footer",
    "pages",
    "models",
    "suggestions",
  ]) {
    if (!Array.isArray(config[key]) || !config[key].length)
      throw Error("Missing " + key);
  }
  if (
    !config.brand ||
    !config.heading ||
    !config.org ||
    !config.actions?.length
  )
    throw Error("Incomplete site configuration");
  validateLinks(config.menu, true);
  validateLinks(config.actions);
  validateLinks(config.footer);
  if (
    !config.models.every((m) => typeof m === "string" && m.trim()) ||
    !config.suggestions.every(
      (s) => typeof s.label === "string" && typeof s.prompt === "string",
    )
  )
    throw Error("Invalid chat configuration");
  const slugs = new Set(["products", "chat", "signin"]);
  const pages = await Promise.all(
    config.pages.map(async (page) => {
      if (
        !/^[a-z0-9-]+$/.test(page.slug) ||
        !page.title ||
        !/^([\w-]+\/)*[\w.-]+\.md$/.test(page.file)
      )
        throw Error("Invalid page");
      if (slugs.has(page.slug)) throw Error("Duplicate or reserved slug");
      slugs.add(page.slug);
      const repo = page.repo || repository;
      const ref = page.ref || (page.repo ? "main" : branch);
      let body;
      if (remote || (publishing && page.repo && page.repo !== repository)) {
        body = await remoteFile(
          repo,
          await revision(repo, ref),
          page.file,
          token,
        );
      } else {
        try {
          if (page.fallback && !/^[\w.-]+\.md$/.test(page.fallback))
            throw Error("Invalid fallback");
          if (publishing && !page.file.startsWith("content/")) {
            body = await readFile(
              new URL("./" + page.file, import.meta.url),
              "utf8",
            );
          } else
            body = await local(
              page.fallback || page.file.replace(/^content\//, ""),
            );
        } catch (error) {
          if (publishing || error.code !== "ENOENT") throw error;
          body =
            "This page is available when GitHub reconnects. [Back home](/)";
        }
      }
      return { ...page, body, repo, ref };
    }),
  );
  return { ...config, pages, sha, repository };
}

export async function projects(org) {
  if (!/^[a-zA-Z0-9-]+$/.test(org)) throw Error("Invalid organization");
  // Only advertise repositories visible to anonymous visitors.
  const response = await github(
    "orgs/" + org + "/repos?type=public&sort=updated&per_page=12",
  );
  return response
    .filter((r) => !r.private && !r.fork && !r.archived)
    .map((r) => ({
      name: r.name,
      description: r.description,
      url: r.html_url,
      stars: r.stargazers_count,
      language: r.language,
    }));
}

export function cached(load, fallback, ttl) {
  let value,
    expires = 0,
    pending;
  async function refresh() {
    try {
      value = await load();
      expires = Date.now() + ttl;
    } catch (error) {
      console.warn("GitHub refresh failed:", error.message);
      value ??= fallback;
      expires = Date.now() + 15000;
    }
    return value;
  }
  return async () => {
    if (Date.now() < expires) return value;
    pending ??= refresh().finally(() => {
      pending = null;
    });
    return pending;
  };
}
