import { artwork, release } from "./release";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUpRight,
  ArrowRight,
  ChevronDown,
  Menu,
  X,
  Star,
  ArrowLeft,
  Check,
} from "lucide-react";
import { marked } from "marked";
import DOMPurify from "dompurify";
import { Composer, Chat, append } from "./chat";
import "@fontsource-variable/inter/index.css";
import "./style.css";

function Github() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 0a12 12 0 0 0-3.79 23.39c.6.11.82-.26.82-.58v-2.23c-3.34.73-4.04-1.42-4.04-1.42-.55-1.39-1.34-1.76-1.34-1.76-1.09-.74.08-.73.08-.73 1.21.09 1.84 1.24 1.84 1.24 1.07 1.83 2.81 1.3 3.5.99.1-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.12-.3-.54-1.53.12-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.29-1.55 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18a4.65 4.65 0 0 1 1.24 3.22c0 4.61-2.81 5.62-5.49 5.92.43.38.81 1.11.81 2.24v3.29c0 .32.22.7.83.58A12 12 0 0 0 12 0Z" />
    </svg>
  );
}
function Brand({ site }) {
  return (
    <a href="/" className="brand">
      <img src={artwork("icarus")} alt="" />
      {site.brand}
    </a>
  );
}

function Header({ site, profile }) {
  const [mobile, setMobile] = useState(false);
  const [open, setOpen] = useState(null);
  const header = useRef(null);
  useEffect(() => {
    function close(e) {
      if (
        e.key === "Escape" ||
        !e.composedPath().includes(header.current) ||
        e.target.closest("a")
      ) {
        setMobile(false);
        setOpen(null);
      }
    }
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", close);
    };
  }, []);
  return (
    <header ref={header}>
      <div className="wrap bar">
        <Brand site={site} />
        <nav className={mobile ? "visible" : ""}>
          {site.menu.map(({ label, group, href, items }) =>
            group || items ? (
              <div className="dropdown" key={label}>
                <button
                  aria-expanded={open === label}
                  onClick={() => setOpen(open === label ? null : label)}
                >
                  {label}
                  <ChevronDown size={14} />
                </button>
                {open === label && (
                  <div className="popover">
                    {items ? (
                      items.map((link) => (
                        <a key={link.label} href={link.href}>
                          {link.label}
                        </a>
                      ))
                    ) : (
                      <>
                        {site.products.map((p) => (
                          <a key={p.slug} href={"/" + p.slug}>
                            <img src={artwork(p.art)} width="30" alt="" />
                            {p.title}
                          </a>
                        ))}
                        <a href="/products">
                          {site.allProducts}
                          <ArrowRight size={16} />
                        </a>
                      </>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <a key={label} href={href}>
                {href.includes("github.com") && <Github />}
                {label}
                {href.startsWith("https:") && <ArrowUpRight size={14} />}
              </a>
            ),
          )}
          {site.actions.slice(0, 1).map((l) => (
            <a key={l.href} href={l.href} className="mobile-sign">
              {l.href === "/signin" && profile ? profile : l.label}
            </a>
          ))}
        </nav>
        <div className="actions">
          {site.actions.map(({ label, href }, i) => (
            <a className={i ? "primary" : "sign"} href={href} key={href}>
              {href === "/signin" && profile ? profile : label}
              {i > 0 && <ArrowUpRight size={16} />}
            </a>
          ))}
        </div>
        <button
          aria-label="Toggle navigation"
          className="hamburger"
          onClick={() => setMobile(!mobile)}
        >
          {mobile ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  );
}

function Waves() {
  const canvas = useRef(null);
  useEffect(() => {
    const el = canvas.current;
    function draw() {
      const w = el.clientWidth,
        h = el.clientHeight,
        d = Math.min(devicePixelRatio, 2);
      el.width = w * d;
      el.height = h * d;
      const ctx = el.getContext("2d");
      ctx.scale((d * w) / 1440, (d * h) / 620);
      for (let side of [0, 1]) {
        ctx.save();
        if (side) {
          ctx.translate(1440, 0);
          ctx.scale(-1, 1);
        }
        const color = ctx.createLinearGradient(0, 0, 650, 0);
        color.addColorStop(0, side ? "#8565ffac" : "#9775ffad");
        color.addColorStop(0.47, side ? "#9585ff7a" : "#b390ff88");
        color.addColorStop(1, "#aca2ff00");
        ctx.strokeStyle = color;
        ctx.lineWidth = 0.95;
        for (let i = 0; i <= 60; i++) {
          const t = i / 60;
          ctx.beginPath();
          ctx.moveTo(-10, (side ? 353 : 238) + t * (side ? 179 : 205));
          if (side)
            ctx.bezierCurveTo(
              158,
              42 + 295 * t,
              310,
              540 - 208 * t,
              680,
              456 + 65 * t,
            );
          else
            ctx.bezierCurveTo(
              157,
              583 - 285 * t,
              324,
              249 + 337 * t,
              653,
              502 - 67 * t,
            );
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    draw();
    window.addEventListener("resize", draw);
    return () => window.removeEventListener("resize", draw);
  }, []);
  return <canvas ref={canvas} className="waves" aria-hidden="true" />;
}

function Catalog({ site, home = false }) {
  return (
    <section className="wrap catalog">
      <div className="section-title">
        <h2>{site.productsTitle}</h2>
        {home && (
          <a href="/products">
            {site.allProducts}
            <ArrowRight size={16} />
          </a>
        )}
      </div>
      <div className="grid">
        {site.products.slice(0, home ? 3 : undefined).map((p) => (
          <a href={"/" + p.slug} key={p.slug} className={"card " + p.art}>
            <img alt="" src={artwork(p.art)} />
            <div>
              <h3>
                {p.title}
                <ArrowUpRight size={18} />
              </h3>
              <p>{p.description}</p>
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}
function Projects({ site }) {
  const [entries, setEntries] = useState([]);
  useEffect(() => {
    if (release) {
      setEntries(release.projects);
      return;
    }
    fetch("/api/projects")
      .then((r) => r.json())
      .then(setEntries)
      .catch(() => setEntries(site.examples));
  }, []);
  const url = "https://github.com/" + site.org;
  return (
    <section className="wrap projects">
      <Github />
      <h2>{site.projectsTitle}</h2>
      <p>{site.projectsText}</p>
      <div className="grid">
        {entries.slice(0, 3).map((r) => (
          <a key={r.name} href={r.url || url}>
            <h3>
              <Github />
              {r.name}
              <ArrowUpRight size={16} />
            </h3>
            <p>{r.description}</p>
            {!r.url && <small>Demo repository</small>}
            <small>
              {r.language}
              <Star size={14} />
              {r.stars}
            </small>
          </a>
        ))}
      </div>
      <a className="primary" href={url}>
        @{site.org}
        <ArrowUpRight size={16} />
      </a>
    </section>
  );
}
function Article({ site, page }) {
  const clean = DOMPurify.sanitize(marked.parse(page.body), {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ["style", "form", "input", "button", "iframe"],
    FORBID_ATTR: ["style", "srcset"],
  });
  const template = document.createElement("template");
  template.innerHTML = clean;
  for (const link of template.content.querySelectorAll("a[href],img[src]")) {
    const attr = link.tagName === "IMG" ? "src" : "href";
    const dest = link.getAttribute(attr);
    if (
      dest.startsWith("#") ||
      dest.startsWith("/") ||
      /^https?:|^mailto:/i.test(dest)
    )
      continue;
    const url = new URL(dest, "https://github.com/" + page.file);
    const target = site.pages.find(
      (p) =>
        p.repo === page.repo &&
        p.ref === page.ref &&
        "/" + p.file === url.pathname,
    );
    if (target) link.setAttribute(attr, "/" + target.slug + url.hash);
    else {
      const repo = page.repo || site.repository;
      link.setAttribute(
        attr,
        "https://github.com/" +
          repo +
          "/" +
          (attr === "src" ? "raw" : "blob") +
          "/" +
          (page.ref || "main") +
          url.pathname +
          url.hash,
      );
    }
  }
  return (
    <main className="page">
      <article>
        <a className="back" href={page.art ? "/products" : "/"}>
          <ArrowLeft size={15} />
          {page.art ? site.productsTitle : site.brand}
        </a>
        {page.art && (
          <img className="illustration" src={artwork(page.art)} alt="" />
        )}
        <h1>{page.title}</h1>
        <div dangerouslySetInnerHTML={{ __html: template.innerHTML }} />
      </article>
    </main>
  );
}
function SignIn({ profile, save }) {
  return (
    <main className="profile">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const name = e.target.elements.profile.value.trim();
          if (name) save(name);
        }}
      >
        <img src={artwork("icarus")} width="64" alt="" />
        <h1>{profile ? "Your profile" : "Sign in"}</h1>
        <p>
          Demo profile saved on this device. Chats are shared within this
          browser.
        </p>
        <label>
          Display name
          <input
            name="profile"
            maxLength="25"
            defaultValue={profile}
            required
          />
        </label>
        <button className="primary">
          {profile ? "Save profile" : "Continue to chat"}
          <ArrowRight size={16} />
        </button>
        {profile && (
          <button type="button" onClick={() => save("")}>
            Sign out
          </button>
        )}
      </form>
    </main>
  );
}
function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function App({ site }) {
  const [path, setPath] = useState(location.pathname);
  const [threads, setThreads] = useState(() => read("threads", []));
  const [profile, setProfile] = useState(() => read("profile", ""));
  const [warning, warn] = useState(false);
  function save(key, data) {
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch {
      warn(true);
    }
  }
  function go(url) {
    history.pushState(null, "", url);
    setPath(location.pathname);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    function click(e) {
      const a = e.target.closest("a");
      if (
        !a ||
        e.defaultPrevented ||
        e.button ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        a.origin !== location.origin ||
        a.hash ||
        a.target
      )
        return;
      e.preventDefault();
      go(a.href);
    }
    const back = () => setPath(location.pathname);
    window.addEventListener("popstate", back);
    document.addEventListener("click", click);
    return () => {
      window.removeEventListener("popstate", back);
      document.removeEventListener("click", click);
    };
  }, []);
  const [slug, id] = path.split("/").slice(1);
  const page = site.pages.find((p) => p.slug === slug);
  useEffect(() => {
    window.icarusReady?.();
    document.title = [page?.title || slug, site.brand]
      .filter(Boolean)
      .join(" · ");
  }, [path]);
  function update(list, m, id) {
    const next = m ? append(list, m, id) : list;
    save("threads", next);
    setThreads(next);
    if (m) go("/chat/" + next[0].id);
  }
  return (
    <>
      <Header site={site} profile={profile} />
      {warning && (
        <div role="alert">
          Browser storage unavailable. Changes are temporary.
        </div>
      )}
      {!slug ? (
        <main>
          <section className="hero">
            <Waves />
            <img className="emblem" src={artwork("icarus")} alt="" />
            <h1>{site.heading}</h1>
            <p>{site.subtitle}</p>
            <Composer site={site} landing send={(m) => update(threads, m)} />
          </section>
          <Catalog site={site} home />
          <Projects site={site} />
        </main>
      ) : slug === "chat" ? (
        <Chat {...{ site, threads, id, update, go }} />
      ) : slug === "signin" ? (
        <SignIn
          profile={profile}
          save={(name) => {
            save("profile", name);
            setProfile(name);
            go(name ? "/chat" : "/");
          }}
        />
      ) : slug === "products" ? (
        <main>
          <Catalog site={site} />
          <Projects site={site} />
        </main>
      ) : page ? (
        <Article site={site} page={page} />
      ) : (
        <main className="page">
          <h1>Page not found</h1>
          <a href="/">Back home</a>
        </main>
      )}
      {slug !== "chat" && (
        <footer className="wrap">
          <Brand site={site} />
          {site.footer.map((l) => (
            <a key={l.label} href={l.href}>
              {l.label}
            </a>
          ))}
          <small title={site.sha}>
            {globalThis.icarusBackup
              ? "Saved copy"
              : site.source === "github"
                ? "GitHub synced"
                : "Demo content"}
          </small>
        </footer>
      )}
    </>
  );
}
const root = createRoot(document.getElementById("root"));
const content = release
  ? Promise.resolve(release.site)
  : fetch("/api/site").then((r) => r.json());
content
  .then((site) => {
    site.products = site.pages.filter((p) => p.art);
    root.render(<App site={site} />);
  })
  .catch(() =>
    root.render(
      <main className="page">
        Unable to load the workspace. <a href="/">Retry</a>
      </main>,
    ),
  );
