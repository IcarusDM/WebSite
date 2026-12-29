// Turns the public repositories of one GitHub account into site content.
// The same code runs in the browser, in server.js and in the release script.
import { parse } from "yaml";

export const API = "https://api.github.com/";
export const RAW = "https://raw.githubusercontent.com/";
export const MANIFEST = "docs/site/icarus.yml";

const safeFile = (file) =>
  typeof file === "string" &&
  !file.includes("..") &&
  /^([\w.-]+\/)*[\w.-]+\.md$/i.test(file);
const slugify = (text) =>
  String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

// Missing files are normal. Anything else fails the whole refresh, so a rate
// limit never replaces a good copy of the site with half of one.
async function read(get, url) {
  const response = await get(url);
  if (response.status === 404) return null;
  if (!response.ok)
    throw Error("GitHub request failed (" + response.status + ")");
  return response.text();
}

export function readConfig(markdown) {
  const match = String(markdown).match(/```yaml\r?\n([\s\S]*?)\r?\n```/);
  if (!match) throw Error("content/site.md needs one YAML block");
  const config = parse(match[1]);
  if (!config?.brand || !/^[a-zA-Z0-9-]+$/.test(config.org || ""))
    throw Error("content/site.md needs brand and org");
  return config;
}

async function listRepos(get, org) {
  const query = "/repos?type=public&sort=pushed&per_page=100";
  let text = await read(get, API + "orgs/" + org + query);
  const isOrg = text !== null;
  text ??= await read(get, API + "users/" + org + query);
  if (!text) throw Error("Unknown GitHub account: " + org);
  const repos = JSON.parse(text);
  // Ask for the next page only when the current one is full.
  const endpoint = API + (isOrg ? "orgs/" : "users/") + org + query;
  for (let page = 2; repos.length === 100 * (page - 1); page++) {
    const next = await read(get, endpoint + "&page=" + page);
    if (!next) throw Error("Repository list changed during pagination");
    repos.push(...JSON.parse(next));
  }
  return repos;
}

function readManifest(text) {
  try {
    const manifest = text && parse(text);
    return manifest && typeof manifest === "object" ? manifest : null;
  } catch {
    return null; // A broken manifest falls back to the README.
  }
}

async function project(get, repo, ref) {
  const file = (path) =>
    read(get, RAW + repo.full_name + "/" + ref + "/" + path);
  const manifest = readManifest(await file(MANIFEST));
  if (manifest?.hidden) return null;

  const listed = Array.isArray(manifest?.pages) ? manifest.pages : [];
  const used = new Set();
  let pages = await Promise.all(
    listed.slice(0, 20).map(async (page) => {
      if (!page?.title || !safeFile(page.file)) return null;
      const body = await file(page.file);
      return body === null
        ? null
        : { title: String(page.title), file: page.file, body };
    }),
  );
  pages = pages.filter(Boolean);
  if (!pages.length) {
    for (const name of ["README.md", "docs/README.md"]) {
      const body = await file(name);
      if (body === null) continue;
      pages = [{ title: "Overview", file: name, body }];
      break;
    }
  }
  for (const page of pages) {
    let slug = slugify(page.title) || "page";
    while (used.has(slug)) slug += "-2";
    used.add(slug);
    page.slug = slug;
  }

  return {
    slug: slugify(repo.name),
    name: repo.name,
    title: String(manifest?.title || repo.name),
    tagline: String(manifest?.tagline || repo.description || ""),
    status: manifest?.status ? String(manifest.status) : "",
    order: Number.isFinite(manifest?.order) ? manifest.order : 100,
    highlights: Array.isArray(manifest?.highlights)
      ? manifest.highlights.slice(0, 6).map(String)
      : [],
    language: repo.language,
    stars: repo.stargazers_count,
    pushed: repo.pushed_at,
    url: repo.html_url,
    repo: repo.full_name,
    ref,
    pages,
  };
}

// self is this website's own repository, which is never listed.
export async function publicProjects(get, config, self) {
  const hidden = new Set(
    (config.exclude || []).map((n) => String(n).toLowerCase()),
  );
  return (await listRepos(get, config.org)).filter(
    // Checked here too, because an authenticated request can see private ones.
    (r) =>
      !r.private &&
      (!r.visibility || r.visibility === "public") &&
      !r.disabled &&
      !r.fork &&
      !r.archived &&
      !hidden.has(r.name.toLowerCase()) &&
      r.full_name.toLowerCase() !== self.toLowerCase(),
  );
}

// refs lets previews read a branch: {"owner/name": "branch"}.
export async function loadProjects(get, config, refs = {}, self = "") {
  const repos = await publicProjects(get, config, self);
  const projects = await Promise.all(
    repos.map((r) => project(get, r, refs[r.full_name] || r.default_branch)),
  );
  return projects
    .filter(Boolean)
    .sort((a, b) => a.order - b.order || b.pushed.localeCompare(a.pushed));
}

export async function loadSite(get, repository, ref, refs = {}) {
  const base = RAW + repository + "/" + ref + "/";
  const config = readConfig(await read(get, base + "content/site.md"));
  const [about, projects] = await Promise.all([
    read(get, base + "content/about.md"),
    loadProjects(get, config, refs, repository),
  ]);
  return { config, about: about || "", projects, repository, ref };
}
