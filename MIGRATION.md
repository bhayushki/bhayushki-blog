# Migrating bhayushki.wordpress.com to this site

The blog is now this site. All 27 WordPress posts are imported, with their
titles, dates, text, images, tags and topics. The admin desk is real: posts,
accounts and sessions live in a Cloudflare D1 database, not in one browser.

## What moved

| WordPress | Here |
| --- | --- |
| 27 posts | `src/wordpress.ts` and the `posts` table in D1 |
| Text, bold, italics, links | Article blocks (same words) |
| Images (13 files) | `public/uploads/…` on this site |
| PDFs (11 files, about 547 MB) | Free file host (GitHub Releases), served from `/files/pdfs/…` |
| Categories: Blog, Islam, Motivation, School, Books | Topics with the same names |
| Tags | Tag pages (`/tags/…`) |
| Old permalinks `/2026/10/27/slug/` | 301 redirect to `/blog/slug` |
| Author | Bhayushki Bachelani |

"Uncategorized" became "Blog". The old About page was the WordPress sample
text, so it was not imported.

## Where the content lives

Three copies, on purpose:

1. **`src/wordpress.ts`** is the archive bundled with the site. It is the
   fallback when no database is connected, and the seed data for a new one.
2. **D1** is the live copy. The Worker creates its tables and seeds the
   archive on the first request. After that, edits in `/admin` change D1 and
   add a GitHub commit.
3. **GitHub** is the public archive. Every publish writes the post entry, the
   index and any uploaded images to `content/` in the repository.

`scripts/import-wordpress.py` rebuilds both `src/wordpress.ts` and
`migrations/0002_seed.sql` from the WordPress.com public API. It is safe to
re-run: existing images are skipped, and the SQL never overwrites a post.
Re-running it does **not** update posts already in D1.

## Local development

```bash
bun install
bun run dev
```

Open http://localhost:3000. The local D1 database is created and seeded on the
first request. `bun run typecheck` and `bun run build` check the site.

Local data lives in `.wrangler/state`. To start the desk from scratch:

```bash
rm -rf .wrangler/state/v3/d1
```

## Admin accounts

Five fixed slots:

| Slot | Username | Email |
| --- | --- | --- |
| 1 (owner) | Admin | `owner@example.invalid` (change it in Team) |
| 2 | Admin 2 | to be assigned |
| 3 | Admin 3 | to be assigned |
| 4 | Admin 4 | to be assigned |
| 5 | Admin 5 | to be assigned |

The repository does not contain a personal email address. The owner address
starts as `owner@example.invalid`; after the first sign-in, open the Team tab
and set a real address.

The first visit to `/admin` sets the owner password. After that, an admin can
set an email, a username and a password for slots 2–5 in the Team tab. All five
accounts have the same rights: publish, edit, delete, manage the team.

The Python owner console (`scripts/owner_chat.py`) is stricter: team, publish,
delete and deploy stop unless the account has the owner role. The five web
admins keep the site's normal publishing rights.

Passwords use PBKDF2-SHA-256 with a random salt. Only a hash is stored. A
session is an HttpOnly cookie that lasts 30 days.

## Deployment status

The site is live at https://bhayushki.dpdns.org. The remote D1 database already exists and holds the
27 posts. Do not create the database or reseed it. The domain zone is active in
Cloudflare, but no Worker is attached to it yet. The full, ordered runbook is
[DEPLOYMENT.md](DEPLOYMENT.md).

The first deploy goes to the `workers.dev` address. Set the owner password
there before you attach `bhayushki.dpdns.org`. The setup page is open until the
password is set.

`bunx wrangler deploy` prints the live URL. Publishing also needs the
`GITHUB_TOKEN` Worker secret. The old WordPress site can stay until the new
domain is checked.

### If the database is not connected

The site still works: it serves `src/wordpress.ts`, RSS, the sitemap and share
cards. `/admin` shows "The database is not connected" instead of the sign-in
form. To fix it, create the D1 database and set `database_id` in
`wrangler.jsonc`. The production database already exists; do not create it
again. This step is for a new deployment only.

## PDFs: a free file host

The 11 PDFs (about 547 MB together) are too big for D1 and for the free
Workers upload limit. They go on a free file host with public links. GitHub
Releases fits: no card, under 2 GiB per file, no total size or bandwidth limit.

The posts link to `/files/pdfs/<name>` on this site. The Worker redirects that
path to the release in the `PDF_BASE` variable in `wrangler.jsonc`:

```jsonc
"vars": { "PDF_BASE": "https://github.com/bhayushki/bhayushki-blog/releases/download/pdfs" }
```

The PDFs are release assets in the public repository
`bhayushki/bhayushki-blog`, under the tag `pdfs`. Git cannot hold them: it
blocks files over 100 MB, and the largest PDF is about 453 MB. The local copies
are in `tmp/pdfs/` (not in git).

## GitHub archive

The 27 imported posts are already archived in commit `54f192e`. Publishing
writes one commit to `bhayushki/bhayushki-blog` with the post entry
(`content/posts/<slug>.json`), the index (`content/index.json`) and any
uploaded images (`content/media/<id>.<ext>`). Existing imported images stay in
`public/uploads`; the PDFs stay in the `pdfs` release. The post entry lists the
PDF links in `files`.

Set `GITHUB_TOKEN` as a Worker secret before you publish. It needs Contents:
Read and write on the repository. Publishing stops with an error if the secret
is missing, so a post is never saved without its GitHub copy. For local
publishing, copy `.dev.vars.example` to `.dev.vars` (ignored by git) and add
the token.

## Images in D1

"Add image" in the editor uploads a JPG, PNG, WebP, GIF or AVIF file and adds
`![description](…)` to the body. "Upload cover" does the same for the cover.

The image is stored in the `media` table in D1 and served from `/media/<id>`
with a one-year cache header. When the post is published, the Worker copies
the image to `content/media/<id>.<ext>` in GitHub and lists it in the post
entry. D1 holds at most 2 MB per row, so the browser redraws any photo larger
than 1.2 MB at 1600 px before upload. The free plan has 500 MB per database;
a few hundred KB per picture leaves room for thousands of images.

## Images

Images were downloaded at 1400 px wide into `public/uploads`. They are part of
the site, not hot-linked, so they keep working after WordPress is gone.

## What still reads static data

- **Authors** and **topics** are in `src/data.ts`.
- **RSS, the sitemap and share cards** read D1 when it is connected.
- **Bookmarks, reading progress and the theme** stay in the reader's browser
  by design.
