# Bhayushki Bachelani

A personal blog: swimming, faith, school and books. Dark-first design with a
blue-to-black backdrop, a searchable archive and an admin desk for publishing.

The 27 posts come from `bhayushki.wordpress.com`. See [MIGRATION.md](MIGRATION.md)
for what moved. The site is live at https://bhayushki.dpdns.org since
2026-12-11: [DOCUMENTATION.md](DOCUMENTATION.md) records the current state and
[DEPLOYMENT.md](DEPLOYMENT.md) is the launch and rollback runbook.

## Stack

- React 19, React Router, Vite, Tailwind CSS 4
- Hono in a Cloudflare Worker (`src/worker`)
- D1 for posts, admins and sessions
- GitHub archive for every published post and its uploaded images
- Images uploaded in the editor are stored in D1 (`/media/…`) and copied to GitHub on publish
- Content is typed data (`src/data.ts`, `src/wordpress.ts`), not MDX

## Commands

```bash
bun install
bun run dev        # http://localhost:3000
bun run typecheck
bun run build
bun run db:seed    # apply the schema and seed locally
bun run github:export  # copy D1 to GitHub (CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, GITHUB_TOKEN)
bun run deploy:preflight  # read-only deployment checks; no deploy
bun run deploy:dry-run    # build and Wrangler dry run; no upload
```

The production D1 database already exists. Do not run `bun run db:create` again.

PDFs live in GitHub Releases; set `PDF_BASE` in `wrangler.jsonc` to the
release folder. Editor images are stored in D1 and copied to GitHub when the
post is published.

## GitHub archive

A publish writes one atomic commit to `bhayushki/bhayushki-blog`:

- `content/posts/<slug>.json` — the post entry
- `content/index.json` — the post list
- `content/media/<id>.<ext>` — images uploaded in the editor

The live site still reads D1, so it updates at once. If the GitHub commit
fails, the publish fails and D1 is not changed; the editor shows the error.

Set the token as a Worker secret before publishing:

```bash
bunx wrangler secret put GITHUB_TOKEN
```

The token needs **Contents: Read and write** on the repository. The owner,
repository and branch are in `wrangler.jsonc`. Publishing needs the secret:
without it, the editor stops with an error and D1 is not changed. For local
publishing, copy `.dev.vars.example` to `.dev.vars` (ignored by git) and add the
token. Do not commit `.dev.vars`.

PDFs stay in the `pdfs` release because git blocks files over 100 MB. The post
entry lists their release links in `files`.

## Owner console

`scripts/owner_chat.py` is a small owner-only console for the live API. It uses
the Python standard library only. It is a command console, not an AI model: it
calls this site's Worker API.

```bash
python3 scripts/owner_chat.py --base-url http://localhost:3000
python3 scripts/owner_chat.py --base-url https://bhayushki.dpdns.org
```

Type `signin` and the owner username and password. The password is typed
without echo and is not saved. `team`, `publish`, `delete` and `deploy` stop
unless the signed-in account has the owner role. `publish`, `delete` and
`deploy` ask for confirmation, and `--read-only` blocks all three.

| Command | What it does |
| --- | --- |
| `health` | check the API, D1 and GitHub |
| `posts [n]` | list posts |
| `show <slug>` | show one post |
| `signin` / `signout` | start or end the owner session |
| `whoami` | show the current session |
| `team` | list the five admin slots (owner only) |
| `publish <file.json>` | create or update a post from a JSON entry (owner only) |
| `delete <slug>` | delete a post (owner only) |
| `deploy-check` | check health and print the deploy steps |
| `deploy` | run `bunx wrangler deploy` (owner only) |
| `quit` | leave |

`publish` accepts a post object, or a file shaped like `{"post": {...}}`. The
file must have a `title` and a `slug`. The deploy command runs from the project
folder and needs the Cloudflare credentials that `wrangler` already uses.

For a non-interactive check, set `OWNER_PASSWORD` (and optionally
`OWNER_USERNAME`) in the environment:

```bash
OWNER_PASSWORD=... python3 scripts/owner_chat.py --self-test
```

The self-test checks health and posts, then signs in, reads the team list and
signs out. Do not commit the password.

## Layout

- `src/data.ts` — site identity, topics, authors, blocks and query helpers
- `src/wordpress.ts` — the imported archive (generated)
- `src/pages` — home, blog, article, topic, tag, author, saved, admin
- `src/components` — cards, covers, article blocks, navigation, dialogs
- `src/worker` — posts API, image upload, GitHub archive, RSS, sitemap, share cards
- `migrations` — D1 schema and seed data
- `scripts/import-wordpress.py` — rebuilds the archive from WordPress
- `scripts/owner_chat.py` — owner-only console for health, posts, team and deploy
- `scripts/deploy-preflight.mjs` — read-only deployment checks

## Open source

The code is open source under the [MIT license](LICENSE). The repository is
[github.com/bhayushki/bhayushki-blog](https://github.com/bhayushki/bhayushki-blog).
The PDFs are release assets in that repository, not git files: git blocks
files over 100 MB, and the largest PDF is about 453 MB.

## Project documents

- [DOCUMENTATION.md](DOCUMENTATION.md) — project record, tests and current state
- [DEPLOYMENT.md](DEPLOYMENT.md) — launch and rollback runbook
- [MIGRATION.md](MIGRATION.md) — content migration detail
