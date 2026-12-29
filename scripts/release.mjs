import { build } from "vite";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { loadSite, RAW } from "../src/feed.js";
import { githubGet } from "./github.js";

const repository = process.env.SITE_REPO || "IcarusDM/WebSite";
const ref = process.env.SITE_REF || "main";
// "owner/name=branch,..." previews another repository's unmerged documents.
const refs = Object.fromEntries(
  (process.env.FEED_REFS || "")
    .split(",")
    .filter(Boolean)
    .map((pair) => pair.split("=")),
);
// This repository comes from the checkout that passed CI, not from the API.
const own = RAW + repository + "/";
const remote = githubGet();
const get = async (url) => {
  if (!url.startsWith(own)) return remote(url);
  const path = url.slice(own.length).split("/").slice(1).join("/");
  return readFile(path, "utf8").then(
    (text) => new Response(text),
    () => new Response("", { status: 404 }),
  );
};
const site = await loadSite(get, repository, ref, refs);
if (!site.projects.length) throw Error("No public projects found");
site.sha = execFileSync("git", ["rev-parse", "HEAD"], {
  encoding: "utf8",
}).trim();
const art = {
  icarus:
    "data:image/webp;base64," +
    (await readFile("public/icarus.webp")).toString("base64"),
};
const result = await build({
  build: { write: false, assetsInlineLimit: Infinity, cssCodeSplit: false },
});
const files = result.output;
const scripts = files.filter((f) => f.type === "chunk");
if (
  scripts.length !== 1 ||
  scripts[0].imports.length ||
  scripts[0].dynamicImports.length
)
  throw Error("Expected a single application module");
const css = files.find((f) => f.fileName.endsWith(".css")).source;
const snapshot = { site, art };
const output = [
  "// Icarus release v1",
  "globalThis.icarusRelease=" + JSON.stringify(snapshot) + ";",
  "globalThis.icarusProgress?.(60);",
  "const icarusStyles=document.createElement('style');",
  "icarusStyles.textContent=" + JSON.stringify(css) + ";",
  "document.head.appendChild(icarusStyles);",
  "globalThis.icarusProgress?.(85);",
  scripts[0].code,
].join("\n");
await mkdir("dist/live", { recursive: true });
await writeFile("dist/live/workspace.js", output);
console.log(
  "Icarus release",
  site.sha,
  site.projects.length,
  "projects",
  output.length,
  "bytes",
);
