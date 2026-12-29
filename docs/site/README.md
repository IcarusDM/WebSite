# How the site pulls repositories

The site lists every public repository of the account named in
[content/site.md](../../content/site.md), skipping forks and archives. The website's own repository is never listed.

## Direct what a repository shows

Add `docs/site/icarus.yml` to that repository, on its default branch:

```yaml
title: My project            # default: the repository name
tagline: One plain sentence. # default: the repository description
status: In development       # optional label
order: 10                    # lower comes first, default 100
hidden: false                # true keeps the repository off the site
highlights:                  # up to six short lines
  - Something it does
pages:                       # up to twenty Markdown files from this repository
  - { title: Overview, file: docs/site/overview.md }
  - { title: Guide, file: docs/guide.md }
```

With no manifest, the site shows `README.md`, or `docs/README.md`. Page files
that do not exist are skipped. Everything listed is shown to every visitor.

## When changes appear

The browser reads GitHub on each visit, so a commit shows up within a few
minutes (GitHub caches files for about five). The published build also carries a
copy, refreshed on every push to main and every six hours, which is shown first
and stays up if GitHub cannot be reached. An anonymous visitor gets 60 GitHub
API requests an hour; the site uses one per visit.

## Automatic onboarding

[Set up project docs](../../.github/workflows/site-docs.yml) scans hourly and
can be run manually from Actions. The scanner and site use the same public
repository list and exclusions. Empty repositories become eligible after
their first commit. The scanner creates one commit per project containing
only missing files. Run `npm run docs:sync` to preview the plan locally.

- `docs/site/icarus.yml` lists the overview and preserves the existing README
  fallback as a page. The [starter](../../scripts/site-docs/plan.js) uses
  public project metadata. It leaves feature claims for someone who can check
  the implementation.
- `docs/site/overview.md` gives the project a starting page. The public
  page list stays under the project's control once a manifest exists.
- `docs/site/README.md` explains publishing.
- [docs/site/AGENTS.md](../../scripts/site-docs/AGENTS.md) tells the next
  coding agent to check new features against the code, fill in relevant
  details, update the public pages and report what it verified.
- Missing root `AGENTS.md` and `CLAUDE.md` files link to that checklist.
  When either already exists, add a link to `docs/site/AGENTS.md` by hand
  if it lacks one. The scanner preserves existing files and instructions.

Only manifest-listed pages or the site's normal README fallback reach the
website. An agent has to do the writing and follow project review rules.
The scan never launches an AI session. Use a named branch and manual review
when required. A rejected branch update is reported in Actions and retried
from the new head on the next scan. No history is forced.

### Controls

- `docsBranches` in [site settings](../../content/site.md) maps exact repository
  names to setup branches. For example, `3Dmaker: Alpha` sends the starter
  files to Alpha. A missing branch fails the scan for that project. Visitors
  see the default branch's README until the approved docs reach that branch.

- `exclude` in [site settings](../../content/site.md) keeps a repository off
  the site and out of the scan. A project can also set `hidden: true` in
  its manifest for the same effect.
- A root `.no-icarus-docs` file disables setup only. Add it before removing
  generated files that should stay removed.
- Add a name to `reviewDocs` to list missing files in the run summary
  without committing. BeaconDesk requires owner review.
- Public repositories with malformed manifests, path collisions or truncated
  trees are reported for manual review. Private repositories, forks, archives
  and the website itself are skipped.

### Enable automatic writes

The default Actions token only covers WebSite. Without a writer, the workflow
runs in preview mode. For unattended setup, create a dedicated fine-grained
token owned by a GitHub account with permission to write these projects.

1. Select **IcarusDM** as the resource owner and grant **Contents: Read
   and write** on the intended repositories. Selected repositories need to be
   added when created. To include future repositories automatically, use an
   automation account with access only to the projects it should maintain and
   choose **All repositories** for that owner. Follow organization approval
   and expiration settings.
2. Store the value in [WebSite Actions secrets](https://github.com/IcarusDM/WebSite/settings/secrets/actions/new)
   as `ICARUS_DOCS_TOKEN`. Keep it in the secret store.
3. Review a preview under [Set up project docs](https://github.com/IcarusDM/WebSite/actions/workflows/site-docs.yml).
   To run immediately, choose **Run workflow** on main and clear **Preview**.
   Scheduled runs apply automatically while the secret is present. Pushes
   to the scanner itself always run a preview.

For a local run with a dedicated writer in the environment, use
`npm run docs:sync -- --apply`. Avoid running write mode in untrusted
checkouts. Review any repository's own rules before allowing direct commits.
