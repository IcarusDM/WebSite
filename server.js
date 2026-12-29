import express from "express";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { loadSite, readConfig } from "./src/feed.js";
import { cached, githubGet } from "./scripts/github.js";

const repository = process.env.SITE_REPO || "IcarusDM/WebSite";
const ref = process.env.SITE_REF || "main";
const local = (name) =>
  readFile(new URL("./content/" + name, import.meta.url), "utf8");
const fallback = {
  config: readConfig(await local("site.md")),
  about: await local("about.md"),
  projects: [],
  repository,
  ref,
};
const site = cached(
  () => loadSite(githubGet(), repository, ref),
  fallback,
  Number(process.env.CONTENT_TTL_SECONDS || 300) * 1000,
);

const app = express();
app.disable("x-powered-by");
app.get("/api/site", async (req, res) => {
  res.set("Cache-Control", "no-store").json(await site());
});

if (process.env.npm_lifecycle_event === "dev") {
  const { createServer } = await import("vite");
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: "spa",
  });
  app.use(vite.middlewares);
} else {
  const dist = fileURLToPath(new URL("./dist/", import.meta.url));
  app.use(
    "/assets",
    express.static(dist + "assets", { immutable: true, maxAge: "1y" }),
  );
  app.use(express.static(dist));
  app.get("/{*path}", (req, res) => res.sendFile(dist + "index.html"));
}
app.listen(
  Number(process.env.PORT || 4173),
  process.env.HOST || "127.0.0.1",
  () => console.log("Icarus listening on port " + (process.env.PORT || 4173)),
);
