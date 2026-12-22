#!/usr/bin/env python3
"""Assemble the static site from shared partials and per-page content."""
from __future__ import annotations

import hashlib
import html
import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
DIST = ROOT / "dist"

SITE_URL = "https://onemoredesign.com.tr"
SITE_NAME = "One More Design"
SOCIAL_PROFILES = [
    "https://www.instagram.com/onemoredesign.co/",
    "https://www.linkedin.com/company/one-more-design-studio/",
]
ORG_ID = f"{SITE_URL}/#organization"

# Published media. Source material (images/originals, videos/originals, docs/) stays out of the deploy.
DIST_ASSETS = {
    "assets/fonts": ("*.woff2", "*.txt"),
    "images": ("*.webp", "*.svg", "*.png", "*.jpg"),
    "videos": ("*.mp4",),
}
DIST_EXCLUDE_DIRS = {"originals"}
DIST_ROOT_FILES = ("favicon.ico", "favicon.svg", "apple-touch-icon.png")

# Server configuration written into dist/. `_headers` is read by Netlify and Cloudflare Pages,
# `.htaccess` by Apache hosting. Hashed CSS/JS (?v=...) can be cached forever; media keeps
# stable file names, so it is cached for a week and revalidated in the background.
# HTML is left to the host default (always revalidated); a catch-all Cache-Control rule
# would be merged into the rules below by Netlify/Cloudflare.
HEADERS_FILE = """\
/*
  X-Content-Type-Options: nosniff

/css/*
  Cache-Control: public, max-age=31536000, immutable

/js/*
  Cache-Control: public, max-age=31536000, immutable

/assets/fonts/*
  Cache-Control: public, max-age=31536000

/images/*
  Cache-Control: public, max-age=604800, stale-while-revalidate=86400

/videos/*
  Cache-Control: public, max-age=604800, stale-while-revalidate=86400
"""

HTACCESS_FILE = """\
ErrorDocument 404 /404.html

# Compression for text assets (images, video and fonts are already compressed).
<IfModule mod_brotli.c>
    AddOutputFilterByType BROTLI_COMPRESS text/html text/css text/javascript application/javascript image/svg+xml text/plain
</IfModule>
<IfModule mod_deflate.c>
    AddOutputFilterByType DEFLATE text/html text/css text/javascript application/javascript image/svg+xml text/plain
</IfModule>

<IfModule mod_mime.c>
    AddType font/woff2 .woff2
    AddType image/webp .webp
    AddType video/mp4 .mp4
</IfModule>

<IfModule mod_headers.c>
    Header always set X-Content-Type-Options "nosniff"
    <FilesMatch "\\.html$">
        Header set Cache-Control "public, max-age=0, must-revalidate"
    </FilesMatch>
    # CSS/JS URLs carry a content hash (?v=...), so they never change in place.
    <FilesMatch "\\.(css|js)$">
        Header set Cache-Control "public, max-age=31536000, immutable"
    </FilesMatch>
    <FilesMatch "\\.woff2$">
        Header set Cache-Control "public, max-age=31536000"
    </FilesMatch>
    <FilesMatch "\\.(webp|svg|png|jpg|ico|mp4)$">
        Header set Cache-Control "public, max-age=604800, stale-while-revalidate=86400"
    </FilesMatch>
</IfModule>
"""


def asset_version(rel_path: str) -> str:
    data = (ROOT / rel_path).read_bytes()
    if rel_path.endswith((".css", ".js")):
        # Git may check text files out with CRLF on Windows; hash the same content on every OS.
        data = data.replace(b"\r\n", b"\n")
    return hashlib.sha256(data).hexdigest()[:10]


def minify_css(text: str) -> str:
    """Drop comments and redundant whitespace; strings and values are left intact."""
    out: list[str] = []
    i, n = 0, len(text)
    while i < n:
        char = text[i]
        if char in "\"'":
            j = i + 1
            while j < n and text[j] != char:
                j += 2 if text[j] == "\\" else 1
            out.append(text[i:j + 1])
            i = j + 1
        elif text.startswith("/*", i):
            end = text.find("*/", i + 2)
            i = n if end < 0 else end + 2
        elif char.isspace():
            while i < n and text[i].isspace():
                i += 1
            prev = out[-1][-1:] if out else ""
            nxt = text[i:i + 1]
            if prev and nxt and prev not in "{};," and nxt not in "{};,":
                out.append(" ")
        else:
            out.append(char)
            i += 1
    return "".join(out).replace(";}", "}").strip() + "\n"


