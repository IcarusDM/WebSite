import { readFileSync } from "node:fs";
import { parse, stringify } from "yaml";
import { MANIFEST } from "../../src/feed.js";

const template = (name) =>
  readFileSync(new URL(name, import.meta.url), "utf8").replaceAll("\r\n", "\n");
const handoff = template("AGENTS.md");
const guide = template("README.md");
const overview = "docs/site/overview.md";
const instructions = "docs/site/AGENTS.md";
const pointer =
  "## Public website documentation\n\nWhen changing a public feature, read [the Icarus docs checklist](docs/site/AGENTS.md) and update the listed pages in the same change. Follow this repository's review and privacy rules.\n";

// Plan additions from a complete Git tree. Never replace a file, directory,
// symlink, or another spelling of an existing path on case-insensitive systems.
export function plan(repo, tree, manifestText) {
  if (tree.truncated !== false)
    throw Error("Incomplete tree. Skipping writes.");
  const paths = new Map(
    tree.tree.map((item) => [item.path.toLowerCase(), item]),
  );
  if (paths.size !== tree.tree.length) throw Error("Ambiguous filename casing");
  if (paths.has(".no-icarus-docs")) return {};
  for (const dir of ["docs", "docs/site"]) {
    const item = paths.get(dir);
    if (item && (item.type !== "tree" || item.path !== dir))
      throw Error("Check directory " + dir);
  }
  const files = {};
  function add(path, body) {
    const item = paths.get(path.toLowerCase());
    if (!item) files[path] = body;
    else if (item.path !== path || !["100644", "100755"].includes(item.mode))
      throw Error("Check path " + path);
  }
  if (paths.has(MANIFEST)) {
    if (typeof manifestText !== "string") throw Error("Cannot read manifest");
    const manifest = parse(manifestText, { maxAliasCount: 0 });
    if (!manifest || typeof manifest !== "object" || Array.isArray(manifest))
      throw Error("Check existing manifest");
    // A private starter is hidden from publication but still gets its agent guide.
    if (manifest.hidden && !repo.private) return {};
    // Never extend an editor's list of public pages by guessing their intent.
    if (manifest.pages?.some((p) => p?.file === overview)) {
      add(overview, starter(repo));
    }
  } else {
    const pages = [];
    // Preserve the site's existing README fallback as a navigable page.
    const readme = ["README.md", "docs/README.md"].find(
      (name) =>
        paths.get(name.toLowerCase())?.path === name &&
        paths.get(name.toLowerCase()).mode === "100644",
    );
    if (!repo.private && readme) pages.push({ title: "Readme", file: readme });
    const intro = { title: "Overview", file: overview };
    if (readme && !repo.description && !paths.has(overview)) pages.push(intro);
    else pages.unshift(intro);
    add(
      MANIFEST,
      stringify({
        title: repo.name,
        ...(repo.private ? { hidden: true } : {}),
        pages,
      }),
    );
    add(overview, starter(repo));
  }
  add("docs/site/README.md", guide);
  add(instructions, handoff);
  for (const name of ["AGENTS.md", "CLAUDE.md"]) {
    if (!paths.has(name.toLowerCase())) add(name, pointer);
  }
  return files;
}

function starter(repo) {
  const escape = (text) =>
    text.replace(/([\x21-\x2f\x3a-\x40\x5b-\x60\x7b-\x7e])/g, "\\$1");
  const description = repo.private
    ? ""
    : repo.description?.trim().replace(/\s+/g, " ");
  const summary = description ? escape(description) + "\n\n" : "";
  const language =
    !repo.private && repo.language
      ? "Primary language: " + escape(repo.language) + ".\n\n"
      : "";
  return (
    "# " +
    repo.name +
    "\n\n" +
    summary +
    language +
    "[Browse the source and latest changes on GitHub](https://github.com/" +
    repo.full_name +
    ").\n"
  );
}
