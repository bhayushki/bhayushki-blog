#!/usr/bin/env python3
"""
Import the WordPress archive (bhayushki.wordpress.com) into this site.

It reads the public WordPress.com REST API, downloads the images it uses,
and writes:

  src/wordpress.ts          the posts, as typed data for the site
  public/uploads/...        the images, served from this site
  migrations/0002_seed.sql  the same posts for the D1 database

Run it from the project root:

  python3 scripts/import-wordpress.py

The script is safe to re-run: it replaces src/wordpress.ts and skips images
that are already downloaded. PDF links point at /files/pdfs/… on this site;
the files themselves are in the R2 bucket (see MIGRATION.md).
"""

from __future__ import annotations

import html
import json
import os
import re
import sys
import urllib.parse
import urllib.request
from html.parser import HTMLParser

SITE = "bhayushki.wordpress.com"
API = f"https://public-api.wordpress.com/rest/v1.1/sites/{SITE}"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, "tmp", "wp")
UPLOADS = os.path.join(ROOT, "public", "uploads")

CATEGORY_MAP = {
    "Blog": "blog",
    "Uncategorized": "blog",
    "Islam": "islam",
    "Motivation": "motivation",
    "School": "school",
    "Books": "books",
}

# ---------------------------------------------------------------------------
# A tiny HTML tree, so the WordPress block markup can be read the way it is
# written: paragraphs, figures, lists and file links.
# ---------------------------------------------------------------------------
class Node:
    def __init__(self, tag: str, attrs: dict[str, str] | None = None, parent: "Node | None" = None):
        self.tag = tag
        self.attrs = attrs or {}
        self.parent = parent
        self.children: list[Node | str] = []

    def cls(self) -> str:
        return self.attrs.get("class", "")

    def text(self) -> str:
        out = []
        for c in self.children:
            out.append(c if isinstance(c, str) else c.text())
        return "".join(out)

    def find(self, pred) -> "Node | None":
        for c in self.children:
            if not isinstance(c, str):
                if pred(c):
                    return c
                found = c.find(pred)
                if found:
                    return found
        return None

    def all(self, pred) -> list["Node"]:
        out = []
        for c in self.children:
            if not isinstance(c, str):
                if pred(c):
                    out.append(c)
                out.extend(c.all(pred))
        return out