def write_dist(generated: dict[str, str]) -> None:
    # Empty dist/ instead of deleting it, so a server or editor holding the folder open on Windows
    # does not block the build.
    DIST.mkdir(exist_ok=True)
    for child in DIST.iterdir():
        if child.is_dir():
            shutil.rmtree(child)
        else:
            child.unlink()

    for name, content in generated.items():
        (DIST / name).write_text(content, encoding="utf-8", newline="\n")

    for css in sorted((ROOT / "css").glob("*.css")):
        target = DIST / "css" / css.name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(minify_css(css.read_text(encoding="utf-8")), encoding="utf-8", newline="\n")

    for js in sorted((ROOT / "js").glob("*.js")):
        target = DIST / "js" / js.name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(js.read_text(encoding="utf-8"), encoding="utf-8", newline="\n")

    for name in DIST_ROOT_FILES:
        shutil.copy2(ROOT / name, DIST / name)

    for folder, patterns in DIST_ASSETS.items():
        for pattern in patterns:
            for path in sorted((ROOT / folder).rglob(pattern)):
                rel = path.relative_to(ROOT)
                if DIST_EXCLUDE_DIRS.intersection(rel.parts):
                    continue
                target = DIST / rel
                target.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(path, target)

    (DIST / "_headers").write_text(HEADERS_FILE, encoding="utf-8", newline="\n")
    (DIST / ".htaccess").write_text(HTACCESS_FILE, encoding="utf-8", newline="\n")

    files = [path for path in DIST.rglob("*") if path.is_file()]
    total = sum(path.stat().st_size for path in files)
    print(f"wrote dist/ ({len(files)} files, {total / 1_048_576:.1f} MB)")


def page_url(page: dict) -> str:
    return f"{SITE_URL}/" if page["out"] == "index.html" else f'{SITE_URL}/{page["out"]}'


def og_image(page: dict) -> str:
    # 1200x630 JPEGs in images/og/, one per page; pages without their own image share the homepage's.
    slug = page["slug"] if (ROOT / "images" / "og" / f'{page["slug"]}.jpg').exists() else "index"
    return f'{SITE_URL}/images/og/{slug}.jpg'


def structured_data(page: dict) -> list[dict]:
    """schema.org graph: the studio on every page, plus breadcrumbs and project details."""
    graph: list[dict] = [{
        "@type": "Organization",
        "@id": ORG_ID,
        "name": SITE_NAME,
        "url": f"{SITE_URL}/",
        "logo": f"{SITE_URL}/images/brand/logo-512.png",
        "sameAs": SOCIAL_PROFILES,
    }]
    url = page_url(page)
    if page["slug"] == "index":
        graph.append({
            "@type": "WebSite",
            "@id": f"{SITE_URL}/#website",
            "url": f"{SITE_URL}/",
            "name": SITE_NAME,
            "inLanguage": "tr-TR",
            "publisher": {"@id": ORG_ID},
        })
        return graph

    crumbs = [("Ana sayfa", f"{SITE_URL}/")]
    if page["slug"].startswith("proje-"):
        crumbs.append(("Projeler", f"{SITE_URL}/projeler.html"))
        graph.append({
            "@type": "CreativeWork",
            "@id": f"{url}#project",
            "name": page["name"],
            "description": page["description"],
            "url": url,
            "image": og_image(page),
            "inLanguage": "tr-TR",
            "creator": {"@id": ORG_ID},
        })
    crumbs.append((page["name"], url))
    graph.append({
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": position, "name": name, "item": item}
            for position, (name, item) in enumerate(crumbs, 1)
        ],
    })
    return graph


def seo_head(page: dict) -> str:
    attr = lambda value: html.escape(value, quote=True)
    lines = [
        '<link rel="icon" href="./favicon.ico" sizes="32x32">',
        '<link rel="icon" href="./favicon.svg" type="image/svg+xml">',
        '<link rel="apple-touch-icon" href="./apple-touch-icon.png">',
        '<meta name="theme-color" content="#111111">',
    ]
    if page.get("noindex"):
        lines.append('<meta name="robots" content="noindex">')
    else:
        url = page_url(page)
        data = json.dumps({"@context": "https://schema.org", "@graph": structured_data(page)}, ensure_ascii=False)
        data = data.replace("</", "<\\/")  # keep the JSON from closing the script element
        lines += [
            f'<link rel="canonical" href="{url}">',
            '<meta property="og:type" content="website">',
            f'<meta property="og:site_name" content="{SITE_NAME}">',
            '<meta property="og:locale" content="tr_TR">',
            f'<meta property="og:url" content="{url}">',
            f'<meta property="og:title" content="{attr(page["title"])}">',
            f'<meta property="og:description" content="{attr(page["description"])}">',
            f'<meta property="og:image" content="{og_image(page)}">',
            '<meta property="og:image:width" content="1200">',
            '<meta property="og:image:height" content="630">',
            f'<meta property="og:image:alt" content="{attr(page["name"])}">',
            '<meta name="twitter:card" content="summary_large_image">',
            f'<script type="application/ld+json">{data}</script>',
        ]
    return "\n".join("    " + line for line in lines)


