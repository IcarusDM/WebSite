# Icarus

The website for IcarusDM. It lists the account's public repositories, apart from
this one, and shows their documentation, read from GitHub on each visit.

## Run locally

Node 22.12 or later.

```bash
npm ci
```

```bash
npm run dev
```

Open http://127.0.0.1:4173. No token is needed. Set `GITHUB_TOKEN` to raise
GitHub's rate limit.

## Change the site

- Headline, intro, account and excluded repositories: [content/site.md](content/site.md)
- About page: [content/about.md](content/about.md)
- A project's pages: `docs/site/icarus.yml` in that repository, described in
  [docs/site/README.md](docs/site/README.md)

## Publish

Push to main. The [Icarus workflow](.github/workflows/icarus.yml) tests, builds
and writes `workspace.js` to the generated `site-build` branch, and repeats every
six hours. The live loader fetches that file on page load. Keep `site-build` for
the workflow. Treat main as production code: its JavaScript runs for visitors.

To host with Node instead, run `npm ci`, `npm run build`, then `npm start`. Set
`HOST=0.0.0.0` on container hosts and `PORT` to the assigned port.

## Check

```bash
npm test
```

## Set up docs in public projects

The [project docs workflow](.github/workflows/site-docs.yml) checks public and private projects every five minutes and accepts event dispatches.
Run `npm run docs:sync` for a read-only report. See [setup and permissions](docs/site/README.md#enable-automatic-writes)
and the [agent handoff](scripts/site-docs/AGENTS.md). Editors control which
pages are public in each project's `docs/site/icarus.yml`.
