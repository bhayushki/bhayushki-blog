#!/usr/bin/env python3
"""Render DOCUMENTATION.md as a styled HTML page for the PDF printer.

Usage: python3 scripts/render-documentation.py
It writes tmp/documentation.html. Print that page to an A4 PDF.
The script uses the Python standard library only.
"""

import html as html_lib
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "DOCUMENTATION.md"
OUT = ROOT / "tmp" / "documentation.html"

source = SRC.read_text(encoding="utf-8")
lines = source.splitlines()

title_match = re.search(r"^#\s+(.+)$", source, re.MULTILINE)
title = title_match.group(1).strip() if title_match else "Bhayushki Bachelani"
date_match = re.search(r"^Last updated:\s*(.+)$", source, re.MULTILINE)
last_updated = date_match.group(1).strip() if date_match else "2026-12-10"


def inline(text: str) -> str:
    codes = []

    def code(match: re.Match[str]) -> str:
        codes.append(f"<code>{html_lib.escape(match.group(1))}</code>")
        return f"\x00{len(codes) - 1}\x00"

    text = re.sub(r"`([^`]+)`", code, text)
    text = html_lib.escape(text, quote=False)

    def link(match: re.Match[str]) -> str:
        label = match.group(1)
        href = html_lib.escape(match.group(2), quote=True)
        return f'<a href="{href}">{label}</a>'

    text = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", link, text)
    text = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", text)
    text = re.sub(r"(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)", r"<em>\1</em>", text)

    for index, code_html in enumerate(codes):
        text = text.replace(f"\x00{index}\x00", code_html)
    return text


def slugify(text: str, seen: dict[str, int]) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-") or "section"
    count = seen.get(base, 0) + 1
    seen[base] = count
    return base if count == 1 else f"{base}-{count}"


blocks: list[str] = []
toc: list[tuple[int, str, str]] = []
seen_ids: dict[str, int] = {}
skipped_h1 = False
i = 0

while i < len(lines):
    raw = lines[i]
    stripped = raw.strip()
    if not stripped:
        i += 1
        continue

    if stripped.startswith("```"):
        language = stripped[3:].strip()
        i += 1
        code_lines = []
        while i < len(lines) and not lines[i].strip().startswith("```"):
            code_lines.append(lines[i])
            i += 1
        i += 1
        language_class = f' class="language-{html_lib.escape(language, quote=True)}"' if language else ""
        blocks.append(f"<pre><code{language_class}>{html_lib.escape(chr(10).join(code_lines))}</code></pre>")
        continue

    heading = re.match(r"^(#{1,3})\s+(.*)$", stripped)
    if heading:
        level = len(heading.group(1))
        text = heading.group(2).strip()
        if level == 1 and not skipped_h1:
            skipped_h1 = True
            i += 1
            continue
        anchor = slugify(text, seen_ids)
        if level in (2, 3):
            toc.append((level, text, anchor))
        blocks.append(f'<h{level} id="{anchor}">{inline(text)}</h{level}>')
        i += 1
        continue

    if stripped.startswith("|") and i + 1 < len(lines) and re.match(r"^\|?\s*:?-{3,}", lines[i + 1].strip()):
        header_cells = [cell.strip() for cell in stripped.strip("|").split("|")]
        i += 2
        rows = []
        while i < len(lines) and lines[i].strip().startswith("|"):
            rows.append([cell.strip() for cell in lines[i].strip().strip("|").split("|")])
            i += 1
        head = "".join(f"<th>{inline(cell)}</th>" for cell in header_cells)
        body = "".join(
            "<tr>" + "".join(f"<td>{inline(cell)}</td>" for cell in row) + "</tr>"
            for row in rows
        )
        blocks.append(
            f'<div class="table-wrap"><table><thead><tr>{head}</tr></thead>'
            f"<tbody>{body}</tbody></table></div>"
        )
        continue

    if re.match(r"^[-*]\s+", stripped):
        items = []
        while i < len(lines) and re.match(r"^[-*]\s+", lines[i].strip()):
            item = re.sub(r"^[-*]\s+", "", lines[i].strip())
            i += 1
            while (
                i < len(lines)
                and lines[i].strip()
                and lines[i].startswith((" ", "\t"))
                and not re.match(r"^([-*]\s+|\d+\.\s+|#{1,3}\s+|\|)", lines[i].strip())
            ):
                item += " " + lines[i].strip()
                i += 1
            items.append(f"<li>{inline(item)}</li>")
        blocks.append("<ul>" + "".join(items) + "</ul>")
        continue

    if re.match(r"^\d+\.\s+", stripped):
        items = []
        while i < len(lines) and re.match(r"^\d+\.\s+", lines[i].strip()):
            item = re.sub(r"^\d+\.\s+", "", lines[i].strip())
            i += 1
            while (
                i < len(lines)
                and lines[i].strip()
                and lines[i].startswith((" ", "\t"))
                and not re.match(r"^([-*]\s+|\d+\.\s+|#{1,3}\s+|\|)", lines[i].strip())
            ):
                item += " " + lines[i].strip()
                i += 1
            items.append(f"<li>{inline(item)}</li>")
        blocks.append("<ol>" + "".join(items) + "</ol>")
        continue

    paragraph = [stripped]
    i += 1
    while (
        i < len(lines)
        and lines[i].strip()
        and not re.match(r"^(#{1,3}\s+|```|\||[-*]\s+|\d+\.\s+)", lines[i].strip())
    ):
        paragraph.append(lines[i].strip())
        i += 1
    blocks.append(f"<p>{inline(' '.join(paragraph))}</p>")