def sitemap(pages: list[dict]) -> str:
    urls = "".join(
        f"  <url><loc>{page_url(page)}</loc></url>\n" for page in pages if not page.get("noindex")
    )
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f"{urls}</urlset>\n"
    )


def robots() -> str:
    return f"User-agent: *\nAllow: /\n\nSitemap: {SITE_URL}/sitemap.xml\n"


def webp_size(path: Path) -> tuple[int, int]:
    """Width and height from a WebP header (lossy, lossless or extended)."""
    data = path.read_bytes()[:32]
    chunk = data[12:16]
    if chunk == b"VP8 ":
        return int.from_bytes(data[26:28], "little") & 0x3FFF, int.from_bytes(data[28:30], "little") & 0x3FFF
    if chunk == b"VP8L":
        b0, b1, b2, b3 = data[21:25]
        return 1 + (((b1 & 0x3F) << 8) | b0), 1 + (((b3 & 0x0F) << 10) | (b2 << 2) | ((b1 & 0xC0) >> 6))
    if chunk == b"VP8X":
        return 1 + int.from_bytes(data[24:27], "little"), 1 + int.from_bytes(data[27:30], "little")
    raise ValueError(f"not a WebP image: {path}")


def responsive_image(image: str, alt: str, sizes: str, *, eager: bool = False, extra: str = "") -> str:
    """<img> with the 640/960/1280/1920 WebP versions every project photo has."""
    width, height = webp_size(ROOT / "images" / f"{image}-1920.webp")
    base = f"./images/{image}"
    loading = 'fetchpriority="high"' if eager else 'loading="lazy"'
    return (
        f'<img src="{base}-1280.webp" srcset="{base}-640.webp 640w, {base}-960.webp 960w, {base}-1280.webp 1280w, {base}-1920.webp 1920w" '
        f'sizes="{sizes}" alt="{html.escape(alt, quote=True)}" width="{width}" height="{height}" {loading} decoding="async"{extra}>'
    )


def gallery_html(rows: list[dict]) -> str:
    """Rows of photos at their own aspect ratios; flex-grow = ratio gives every photo in a row the same height."""
    out = ['<section class="pd-gallery" aria-label="Proje görselleri">']
    for row in rows:
        images = row["images"]
        ratios = []
        for item in images:
            width, height = webp_size(ROOT / "images" / f'{item["image"]}-1920.webp')
            ratios.append(width / height)
        total = sum(ratios)
        classes = "pd-row" + (" pd-row--bleed" if row.get("bleed") else "")
        out.append(f'    <div class="{classes}" data-count="{len(images)}">')
        for item, ratio in zip(images, ratios):
            share = 100 if row.get("bleed") else round(90 * ratio / total)
            mobile = "50vw" if len(images) > 2 else "100vw"
            img = responsive_image(item["image"], item["alt"], f"(max-width: 760px) {mobile}, {share}vw")
            out.append(f'        <figure class="pd-shot" style="--ratio:{ratio:.4f}">{img}</figure>')
        out.append("    </div>")
    out.append("</section>")
    return "\n".join(out)


def project_blocks(slug: str, projects: dict) -> dict[str, str]:
    data = projects["projects"][slug]
    hero = data["hero"]
    hero_img = responsive_image(
        hero["image"], hero["alt"], "100vw", eager=True,
        extra=f' style="object-position:{hero.get("position", "50% 50%")}"',
    )
    return {
        "{{pd_hero}}": f'<figure class="pd-hero">{hero_img}</figure>',
        "{{pd_gallery_a}}": gallery_html(data["gallery_a"]),
        "{{pd_gallery_b}}": gallery_html(data["gallery_b"]),
    }


