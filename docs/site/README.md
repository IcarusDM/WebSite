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
