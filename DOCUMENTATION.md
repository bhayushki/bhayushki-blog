# Bhayushki Bachelani — project record

Last updated: 2026-12-11

**Status:** The site runs locally and the main paths are tested. It is **not deployed**. The deployment is prepared and the custom domain is in `wrangler.jsonc`, but no production change has been made.

**Printable copy:** [DOCUMENTATION.pdf](DOCUMENTATION.pdf) is a snapshot generated from this file on 2026-12-10. This Markdown file is the source of truth. Regenerate the PDF after an update (section 7).

Related documents: [README.md](README.md), [MIGRATION.md](MIGRATION.md), [DEPLOYMENT.md](DEPLOYMENT.md).

## 1. Goal and rules

Move `https://bhayushki.wordpress.com/` to a dark personal blog and keep the content. The project must stay free, with no card and no paid tier. The code is open source on GitHub. The new domain is `bhayushki.dpdns.org`. Zoho Mail is planned later for five free inboxes. The owner console is owner-only. The target deploy date is the start of 2027.

## 2. Current state

| Area | State on 2026-12-10 |
| --- | --- |
| Public site | Not deployed. No Worker serves the domain yet. |
| Local site | Works on `http://localhost:3000` with 27 posts. |
| Domain | `bhayushki.dpdns.org` is a Cloudflare zone. Nameservers are `arvind.ns.cloudflare.com` and `chan.ns.cloudflare.com`. There is no A or AAAA record yet. |
| Code | Public repository `bhayushki/bhayushki-blog`, MIT, branch `main`. The console, preflight, docs and build fix are committed on `main`. |
| Hosting | Cloudflare Workers and D1 are configured. The first Worker deploy has not run. |
| Remote D1 | Database `bhayushki-blog` is visible. It holds the 27 posts, five admin slots, 11 PDF links and the media table. It has 0 editor media rows. |
| Local D1 | 27 posts. The local owner setup is open again after testing. |
| GitHub archive | 27 post files and the index in commit `54f192e`. The imported images stay in `public/uploads`. `content/media` is empty. |
| PDFs | 11 PDFs, about 547 MB in total. The largest is about 453 MB. All 11 are release assets in the `pdfs` release. |
| Owner console | `scripts/owner_chat.py` is tested against the local API. It is not an AI model. |
| Build | Typecheck, tests, build and Wrangler dry run pass. The dry run uploads nothing. |
| Preflight | 35 checks pass, 8 warnings, 0 failures. The warnings are expected post-deploy work. |
| Deployment | Not deployed. The custom domain `bhayushki.dpdns.org` is in `wrangler.jsonc` but is not attached. The production owner password and the Worker `GITHUB_TOKEN` secret are still pending. Zoho Mail comes later. |

## 3. Architecture

- **Frontend:** React 19, React Router, Vite 8 and Tailwind CSS 4.
- **Backend:** Hono in a Cloudflare Worker (`src/worker`).
- **Data:** Cloudflare D1 for posts, five admin accounts and sessions.
- **Files:** The Worker serves the built assets. Editor images are stored in D1 and served from `/media/…`.
- **Archive:** Every publish writes the post and index to GitHub. Uploaded images are copied to `content/media/`.
- **PDFs:** The 11 PDFs live in the public GitHub release `pdfs`. The Worker redirects `/files/pdfs/<name>` to the release through `PDF_BASE`.
- **Domain:** Cloudflare manages DNS and the future Worker custom domain.

### Publish flow

1. The owner or an admin publishes from `/admin`.
2. The Worker validates the post.
3. The Worker writes one atomic GitHub commit with the post, the index and any uploaded images.
4. Only after GitHub succeeds does the Worker save the post to D1.
5. If GitHub is not connected or the commit fails, the publish stops and D1 does not change.

This is the fail-closed rule. It keeps the live copy and the public archive together.

### Fallback

If D1 is not connected, the site serves the bundled archive in `src/wordpress.ts`. RSS, the sitemap and share cards also have static fallbacks.

## 4. Content