def showcase_html(slug: str, projects: dict) -> str:
    """Full-screen project photo for the project list: the product page hero, or the square cover on portrait phones."""
    data = projects["projects"][slug]
    hero = data["hero"]
    cover = f'./images/{data["cover"]}'
    img = responsive_image(
        hero["image"], hero["alt"], "100vw",
        extra=f' class="project-showcase__image" data-tone="{hero.get("tone", "dark")}" style="object-position:{hero.get("position", "50% 50%")}"',
    )
    return (
        '<picture class="project-showcase__media">'
        f'<source media="(max-width: 760px) and (orientation: portrait)" '
        f'srcset="{cover}-640.webp 640w, {cover}-960.webp 960w, {cover}-1280.webp 1280w, {cover}-1920.webp 1920w" sizes="100vw">'
        f"{img}</picture>"
    )


def build_page(page: dict, header: str, footer: str, layout: str, projects: dict | None = None) -> str:
    main_html = (SRC / "pages" / f'{page["slug"]}.main.html').read_text(encoding="utf-8").rstrip()
    # {{img:projects/details/name|alt text|sizes}} -> responsive <img> from the 640/960/1280/1920 WebP set.
    main_html = re.sub(
        r"\{\{img:([^|}]+)\|([^|}]*)\|([^}]+)\}\}",
        lambda m: responsive_image(m.group(1), m.group(2), m.group(3)),
        main_html,
    )
    if projects:
        main_html = re.sub(r"\{\{showcase:([a-z-]+)\}\}", lambda m: showcase_html(m.group(1), projects), main_html)
    if projects and page["slug"] in projects["projects"]:
        for key, value in project_blocks(page["slug"], projects).items():
            main_html = main_html.replace(key, value)

    def fill(text: str) -> str:
        replacements = {
            "{{title}}": html.escape(page["title"], quote=False),
            "{{description}}": html.escape(page["description"], quote=True),
            "{{seo}}": seo_head(page),
            "{{body_attrs}}": (
                (f' class="{page["body_class"]}"' if page["body_class"] else "")
                + (f' data-project="{page["data_project"]}"' if page["data_project"] else "")
            ),
            "{{header}}": header,
            "{{footer}}": footer,
            "{{main}}": main_html,
            "{{home_href}}": page["home_href"],
            "{{projects_href}}": page.get("projects_href", "./projeler.html"),
            "{{about_href}}": page.get("about_href", "./hakkimizda.html"),
            "{{news_href}}": page.get("news_href", "./guncel.html"),
        }
        for key, value in replacements.items():
            text = text.replace(key, value)
        return text

    styles = "\n".join(
        f'    <link rel="stylesheet" href="./css/{name}?v={asset_version("css/" + name)}">'
        for name in page["styles"]
    )
    scripts = "\n".join(
        f'<script src="./js/{name}?v={asset_version("js/" + name)}"></script>'
        for name in page["scripts"]
    )
    output = fill(layout).replace("{{styles}}", styles).replace("{{scripts}}", scripts)
    # ↗ (U+2197) has an emoji form; U+FE0E keeps it a plain text arrow on iOS and Android.
    output = output.replace("\u2197\ufe0e", "\u2197").replace("\u2197", "\u2197\ufe0e")
    if page.get("noindex"):
        # The 404 page is served at any missing URL, so its links must not depend on the path.
        output = output.replace('="./', '="/')
    return output


def main() -> int:
    pages = json.loads((SRC / "pages.json").read_text(encoding="utf-8"))
    header = (SRC / "partials/header.html").read_text(encoding="utf-8").strip()
    footer = (SRC / "partials/footer.html").read_text(encoding="utf-8").strip()
    layout = (SRC / "layout.html").read_text(encoding="utf-8")

    projects = json.loads((SRC / "projects.json").read_text(encoding="utf-8"))
    generated = {page["out"]: build_page(page, header, footer, layout, projects) for page in pages}
    generated["sitemap.xml"] = sitemap(pages)
    generated["robots.txt"] = robots()

    if "--check" in sys.argv:
        stale = []
        for name, content in generated.items():
            current = (ROOT / name)
            if not current.exists() or current.read_text(encoding="utf-8") != content:
                stale.append(name)
        if stale:
            print("Generated files are stale:", ", ".join(stale))
            return 1
        print("All generated files are up to date.")
        return 0

    for name, content in generated.items():
        (ROOT / name).write_text(content, encoding="utf-8")
        print(f"wrote {name}")

    if "--dist" in sys.argv:
        write_dist(generated)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
