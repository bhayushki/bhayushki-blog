# Bhayushki Bachelani

A personal blog: swimming, faith, school and books. Dark-first design with a
blue-to-black backdrop, a searchable archive and an admin desk for publishing.

The 27 posts come from `bhayushki.wordpress.com`. See [MIGRATION.md](MIGRATION.md)
for what moved, how to run it, and how to deploy it with Cloudflare D1.

## Stack

- React 19, React Router, Vite, Tailwind CSS 4
- Hono in a Cloudflare Worker (`src/worker`)
- D1 for posts, admins and sessions
- Images uploaded in the editor are stored in D1 (`/media/…`)
- Content is typed data (`src/data.ts`, `src/wordpress.ts`), not MDX

## Commands

```bash
bun install
bun run dev        # http://localhost:3000
bun run typecheck
bun run build
bun run db:create  # create the production D1 database (needs wrangler login)
bun run db:seed    # apply the schema and seed locally
```

PDFs live in GitHub Releases; set `PDF_BASE` in `wrangler.jsonc` to the
release folder. Editor images are stored in D1 and need no extra service.

## Layout

- `src/data.ts` — site identity, topics, authors, blocks and query helpers
- `src/wordpress.ts` — the imported archive (generated)
- `src/pages` — home, blog, article, topic, tag, author, saved, admin
- `src/components` — cards, covers, article blocks, navigation, dialogs
- `src/worker` — posts API, image upload, RSS, sitemap, share cards
- `migrations` — D1 schema and seed data
- `scripts/import-wordpress.py` — rebuilds the archive from WordPress

## Open source

The code is open source under the [MIT license](LICENSE). The repository is
[github.com/bhayushki/bhayushki-blog](https://github.com/bhayushki/bhayushki-blog).
The PDFs are release assets in that repository, not git files: git blocks
files over 100 MB, and the largest PDF is 452 MB.