- 27 WordPress posts were imported with titles, dates, text, images, tags and topics.
- 13 images are in `public/uploads` (about 2.7 MB) and are tracked by git.
- The imported images remain in `public/uploads`; they are not copied into `content/media`.
- 11 PDF links are in the posts. The source PDFs are in `tmp/pdfs`, which is not tracked. The folder also has 11 small upload metadata JSON files. The PDFs total about 547 MB.
- The GitHub release has 11 PDF assets.
- Categories are Blog, Islam, Motivation, School and Books. Tag pages exist for the imported tags.
- Old WordPress permalinks redirect to `/blog/<slug>`.
- The WordPress sample About page was not imported. The WordPress site can stay online until the new domain is checked.
- Content exists in three places on purpose: the bundled archive, D1, and the public GitHub archive. The details are in [MIGRATION.md](MIGRATION.md).

## 5. Storage and data flow

### D1

The schema has `posts`, `admins`, `sessions`, `settings` and `media`. Migrations are in `migrations/`:

- `0001_init.sql` — posts, admins, sessions and settings.
- `0002_seed.sql` — the five admin slots and 27 posts. It uses `ON CONFLICT DO NOTHING`.
- `0003_media.sql` — editor images.

The Worker also creates missing tables and seeds a fresh database on first use. The remote database already holds the data. Do not create or reseed it during deployment.

A private D1 export from 2026-12-10 is in `tmp/backups/bhayushki-blog-2026-12-10.sql` (about 31 KB). The file contains admin rows. It is ignored by git. Keep it private and make a fresh export on the deploy day.

### GitHub

The repository is public. The archive commit `54f192e` holds:

- `content/index.json`
- 27 files in `content/posts/`
- 0 files in `content/media/`

The PDFs are in the `pdfs` release, not in git. The largest PDF is over GitHub’s 100 MB file limit.

### Images

Imported images are served from `public/uploads`. New images from the editor are stored in D1, served from `/media/<id>`, and copied to GitHub on publish. The browser shrinks large photos before upload because a D1 row holds at most 2 MB.

## 6. Accounts, security and privacy

### Admin accounts

Five fixed slots exist. The owner is `Admin`. Slots 2 to 5 are for the people the owner chooses. The owner can set usernames, emails and passwords in the Team tab.

- Passwords use PBKDF2-SHA-256 with a random salt and 60,000 rounds.
- Sessions are HttpOnly cookies and last 30 days.
- Writes require the `x-requested-with: fetch` header.
- The first `/admin` visit sets the owner password. Until it is set, the setup page is open.
- The public seed uses `owner@example.invalid`. The real owner address is stored only in the private remote D1 row. It is not in the repository or this document.
- The public content scan found no personal email address.
- The user interface and public content do not show the private owner address.

### Owner console

`scripts/owner_chat.py` is a Python standard-library console. It calls the site’s Worker API. It is a command console, not an AI model. There is no public Freebuff API to link to.

Commands: `health`, `posts`, `show`, `signin`, `signout`, `whoami`, `team`, `publish`, `delete`, `deploy-check`, `deploy`, `help` and `quit`.

Security:

- `team`, `publish`, `delete` and `deploy` require the owner role.
- The password is typed with `getpass` and is not stored.
- Writes and deploy ask for confirmation.
- `--read-only` blocks publish, delete and deploy.
- `--self-test` checks health and posts. If `OWNER_PASSWORD` is set, it also checks owner sign-in and the team list.
- The console can print admin email addresses after owner sign-in. It is a local owner tool.

The site’s five web admin slots keep their normal rights: publish, edit, delete and manage the team. The stricter owner-only rule applies to the Python console.

### Secrets

- `GITHUB_TOKEN` is a Worker secret. It never goes in a file or chat.
- `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` are deployment environment values. They are not in the repository.
- `.dev.vars` is ignored. Use [.dev.vars.example](.dev.vars.example) for local setup.
- The temporary local owner password used for tests was removed. The local setup is open again.

### Privacy and domain risks

- The DigitalPlat domain contact uses the owner’s personal address. Change it to the planned `owner@bhayushki.dpdns.org` mailbox after Zoho Mail is ready.
- Do not put personal email addresses in posts, public code or public docs.
- The private D1 backup contains admin data. Do not commit it or share it.
- The domain has no A or AAAA record yet. That is expected. The Worker custom domain will create the record and the certificate.
- The domain certificate is on file and ends on 2027-12-10. Renew the domain before that date.

## 7. Build and deployment preparation

### Build

The current build produces:

- Worker bundle: 132.82 kB (36.98 kB gzip), with a 249.70 kB source map.
- Client bundle: 540.62 kB (171.15 kB gzip). Vite warns that this chunk is over 500 kB. This warning existed before this work.
- 36 static asset files.