class Tree(HTMLParser):
    VOID = {"img", "br", "hr", "source", "input", "meta", "link"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("root")
        self.cur = self.root

    def handle_starttag(self, tag, attrs):
        node = Node(tag, {k: (v or "") for k, v in attrs}, self.cur)
        self.cur.children.append(node)
        if tag not in self.VOID:
            self.cur = node

    def handle_startendtag(self, tag, attrs):
        node = Node(tag, {k: (v or "") for k, v in attrs}, self.cur)
        self.cur.children.append(node)

    def handle_endtag(self, tag):
        node = self.cur
        while node is not self.root and node.tag != tag:
            node = node.parent  # type: ignore[assignment]
        if node is not self.root:
            self.cur = node.parent  # type: ignore[assignment]

    def handle_data(self, data):
        self.cur.children.append(data)


def parse(fragment: str) -> Node:
    p = Tree()
    p.feed(fragment)
    p.close()
    return p.root


# ---------------------------------------------------------------------------
# Inline text: keep bold, italics and links as the site's inline markdown.
# ---------------------------------------------------------------------------
def inline(node: Node) -> str:
    out = []
    for c in node.children:
        if isinstance(c, str):
            out.append(re.sub(r"\s+", " ", c))
            continue
        if c.tag in ("strong", "b"):
            inner = inline(c).strip()
            out.append(f"**{inner}**" if inner else "")
        elif c.tag in ("em", "i"):
            inner = inline(c).strip()
            out.append(f"*{inner}*" if inner else "")
        elif c.tag == "a":
            label = inline(c).strip()
            href = c.attrs.get("href", "")
            out.append(f"[{label}]({href})" if label and href else label)
        elif c.tag == "br":
            out.append(" ")
        elif c.tag in ("mark", "span", "sup", "sub", "code"):
            out.append(inline(c))
        elif c.tag == "img":
            continue
        else:
            out.append(inline(c))
    text = "".join(out)
    return re.sub(r"[ \t]+", " ", text).strip()


def clean_text(fragment: str) -> str:
    root = parse(fragment)
    return re.sub(r"\s+", " ", inline(root)).strip()


# ---------------------------------------------------------------------------
# Images: download the full-size file (max 1400px wide) into public/uploads.
# ---------------------------------------------------------------------------
def local_image(url: str) -> str:
    base = re.sub(r"\?.*$", "", url)
    path = urllib.parse.urlparse(base).path
    rel = path.split("/wp-content/uploads/", 1)[-1]
    rel = urllib.parse.unquote(rel)
    rel = re.sub(r"[^A-Za-z0-9._/-]", "-", rel).strip("-")
    dest = os.path.join(UPLOADS, rel)
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    if not os.path.exists(dest) or os.path.getsize(dest) == 0:
        src = f"{base}?w=1400"
        print(f"  image {rel}")
        req = urllib.request.Request(src, headers={"User-Agent": "BhayushkiBlogImport/1.0"})
        try:
            with urllib.request.urlopen(req, timeout=60) as r, open(dest, "wb") as f:
                f.write(r.read())
        except Exception as e:  # noqa: BLE001
            print(f"    failed: {e}")
            return base
    return "/uploads/" + rel.replace(os.sep, "/")


# ---------------------------------------------------------------------------
# Blocks
# ---------------------------------------------------------------------------
def figure_block(node: Node, title: str):
    img = node.find(lambda n: n.tag == "img")
    if img:
        src = local_image(img.attrs.get("src") or img.attrs.get("data-orig-file", ""))
        cap = node.find(lambda n: n.tag == "figcaption")
        alt = img.attrs.get("alt") or (inline(cap) if cap else "") or title
        block = {"type": "image", "cover": {"src": src, "alt": alt}}
        if cap:
            caption = inline(cap).strip()
            if caption:
                block["caption"] = caption
        return block
    audio = node.find(lambda n: n.tag == "audio")
    if audio:
        src = audio.attrs.get("src", "")
        return {"type": "audio", "src": src}
    return None


def pdf_href(url: str) -> str:
    """WordPress upload URL -> this site's /files/pdfs/… URL (R2)."""
    name = urllib.parse.unquote(url.split("?")[0].rsplit("/", 1)[-1])
    return "/files/pdfs/" + urllib.parse.quote(name)


def file_block(node: Node):
    links = node.all(lambda n: n.tag == "a")
    href = next((a.attrs.get("href") for a in links if a.attrs.get("href", "").endswith(".pdf")), None)
    if not href:
        return None
    name = None
    for a in links:
        if a.attrs.get("href") == href and "wp-block-file__button" not in a.cls():
            name = inline(a).strip()
    if not name:
        name = urllib.parse.unquote(href.rsplit("/", 1)[-1])
    return {"type": "file", "href": pdf_href(href), "name": name}


def blocks_from(node: Node, title: str) -> list[dict]:
    out: list[dict] = []
    for c in node.children:
        if isinstance(c, str):
            continue
        cls = c.cls()
        if c.tag == "p":
            text = inline(c)
            if text:
                out.append({"type": "p", "text": text})
        elif c.tag in ("h2", "h3", "h4"):
            text = inline(c)
            if text:
                out.append({"type": "h3" if c.tag == "h4" else "h2", "text": text})
        elif c.tag in ("ul", "ol"):
            items = []
            for li in c.all(lambda n: n.tag == "li"):
                # only direct list items, not nested ones
                if li.parent is c:
                    t = inline(li)
                    if t:
                        items.append(t)
            if items:
                out.append({"type": "list", "items": items, **({"ordered": True} if c.tag == "ol" else {})})
        elif c.tag == "blockquote":
            text = inline(c)
            if text:
                out.append({"type": "quote", "text": text})
        elif c.tag == "figure":
            if "wp-block-image" in cls or c.find(lambda n: n.tag == "img"):
                b = figure_block(c, title)
                if b:
                    out.append(b)
            elif "wp-block-audio" in cls:
                b = figure_block(c, title)
                if b:
                    out.append(b)
        elif c.tag == "div" and "wp-block-file" in cls:
            b = file_block(c)
            if b:
                out.append(b)
        elif c.tag == "div":
            # Groups and media/text columns: keep their content in order.
            out.extend(blocks_from(c, title))
        elif c.tag == "audio":
            out.append({"type": "audio", "src": c.attrs.get("src", "")})
    return [b for b in out if b]


def dek_for(post: dict, body: list[dict]) -> str:
    text = clean_text(post.get("excerpt", ""))
    if not text:
        first = next((b for b in body if b["type"] == "p"), None)
        text = first["text"] if first else ""
    text = re.sub(r"\*\*|\*|\[([^\]]+)\]\([^)]+\)", r"\1", text)
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) > 220:
        cut = text[:220]
        # Prefer a whole sentence; fall back to a word boundary.
        end = max(cut.rfind(". "), cut.rfind("! "), cut.rfind("? "))
        text = cut[: end + 1] if end > 100 else cut.rsplit(" ", 1)[0] + "…"
    return text or post["title"]


def slug_for(post: dict) -> str:
    raw = urllib.parse.unquote(post["slug"])
    slug = re.sub(r"-+", "-", re.sub(r"[^a-z0-9-]", "-", raw.lower())).strip("-")
    if slug:
        return slug
    fallback = re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", post["title"].lower())).strip("-")
    return fallback or f"post-{post['ID']}"


def category_for(post: dict) -> str:
    names = list(post.get("categories", {}).keys())
    for name in names:
        if name in CATEGORY_MAP and name != "Uncategorized":
            return CATEGORY_MAP[name]
    return "blog"


