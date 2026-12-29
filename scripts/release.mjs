import { build } from "vite";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { siteContent, projects } from "../github.js";

// Read the exact checkout that passed CI. Only other repositories need the API.
const site = await siteContent(false, true);
site.source = "github";
site.sha = execFileSync("git", ["rev-parse", "HEAD"], {
  encoding: "utf8",
}).trim();
const entries = await projects(site.org).catch(() => []);
const art = {};
for (const file of await readdir("public")) {
  if (file.endsWith(".webp")) {
    art[file.slice(0, -5)] =
      "data:image/webp;base64," +
      (await readFile("public/" + file)).toString("base64");
  }
}
for (const p of site.pages)
  if (p.art && !art[p.art]) throw Error("Unknown art: " + p.art);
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
const snapshot = {
  site,
  art,
  projects: entries.length ? entries : site.examples,
};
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
  site.pages.length,
  "pages",
  output.length,
  "bytes",
);