toc_items = []
for level, text, anchor in toc:
    css = "toc-h3" if level == 3 else "toc-h2"
    toc_items.append(f'<li class="{css}"><a href="#{anchor}">{inline(text)}</a></li>')
toc_html = "".join(toc_items)

css = """
:root {
  --ink: #162334;
  --muted: #5d6b7d;
  --line: #d7e0ea;
  --brand: #0b5cab;
  --brand-deep: #0b2a4a;
  --surface: #f4f7fb;
}
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  font-size: 10.4pt;
  line-height: 1.55;
  color: var(--ink);
  background: #fff;
}
a { color: var(--brand); text-decoration: none; }
.cover {
  position: relative;
  height: 245mm;
  padding: 22mm 20mm;
  overflow: hidden;
  color: #eef5fc;
  background:
    radial-gradient(70% 60% at 100% 0%, rgba(52, 130, 210, 0.28), transparent 65%),
    radial-gradient(50% 45% at 0% 100%, rgba(17, 78, 135, 0.35), transparent 70%),
    #071629;
  page-break-after: always;
}
.cover .eyebrow {
  font-size: 8pt;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: #84b6e2;
}
.cover h1 {
  margin: 10mm 0 3mm;
  font-size: 34pt;
  line-height: 1.02;
  letter-spacing: -0.02em;
  color: #ffffff;
}
.cover .cover-sub {
  margin: 0;
  font-size: 15pt;
  line-height: 1.25;
  color: #b9d5ed;
}
.cover .cover-lede {
  max-width: 142mm;
  margin: 12mm 0 0;
  font-size: 10.8pt;
  line-height: 1.55;
  color: #c9dcee;
}
.cover-meta {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8mm;
  margin-top: 18mm;
  padding-top: 6mm;
  border-top: 1px solid rgba(180, 213, 241, 0.25);
}
.cover-meta span {
  display: block;
  font-size: 7.4pt;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #7fa9d0;
}
.cover-meta strong {
  display: block;
  margin-top: 2mm;
  font-size: 10.6pt;
  font-weight: 600;
  color: #ffffff;
}
.cover-note {
  position: absolute;
  right: 20mm;
  bottom: 16mm;
  left: 20mm;
  padding-top: 4mm;
  border-top: 1px solid rgba(180, 213, 241, 0.2);
  font-size: 8.2pt;
  line-height: 1.5;
  color: #95b5d1;
}
.toc {
  padding-top: 2mm;
  page-break-after: always;
}
.toc-head {
  display: flex;
  justify-content: space-between;
  padding-bottom: 3mm;
  border-bottom: 1px solid var(--line);
  font-size: 7.6pt;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--muted);
}
.toc h2 {
  margin: 7mm 0 4mm;
  font-size: 22pt;
  line-height: 1.1;
  letter-spacing: -0.02em;
  color: var(--brand-deep);
}
.toc ul { margin: 0; padding: 0; list-style: none; }
.toc li { border-bottom: 1px solid #e7edf4; }
.toc a { color: var(--ink); }
.toc .toc-h2 a {
  display: block;
  padding: 1.9mm 0;
  font-size: 10.2pt;
  font-weight: 600;
}
.toc .toc-h3 { border-bottom: 0; }
.toc .toc-h3 a {
  display: block;
  padding: 0.9mm 0 0.9mm 7mm;
  font-size: 9.1pt;
  color: var(--muted);
}
.toc-note {
  margin-top: 6mm;
  font-size: 8.3pt;
  color: var(--muted);
}
.content h2 {
  margin: 6mm 0 3mm;
  padding-bottom: 2mm;
  border-bottom: 1px solid var(--line);
  font-size: 17pt;
  line-height: 1.2;
  letter-spacing: -0.01em;
  color: var(--brand-deep);
  page-break-after: avoid;
}
.content h3 {
  margin: 5mm 0 2mm;
  font-size: 12.2pt;
  line-height: 1.25;
  color: #123a62;
  page-break-after: avoid;
}
.content p { margin: 0 0 2.9mm; orphans: 3; widows: 3; }
.content ul, .content ol { margin: 0 0 3.6mm 4.5mm; padding-left: 4mm; }
.content li { margin-bottom: 1.05mm; }
.content strong { color: var(--brand-deep); }
.content code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 8.7pt;
  padding: 0.08em 0.32em;
  border: 1px solid #dfe8f2;
  border-radius: 3px;
  background: #eef3f8;
  overflow-wrap: anywhere;
}
.content pre {
  margin: 0 0 4mm;
  padding: 3mm;
  border: 1px solid #dfe8f2;
  border-left: 3px solid var(--brand);
  border-radius: 4px;
  background: #f6f9fc;
  font-size: 8.3pt;
  line-height: 1.45;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  page-break-inside: avoid;
}
.content pre code { padding: 0; border: 0; background: none; font-size: inherit; }
.table-wrap { margin: 2mm 0 5mm; }
table { width: 100%; border-collapse: collapse; font-size: 8.6pt; line-height: 1.4; }
thead { display: table-header-group; }
th {
  padding: 1.8mm 2mm;
  border: 1px solid #cfdbea;
  background: #eef4fb;
  color: var(--brand-deep);
  font-weight: 700;
  text-align: left;
  vertical-align: top;
}
td {
  padding: 1.8mm 2mm;
  border: 1px solid #dbe4ee;
  vertical-align: top;
}
tr { page-break-inside: avoid; }
tbody tr:nth-child(even) { background: #f8fafc; }
"""

html = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Bhayushki Bachelani — Project Record</title>
<meta name="author" content="Bhayushki Bachelani">
<meta name="description" content="Project record and deployment preparation for the Bhayushki Bachelani blog.">
<style>{css}</style>
</head>
<body>
<section class="cover">
  <div class="eyebrow">Project record · {last_updated}</div>
  <h1>Bhayushki Bachelani</h1>
  <p class="cover-sub">Blog project record and deployment preparation</p>
  <p class="cover-lede">A printable record for students, new developers and future maintenance. It covers the architecture, content, accounts, security, tests, known risks and the 2027 deployment plan.</p>
  <div class="cover-meta">
    <div><span>Source</span><strong>DOCUMENTATION.md</strong></div>
    <div><span>State</span><strong>Not deployed</strong></div>
    <div><span>Next</span><strong>2027 deployment</strong></div>
  </div>
  <p class="cover-note">Printable snapshot generated on {last_updated}. The Markdown file is the source of truth. No tokens, passwords or personal email addresses are in this record.</p>
</section>
<section class="toc">
  <div class="toc-head"><span>Navigation</span><span>Project record</span></div>
  <h2>Contents</h2>
  <ul>{toc_html}</ul>
  <p class="toc-note">Section numbers match DOCUMENTATION.md. Page numbers are in the footer.</p>
</section>
<main class="content">
{''.join(blocks)}
</main>
</body>
</html>
"""

OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(html, encoding="utf-8")
print(f"title: {title}")
print(f"headings: {len(toc)}")
print(f"html bytes: {len(html.encode('utf-8'))}")
print(f"wrote {OUT}")