def to_post(post: dict, hero_slug: str | None) -> dict:
    title = html.unescape(post["title"])
    body = blocks_from(parse(post.get("content", "")), title)
    first_image = next((b for b in body if b["type"] == "image"), None)
    cover = first_image["cover"] if first_image else {"art": (int(post["ID"]) % 5) + 1, "alt": title}
    tags = [html.unescape(t) for t in post.get("tags", {}).keys()]
    slug = slug_for(post)
    return {
        "slug": slug,
        "title": title,
        "dek": dek_for(post, body),
        "category": category_for(post),
        "section": "blog",
        "tags": tags,
        "author": "bhayushki",
        "date": post["date"][:10],
        "cover": cover,
        **({"hero": True} if slug == hero_slug else {}),
        "body": body,
    }


# ---------------------------------------------------------------------------
# Output
# ---------------------------------------------------------------------------
def fetch(name: str) -> dict:
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, name)
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    url = f"{API}/posts/?number=100&fields=ID,title,content,excerpt,date,slug,URL,featured_image,tags,categories,author"
    print(f"fetch {url}")
    req = urllib.request.Request(url, headers={"User-Agent": "BhayushkiBlogImport/1.0"})
    with urllib.request.urlopen(req, timeout=60) as r:
        data = json.load(r)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False)
    return data


def sql_str(value: str) -> str:
    return "'" + value.replace("'", "''") + "'"


def main() -> int:
    data = fetch("wp-posts.json")
    posts = data["posts"]
    print(f"{len(posts)} posts")

    newest_with_image = next(
        (p for p in sorted(posts, key=lambda x: x["date"], reverse=True) if "<img" in p.get("content", "")),
        None,
    )
    hero_slug = slug_for(newest_with_image) if newest_with_image else None

    imported = [to_post(p, hero_slug) for p in posts]
    imported.sort(key=lambda p: p["date"], reverse=True)

    # Old WordPress permalinks (/YYYY/MM/DD/slug/) redirect to the new post URL.
    redirects = {}
    for p in posts:
        path = urllib.parse.urlparse(p["URL"]).path
        redirects[path] = slug_for(p)

    # src/wordpress.ts
    out = [
        "/*",
        "  The WordPress archive, imported by scripts/import-wordpress.py.",
        "  Do not edit by hand: re-run the script to refresh it from the API.",
        "*/",
        "",
        "import type { Post } from './data'",
        "",
        "export const WP_POSTS: Post[] = " + json.dumps(imported, ensure_ascii=False, indent=2),
        "",
        "/** Old WordPress paths, so links from the old blog keep working. */",
        "export const WP_REDIRECTS: Record<string, string> = " + json.dumps(redirects, ensure_ascii=False, indent=2),
        "",
    ]
    with open(os.path.join(ROOT, "src", "wordpress.ts"), "w", encoding="utf-8") as f:
        f.write("\n".join(out))
    print("wrote src/wordpress.ts")

    # migrations/0002_seed.sql
    rows = []
    for p in imported:
        rows.append(
            "  ("
            + ", ".join(
                [
                    sql_str(p["slug"]),
                    sql_str(p["title"]),
                    sql_str(p["dek"]),
                    sql_str(p["category"]),
                    sql_str(p["section"]),
                    sql_str(json.dumps(p["tags"], ensure_ascii=False)),
                    sql_str(p["author"]),
                    sql_str(p["date"]),
                    sql_str(json.dumps(p["cover"], ensure_ascii=False)),
                    sql_str(json.dumps(p["body"], ensure_ascii=False)),
                    "1" if p.get("hero") else "0",
                    sql_str("2026-12-10T00:00:00.000Z"),
                    sql_str("2026-12-10T00:00:00.000Z"),
                ]
            )
            + ")"
        )

    sql = [
        "-- Seed data: the WordPress archive and the five admin slots.",
        "-- Generated by scripts/import-wordpress.py. Re-running it is safe.",
        "",
        "INSERT INTO admins (id, slot, username, email, role, password, created_at) VALUES",
        "  ('admin-1', 1, 'Admin', 'owner@example.invalid', 'owner', NULL, '2026-12-10'),",
        "  ('admin-2', 2, 'Admin 2', '', 'admin', NULL, '2026-12-10'),",
        "  ('admin-3', 3, 'Admin 3', '', 'admin', NULL, '2026-12-10'),",
        "  ('admin-4', 4, 'Admin 4', '', 'admin', NULL, '2026-12-10'),",
        "  ('admin-5', 5, 'Admin 5', '', 'admin', NULL, '2026-12-10')",
        "ON CONFLICT(id) DO NOTHING;",
        "",
        "INSERT INTO posts (slug, title, dek, category, section, tags, author, published_on, cover, body, hero, created_at, updated_at) VALUES",
        ",\n".join(rows),
        "ON CONFLICT(slug) DO NOTHING;",
        "",
    ]
    os.makedirs(os.path.join(ROOT, "migrations"), exist_ok=True)
    with open(os.path.join(ROOT, "migrations", "0002_seed.sql"), "w", encoding="utf-8") as f:
        f.write("\n".join(sql))
    print("wrote migrations/0002_seed.sql")

    print(f"done: {len(imported)} posts, {sum(1 for p in imported if p['cover'].get('src'))} with images")
    return 0


if __name__ == "__main__":
    sys.exit(main())
