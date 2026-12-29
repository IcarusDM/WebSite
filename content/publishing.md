Edit **content/site.md** in the website repository to change the navigation, home page and catalog.

## Add a page

Add a record under `pages` in the YAML block. Use a unique slug for the address and a repository-relative file path. Add a matching link under `menu` or `footer`.

```yaml
- slug: handbook
  title: Team handbook
  repo: IcarusDM/WebSite
  ref: main
  file: content/quickstart.md
```

## List a product

Include **art**, **type** and **description** in the page record. Choose orbit, stack or bloom for the illustration. The page will appear in the products menu and catalog.

## Publish

Commit the file to the configured branch. The server checks GitHub on the next visit after the cache expires. Connected private Markdown becomes visible to site visitors.

[All guides](/docs)