The Worker source map was a deployment blocker. `scripts/postbuild.mjs` deleted `.map` files while the generated Wrangler config asked to upload source maps. The dry run failed with “Invalid source map path.” The postbuild step now keeps source maps. The build and the no-upload dry run pass.

### Printable copy

`DOCUMENTATION.pdf` is a print of this file. The Markdown file stays the source of truth. To rebuild the PDF:

1. Run `python3 scripts/render-documentation.py`. It uses the Python standard library only and writes `tmp/documentation.html`. The `tmp` folder is not tracked, so the script creates it.
2. Open `tmp/documentation.html` in a browser and choose Print.
3. Use A4 paper with background graphics and headers and footers on. Set the margins to 18 mm top and bottom, and 16 mm left and right.
4. Save the file as `DOCUMENTATION.pdf` in the project root.

The browser prints the page number in the footer. Check the contents page after a large edit; long sections can push it onto a second page.

### Wrangler

`wrangler.jsonc` defines the Worker `blog`, the D1 binding `DB`, the assets binding `ASSETS`, the GitHub and PDF variables, and the custom domain `bhayushki.dpdns.org` as a route. Comment out the `routes` block for the first `workers.dev` deploy, so the owner password is set before the domain is public. The Vite build writes `dist/blog/wrangler.json` and `dist/client`. Wrangler uses the redirected build configuration. The dry run reads 36 asset files and shows the D1 and variable bindings, then exits without uploading.

### Preflight

`bun run deploy:preflight` runs:

- Archive and content checks: 27 posts, 27 files, 13 images, 11 PDFs, 11 PDF links, 0 media.
- Config checks: Worker name, entry, assets, D1, GitHub variables and PDF base.
- Git and privacy checks: no tracked private paths, `.dev.vars` ignored, no personal email in public files.
- Local checks: typecheck, tests, build and Wrangler dry run.
- Read-only remote checks: GitHub repository, push permission, PDF release, Cloudflare token, D1, zone, root DNS, Worker name and custom domain.
- Post-deploy reminders: owner password, Zoho Mail, 36-hour test and Worker secret.

The result on 2026-12-10: **35 passed, 8 warnings, 0 failed**. The warnings are:

1. Custom domain config is present but not attached.
2. Some files are uncommitted.
3. The root domain has no A or AAAA record.
4. The custom domain is not attached.
5. The owner password is not set on the production Worker.
6. Zoho Mail is deferred.
7. The 36-hour soak test was not run.
8. The Worker `GITHUB_TOKEN` secret must be verified after the first deploy.

No deployment ran. `wrangler deploy --dry-run` exits before upload.

On 2026-12-11 the custom domain `bhayushki.dpdns.org` was added to `wrangler.jsonc`. The first warning now reads: "Custom domain config — present; check the ordered rollout".

### Remote checks

- GitHub repository reachable.
- GitHub token can push.
- PDF release has 11 assets.
- Cloudflare token is active.
- Remote D1 `bhayushki-blog` is visible.
- Domain zone `bhayushki.dpdns.org` is active.
- No Worker named `blog` exists yet.
- The custom domain is not attached.
- No root A or AAAA record exists yet.

The preflight proves read access. The actual deploy also needs Workers Scripts edit and D1 edit permission. The token may need an update, or the owner can use `wrangler login` locally. The runbook covers both.

## 8. Test record

| Date | Check | Result |
| --- | --- | --- |
| 2026-12-10 | Python compile | Pass |
| 2026-12-10 | Owner console self-test | API ok, D1 yes, 27 posts, owner sign-in, 5 team slots |
| 2026-12-10 | Console read-only guard | Publish, delete and deploy blocked |
| 2026-12-10 | Console unsigned write guard | Owner check stops writes |
| 2026-12-10 | Local fail-closed publish | HTTP 503 without `GITHUB_TOKEN`; post count stayed 27 |
| 2026-12-10 | Typecheck | Pass |
| 2026-12-10 | Tests | 11 pass, 1 skip, 0 fail |
| 2026-12-10 | Build | Pass; existing large-chunk warning |
| 2026-12-10 | Wrangler dry run | Pass after the source map fix; no upload |
| 2026-12-10 | Deployment preflight | 35 pass, 8 warnings, 0 fail |
| 2026-12-10 | Local D1 backup | 31 KB private export |
| 2026-12-10 | Browser routes | 9 routes checked; 8 returned 200; unknown route returned 404 |
| 2026-12-10 | Console errors | No page errors; only the expected 404 document entry |
| 2026-12-10 | Desktop and mobile layout | No horizontal overflow at 1440 or 390 |
| 2026-12-10 | Client navigation | Home to blog to home; no errors |
| 2026-12-10 | Search | Ctrl+K, `/` and the button open the search; result found; Escape closes |
| 2026-12-10 | Theme switch | Dark to light and back |
| 2026-12-10 | Mobile menu | Opens, has 7 links, closes with Escape |
| 2026-12-10 | Reading progress | 0 to 0.58 to 1 on the article |
| 2026-12-10 | Scroll reveal | Opacity reaches 1 |
| 2026-12-10 | Reduced motion | Opacity 1, transform none, drift 0.01 ms, scroll auto, search opens |
| 2026-12-10 | Visual check | Desktop home and full mobile blog screenshots reviewed |
| Earlier | Live GitHub binary test | 1x1 PNG committed to a temp branch, read back byte-identical, branch deleted |

