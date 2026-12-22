# One More Design — site

Static, dependency-free site for One More Design. The published HTML files are generated from shared partials so the header, mobile menu and footer have one source of truth.

## Local preview

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`.

## Editing pages

- Shared header/menu: `src/partials/header.html`
- Shared footer: `src/partials/footer.html`
- Page metadata, styles and scripts: `src/pages.json`
- Page body content: `src/pages/*.main.html`
- Head skeleton: `src/layout.html`

After changing any source file, rebuild the HTML:

```bash
python3 build.py
```

Do not edit the generated root `*.html` files directly; the next build overwrites them. The build also writes `sitemap.xml` and `robots.txt`.

## SEO

The site URL is `SITE_URL` in `build.py` (`https://onemoredesign.com.tr`). From `src/pages.json` the build generates, for every page:

- title and meta description (`title`, `description`; aim for about 50–65 and 120–155 characters)
- canonical URL, Open Graph / Twitter tags and favicon links
- schema.org JSON-LD: the studio (`Organization`), plus `BreadcrumbList`, and `CreativeWork` for `proje-*` pages (`name` is the short page name used in breadcrumbs)
- a `sitemap.xml` entry

Share images are 1200×630 JPEGs in `images/og/<slug>.jpg`; add one when adding a page. Pages with `"noindex": true` (the 404 page) are left out of the sitemap and get root-relative links, because the host serves `404.html` at any missing URL. Favicons: `favicon.svg` (built from the "O" of the logo), `favicon.ico`, `apple-touch-icon.png`; `images/brand/logo-512.png` is the logo in structured data.

After publishing, add the site to Google Search Console and Bing Webmaster Tools and submit `https://onemoredesign.com.tr/sitemap.xml`.

## Deploy

```bash
python3 build.py --dist
```

Upload only the contents of `dist/` (Windows: use `py -3` instead of `python3`). It contains the generated pages, minified CSS, scripts, fonts and published media. The source material (`images/originals/`, `videos/originals/`, `docs/`, `src/`) is left out. `dist/` is not committed.

`dist/` also contains server configuration:

- `_headers`: Netlify / Cloudflare Pages.
- `.htaccess`: Apache hosting.

Vercel does not read these files; `vercel.json` in the repository root holds its build command, output folder (`dist/`) and the same cache rules. The production branch is `master`.

Both enable long-term caching for the hash-versioned CSS/JS (`?v=...`), one-year caching for fonts and one-week caching for images and videos. `.htaccess` also turns on Brotli/gzip compression; Netlify and Cloudflare compress automatically. On other hosts (Nginx, etc.), apply the same rules in the server configuration.

## Checks

```bash
python3 build.py --check      # generated HTML is current
python3 scripts/check_site.py # links, fragments, IDs, image dimensions, ARIA controls
```

`scripts/check_site.py` uses only the Python standard library and is suitable for CI. The GitHub Actions workflow in `.github/workflows/checks.yml` runs the build check, the site check and JavaScript syntax checks.

## Structure

- `css/style.css`: design tokens, homepage sections, shared navigation and components.
- `css/pages.css`: inner pages (project list, about, services, news, contact).
- `css/product.css`: image-led product detail pages.
- `src/projects.json`: product page photos (hero, two galleries) and the project list photos.
- `js/main.js`: mobile menu, header scrolling, hero video and both timelines.
- `js/project-pan.js`: slow camera-pan on project photos. Homepage tiles pan on hover (CSS; on touch screens the tile on screen pans), the project list pans the section on screen. Directions are the `--pan-x`/`--pan-y` values in `css/style.css` and `css/pages.css`.
- `js/references.js`: reference carousel with a static no-JS grid fallback.
- `js/contact.js`: contact form validation; opens the visitor's e-mail app with the message filled in, plus a copy-text panel. No form service is used (recipient = the form's `mailto:` action in `src/pages/iletisim.main.html`).

Smooth wheel scrolling (`js/main.js`) measures the page height when wheel input arrives, not on every animation frame, to avoid layout work while scrolling. The homepage hero video is not loaded when the browser's data-saver mode is on; the poster stays visible.

Asset URLs are versioned with a content hash by `build.py`.

## Media

See `MEDIA.md` for the media layout. `images/originals/` and `videos/originals/` are source material and should be excluded from the deployed site. Optimised project images and the two hero videos are the published assets.
