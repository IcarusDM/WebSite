import express from "express";
import { cached, siteContent, projects } from "./github.js";
import { fileURLToPath } from "node:url";

const app = express();
app.disable("x-powered-by");
const demo = await siteContent(false);
const site = cached(
  () => siteContent(),
  demo,
  Number(process.env.CONTENT_TTL_SECONDS || 60) * 1000,
);
const repos = cached(
  async () => {
    const { org } = await site();
    const entries = await projects(org);
    return { org, entries };
  },
  null,
  300000,
);

app.get("/api/site", async (req, res) => {
  const data = await site();
  res
    .set("Cache-Control", "no-store")
    .json({ ...data, source: data.sha ? "github" : "demo" });
});
app.get("/api/projects", async (req, res) => {
  const current = await site();
  const data = await repos();
  res.json(
    data?.org === current.org && data.entries.length
      ? data.entries
      : current.examples,
  );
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