### Not tested

- A literal 36-hour soak test. The environment limits commands to five minutes, and work is turn-based. The checks above are a focused pass, not a soak test.
- A real production deploy.
- A live publish with a GitHub token in this pass. The earlier binary test covers the GitHub path; the local fail-closed path is tested.
- The production owner password.
- Zoho Mail.
- Full use of all five admin accounts.
- Load and stress behavior.
- A frame-rate profile. The motion code uses the existing eased 0.22 to 0.9 second transitions. Reduced motion was checked. No frames-per-second measurement was made.

## 9. Costs and limits

Everything is on a free tier and no card is used.

- Cloudflare Workers free plan.
- Cloudflare D1 free plan: 500 MB per database and 2 MB per row.
- GitHub free public repository, archive and release.
- DigitalPlat free domain.
- Zoho Mail free plan for five inboxes, planned after deployment.

No R2 bucket is used. The PDFs are release assets because the largest is over GitHub’s 100 MB git file limit.

## 10. Known gaps and risks

1. The site is not deployed. The custom domain is in the config, but it is not attached and does not serve a Worker.
2. The owner password setup page will be public on the first live Worker. Deploy to `workers.dev` first, set the password, then attach the custom domain.
3. The Worker `GITHUB_TOKEN` secret is not set. Publish and delete will return 503 until it is set.
4. The Cloudflare token’s write permissions are not tested. The preflight proves read access only.
5. The root domain has no DNS address. The custom domain attach creates it.
6. The domain contact uses the owner’s personal address. Change it after Zoho Mail is ready.
7. The printable PDF is a snapshot from 2026-12-10. Rebuild it after a change to this file (section 7).
8. The private D1 backup contains admin data. Keep it out of git and chat.
9. The 36-hour test was not run. A shorter soak test is still useful before launch.
10. There is no live user acceptance test with a real new post and a real image. The first real publish will be the production test.

## 11. Next steps

1. Check that the working tree is clean and `main` matches this record.
2. Run `bun run deploy:preflight` again after the commit.
3. On the 2027 deploy date, make a fresh D1 export.
4. Deploy to the `workers.dev` address only. Comment out the `routes` block first; a plain deploy attaches the custom domain.
5. Set the owner password immediately.
6. Set the Worker `GITHUB_TOKEN` secret.
7. Run the owner console health, posts, team and self-test checks.
8. Attach `bhayushki.dpdns.org` after the owner account is locked.
9. Repeat the public route, API, RSS, sitemap, admin and motion checks.
10. Set up Zoho Mail and change the domain contact address.
11. Run a longer soak test if the owner wants one.

## 12. File map

- [README.md](README.md) — overview and commands.
- [MIGRATION.md](MIGRATION.md) — content migration detail.
- [DEPLOYMENT.md](DEPLOYMENT.md) — ordered deployment runbook.
- `src/` — React site and Worker.
- `src/worker/` — API, D1 access, GitHub archive, RSS, sitemap and media.
- `content/` — 27 archived posts and the index.
- `public/uploads/` — 13 imported images.
- `migrations/` — D1 schema, seed and media.
- `tests/` — API, GitHub and live binary tests.
- `scripts/owner_chat.py` — owner-only console.
- `scripts/deploy-preflight.mjs` — read-only deployment checks.
- `scripts/render-documentation.py` — builds the printable HTML for `DOCUMENTATION.pdf`.
- `wrangler.jsonc` — Worker, D1 and variable config.
