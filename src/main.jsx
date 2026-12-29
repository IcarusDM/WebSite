import { artwork, release } from "./release";
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { ArrowUpRight, ArrowRight, Check, Star } from "lucide-react";
import { marked } from "marked";
import DOMPurify from "dompurify";
import { loadSite, RAW } from "./feed";
import "@fontsource-variable/inter/index.css";
import "./style.css";

const when = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "";
const href = (project, page) =>
  "#/p/" + project.slug + (page ? "/" + page.slug : "");

// Relative links point at other listed pages, or at the file on GitHub.
function render(markdown, project) {
  const template = document.createElement("template");
  template.innerHTML = DOMPurify.sanitize(marked.parse(markdown), {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ["style", "form", "input", "button", "iframe"],
    FORBID_ATTR: ["style", "srcset", "id"],
  });
  const headings = template.content.querySelectorAll("h1,h2,h3,h4");
  for (const h of headings)
    h.id = h.textContent
      .toLowerCase()
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-");
  if (project)
    for (const node of template.content.querySelectorAll("a[href],img[src]")) {
      const attr = node.tagName === "IMG" ? "src" : "href";
      const dest = node.getAttribute(attr);
      if (dest.startsWith("#") || /^[a-z][a-z0-9+.-]*:|^\/\//i.test(dest))
        continue;
      const url = new URL(dest, "https://x/" + project.file);
      const path = url.pathname.slice(1);
      const target = project.pages.find((p) => p.file === path);
      node.setAttribute(
        attr,
        attr === "src"
          ? RAW + project.repo + "/" + project.ref + "/" + path
          : target
            ? href(project, target)
            : project.url + "/blob/" + project.ref + "/" + path + url.hash,
      );
    }
  return template.innerHTML;
}

function Markdown({ text, project, title }) {
  // The page heading already carries the title, so drop a leading "# ...".
  const body = title ? text.replace(/^\s*# .*\r?\n/, "") : text;
  return (
    <div
      className="prose"
      onClick={(e) => {
        const link = e.target.closest('a[href^="#"]');
        const anchor = link?.getAttribute("href");
        if (!anchor || anchor.startsWith("#/")) return;
        e.preventDefault();
        document.getElementById(anchor.slice(1))?.scrollIntoView();
      }}
      dangerouslySetInnerHTML={{ __html: render(body, project) }}
    />
  );
}

function Card({ project }) {
  return (
    <article className="bento">
      <div className="tile lead">
        {project.status && <span className="pill">{project.status}</span>}
        <h3>
          <a href={href(project)}>{project.title}</a>
        </h3>
        <p>{project.tagline}</p>
        <div className="card-links">
          <a className="button" href={href(project)}>
            Read the docs <ArrowRight size={15} />
          </a>
          <a href={project.url}>
            Source <ArrowUpRight size={14} />
          </a>
        </div>
        <div className="meta">
          {project.language && <span>{project.language}</span>}
          {project.stars > 0 && (
            <span>
              <Star size={13} /> {project.stars}
            </span>
          )}
          <span>Updated {when(project.pushed)}</span>
        </div>
      </div>
      {project.highlights.length > 0 && (
        <ul className="features">
          {project.highlights.map((h) => (
            <li className="tile" key={h}>
              <span className="tick">
                <Check size={15} />
              </span>
              {h}
            </li>
          ))}
        </ul>
      )}
      {project.pages.length > 0 && (
        <nav className="tile jump" aria-label={project.title + " documents"}>
          <strong>Jump to a document</strong>
          {project.pages.map((p) => (
            <a key={p.slug} href={href(project, p)}>
              {p.title}
              <ArrowUpRight size={13} />
            </a>
          ))}
        </nav>
      )}
    </article>
  );
}

function Projects({ site, heading }) {
  return (
    <section className="wrap" id="projects">
      <h2 className="section">{heading}</h2>
      {site.projects.length ? (
        <div className="stack">
          {site.projects.map((p) => (
            <Card key={p.slug} project={p} />
          ))}
        </div>
      ) : (
        <p className="empty">
          The project list could not be loaded just now.{" "}
          <a href={"https://github.com/" + site.config.org}>See it on GitHub</a>.
        </p>
      )}
    </section>
  );
}

function Home({ site }) {
  return (
    <main>
      <section className="wrap hero">
        <img src={artwork("icarus")} alt="" />
        <h1>{site.config.headline}</h1>
        <p>{site.config.intro}</p>
        <div className="hero-links">
          <a className="button" href="#/projects">
            Explore projects <ArrowRight size={16} />
          </a>
          <a href={"https://github.com/" + site.config.org}>
            @{site.config.org} <ArrowUpRight size={15} />
          </a>
        </div>
      </section>
      <Projects site={site} heading="Projects" />
    </main>
  );
}

function Docs({ project, slug }) {
  const page = project.pages.find((p) => p.slug === slug) || project.pages[0];
  return (
    <main className="wrap docs">
      <aside>
        <strong>{project.title}</strong>
        <nav aria-label={project.title + " pages"}>
          {project.pages.map((p) => (
            <a
              key={p.slug}
              href={href(project, p)}
              aria-current={p === page ? "page" : undefined}
            >
              {p.title}
            </a>
          ))}
        </nav>
        <a className="source" href={project.url}>
          Source <ArrowUpRight size={14} />
        </a>
      </aside>
      <article>
        {page ? (
          <>
            <h1>{page.title}</h1>
            <Markdown
              text={page.body}
              title
              project={{ ...project, file: page.file }}
            />
            <p className="from">
              From{" "}
              <a href={project.url + "/blob/" + project.ref + "/" + page.file}>
                {project.name}/{page.file}
              </a>
            </p>
          </>
        ) : (
          <>
            <h1>{project.title}</h1>
            <p>{project.tagline || "No documents published yet."}</p>
          </>
        )}
      </article>
    </main>
  );
}

function route() {
  return location.hash.startsWith("#/") ? location.hash.slice(2).split("/") : [""];
}

function App({ initial }) {
  const [site, setSite] = useState(initial);
  const [live, setLive] = useState("checking");
  const [path, setPath] = useState(route);

  useEffect(() => {
    const change = () => {
      // An in-page heading link is not a route change.
      if (location.hash && !location.hash.startsWith("#/")) return;
      setPath(route());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", change);
    window.icarusReady?.();
    loadSite((url) => fetch(url), initial.repository, initial.ref)
      .then((fresh) => {
        setSite({ ...fresh, sha: initial.sha });
        setLive("live");
      })
      .catch(() => setLive("saved"));
    return () => window.removeEventListener("hashchange", change);
  }, []);

  const [view, name, page] = path;
  const project = view === "p" && site.projects.find((p) => p.slug === name);
  useEffect(() => {
    document.title = project
      ? project.title + " · " + site.config.brand
      : site.config.brand;
  }, [project, site]);

  return (
    <>
      <header>
        <div className="wrap bar">
          <a className="brand" href="#/">
            <img src={artwork("icarus")} alt="" />
            {site.config.brand}
          </a>
          <nav>
            <a href="#/projects">Projects</a>
            <a href="#/about">About</a>
            <a href={"https://github.com/" + site.config.org}>
              GitHub <ArrowUpRight size={13} />
            </a>
          </nav>
        </div>
      </header>
      {!view ? (
        <Home site={site} />
      ) : view === "projects" ? (
        <main className="top">
          <Projects site={site} heading="All projects" />
        </main>
      ) : view === "about" ? (
        <main className="wrap single">
          <h1>About</h1>
          <Markdown text={site.about} />
        </main>
      ) : project ? (
        <Docs project={project} slug={page} />
      ) : (
        <main className="wrap single">
          <h1>{live === "checking" ? "Loading…" : "Page not found"}</h1>
          <a href="#/">Back home</a>
        </main>
      )}
      <footer>
        <div className="wrap">
          <span>{site.config.brand}</span>
          <small className={"status " + live} title={site.sha}>
            {live === "live"
              ? "Up to date with GitHub"
              : live === "saved"
                ? "Showing a saved copy"
                : "Checking GitHub…"}
          </small>
        </div>
      </footer>
    </>
  );
}

const root = createRoot(document.getElementById("root"));
const content = release
  ? Promise.resolve(release.site)
  : fetch("/api/site").then((r) => r.json());
content
  .then((site) => root.render(<App initial={site} />))
  .catch(() =>
    root.render(
      <main className="wrap single">
        Unable to load the site. <a href="/">Retry</a>
      </main>,
    ),
  );
