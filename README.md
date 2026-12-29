# Icarus

A React AI chat template with an Express content server. The model picker, suggestions, threads, file preview and local profile are interactive demos. Replies are scripted, and pricing is illustrative. There's no billing, identity provider or inference service. Conversations are shared by anyone using this browser profile.

## Run locally

Use Node 22.12+ and a GitHub CLI session that can read this private repository.

```powershell
npm ci
Copy-Item .env.example .env
npm run dev
```

Open http://127.0.0.1:4173. The server reads the signed-in CLI credential when `USE_GH_CLI=1`. To preview offline, omit the .env file and GitHub token. The server still attempts anonymous access before loading the bundled example.

## Host the site

Run `npm ci`, `npm run build`, then `npm start` from the project root. Use a Node host with outbound access to api.github.com. Set HOST=0.0.0.0 on container hosts and PORT to the assigned port. The runtime needs dist, content, server.js, github.js, package.json and installed dependencies. Keep the content server behind the same origin as the UI.

Set **GITHUB_TOKEN** as a server secret with read-only Contents access to the website and selected documentation repositories. Leave USE_GH_CLI unset on the host. Anonymous access works for public sites within GitHub rate limits. Use a dedicated fine-grained token limited to publishing sources. Keep credentials out of client variables, Markdown and source control.

## Publish without rebuilding

[content/site.md](content/site.md) contains the site's YAML configuration. Edit it on main to change the brand, menu, actions, footer, prompt options, products and repository examples. Commit published Markdown alongside it or link to another repository. Every connected page is available in the visitor-facing JSON, even if you omit its menu link. Only connect material meant for site visitors.

- Add a page with a unique lowercase slug, title and repository-relative Markdown file. Reserve chat, products and signin for the app.
- Add art (orbit, stack or bloom), type and description to include the page in the product menu and catalog. The first three appear on the home page.
- Use relative Markdown links to other listed files on the same ref. The site maps them to page paths.
- Add a menu link with label and href, or a dropdown with label and items. The products group follows the catalog automatically.

Example additions under the corresponding lists in the YAML block:

```yaml
pages:
  - slug: handbook
    title: Handbook
    repo: IcarusDM/AnotherRepo
    ref: main
    file: docs/handbook.md
    fallback: quickstart.md
menu:
  - label: Resources
    items:
      - {label: Handbook, href: /handbook}
      - {label: Guides, href: /docs}
```

For external docs, add the repository to **DOC_REPOS** (comma-separated owner/repo names) on the server and grant the token access. Restart for environment changes. The optional fallback names a local file under content. Use the same pattern for product, app and service pages.

## Refresh and fallback

SITE_REPO defaults to IcarusDM/WebSite and SITE_REF to main. On a visit after CONTENT_TTL_SECONDS (default 60), the server resolves each branch once and reads its files at that commit. Concurrent visitors share one refresh. If GitHub fails or a referenced document is missing, the server keeps its last successful snapshot or uses the local demo on a cold start. It retries after 15 seconds. The footer shows the source. GET /api/site includes source and sha for verification.

GET /api/projects checks the configured organization's public repositories every five minutes and excludes private repositories, forks and archives. Empty results or API failures use the example entries. Change org, the navigation URLs and the footer links together when rebranding.

Run `npm test` for connector and fallback checks.

## ChatGPT Site publishing

Push to main to publish. The [Icarus workflow](.github/workflows/icarus.yml) tests the checkout, bundles the React app, fonts, illustrations, public projects and every linked Markdown page, then writes workspace.js to the generated site-build branch. Changes to the app and Markdown travel together. Keep site-build reserved for the workflow. The live loader fetches the latest successful build on page load. GitHub caching can take several minutes to clear. Reload an open tab to see changes. The synced footer exposes the source SHA in its title.

Run npm run release to produce dist/live/workspace.js locally. A missing local page fails publication. A build failure leaves the previous branch intact. If GitHub is unreachable, the hosted loader has a bundled snapshot. No credentials are shipped to visitors.

Use the DOC_REPOS repository Actions variable to allowlist other public docs repositories. Changes in those repositories require running Publish Icarus manually or pushing to main here. Only include public documents. The build job has read access and the publish job writes just the compiled artifact. Treat main as production code, since its application JavaScript runs for visitors.
