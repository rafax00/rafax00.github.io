# RafaX blog

Static Jekyll site for GitHub Pages. You write articles in Markdown and GitHub builds and publishes the site for you.

- Light theme (white background, blue accents) and dark theme (black background, grey-green accents), with a toggle. On the first visit it follows the system theme.
- ASCII flames at the top of the home page that react to the mouse: the cursor lights fire, moving sideways creates wind and clicking releases sparks. The colours follow the theme.
- Code blocks with syntax highlighting, the language name and a copy button.
- Severity badge for writeups, reading time, tags, RSS, sitemap and SEO tags.

## Publishing on GitHub Pages

1. The repository is `rafax00/rafax00.github.io`.
2. In the repository, go to **Settings → Pages** and under **Source** choose **Deploy from a branch**, branch `main`, folder `/ (root)`.
3. Every push to `main` rebuilds the site within a minute or two.

## Custom domain (rafaxlabs.com)

1. The `CNAME` file at the root of the repository contains `rafaxlabs.com`.
2. DNS records at the registrar (Namecheap):
   - Four `A` records for `@` pointing to `185.199.108.153`, `185.199.109.153`, `185.199.110.153` and `185.199.111.153`
   - One `CNAME` record for `www` pointing to `rafax00.github.io`
3. In **Settings → Pages**, enter `rafaxlabs.com` under **Custom domain** and tick **Enforce HTTPS** once it becomes available.
4. In `_config.yml`, keep `url: "https://rafaxlabs.com"` and `baseurl: ""`.

Check the current IPs in the GitHub Pages documentation before changing DNS.

## Writing an article

Create a file in `_posts/` named `YYYY-MM-DD-title.md`:

```markdown
---
title: IDOR in the invoices API
description: One sentence that shows up in the article list and in link previews.
tags: [idor, api, writeup]
severity: High        # optional: Critical, High, Medium or Low
image: /assets/img/my-post/cover.png   # optional cover image
---

Article text in Markdown...
```

Commit it and the article shows up on the site at `/articles/title/`. Put the article's images in `assets/img/<post-name>/`.

## Where to change things

| What | File |
| --- | --- |
| Name, tagline, social profiles | `_config.yml` |
| "About" page | `about.md` |
| Theme and flame colours | `assets/css/rafax.css` (top of the file) |
| Flame behaviour | `assets/js/flame.js` |
| Article images | `assets/img/` |

The flame colours are the variables `--flame-1` (coolest) to `--flame-6` (hottest), one set per theme.

The stylesheet is called `rafax.css` on purpose: GitHub Pages' default theme generates its own `assets/css/style.css`, which would overwrite a file with that name.

## Running it locally (optional)

Requires Ruby 3.3, the version GitHub Pages uses (newer Ruby versions don't work with GitHub's Jekyll):

```bash
brew install ruby@3.3
PATH=/opt/homebrew/opt/ruby@3.3/bin:$PATH bundle install
PATH=/opt/homebrew/opt/ruby@3.3/bin:$PATH bundle exec jekyll serve --livereload
```

Then open `http://localhost:4000`.
