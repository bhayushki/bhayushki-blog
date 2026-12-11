# Bhayushki Bachelani — project record

Last updated: 2026-12-11

**Status:** The site is **live** at https://bhayushki.dpdns.org since 2026-12-11. The Worker `blog` serves it, the custom domain is attached, HTTPS works and the owner password is set. The live Worker version is `fa0bfcad`. The printable PDF is still the 2026-12-10 snapshot.

**Printable copy:** [DOCUMENTATION.pdf](DOCUMENTATION.pdf) is a snapshot generated from this file on 2026-12-10. This Markdown file is the source of truth. Regenerate the PDF after an update (section 7).

**Recent work:** Every change and check after the 2026-12-10 snapshot is recorded in [Pre-flight/README.md](Pre-flight/README.md). The full record is [Pre-flight/PRE_FLIGHT_DOCUMENTATION.md](Pre-flight/PRE_FLIGHT_DOCUMENTATION.md).

Related documents: [README.md](README.md), [MIGRATION.md](MIGRATION.md), [DEPLOYMENT.md](DEPLOYMENT.md). Deployment records: [Deployment/DEPLOY_DOCUMENTATION.md](Deployment/DEPLOY_DOCUMENTATION.md).

## 1. Goal and rules

Move `https://bhayushki.wordpress.com/` to a dark personal blog and keep the content. The project must stay free, with no card and no paid tier. The code is open source on GitHub. The new domain is `bhayushki.dpdns.org`. Zoho Mail is planned for mid-March 2027 for five free inboxes. The owner console is owner-only. The site went live on 2026-12-11.

## 2. Current state

| Area | State on 2026-12-10 |
| --- | --- |
| Public site | Live at https://bhayushki.dpdns.org since 2026-12-11. The Worker `blog` serves it. |
| Local site | Works on `http://localhost:3000` with 27 posts. |
| Domain | `bhayushki.dpdns.org` is a Cloudflare zone. Nameservers are `arvind.ns.cloudflare.com` and `chan.ns.cloudflare.com`. The custom domain is attached to the Worker. The root A/AAAA record exists and the certificate is issued. Yearly registration proof goes in `Domain-Certificates/`. The 2026 certificate is public at `/certificates/domain-certificate.pdf`. |
| Code | Public repository `bhayushki/bhayushki-blog`, MIT, branch `main`. The console, preflight, docs and build fix are committed on `main`. |
| Hosting | Cloudflare Workers and D1. The first deploy ran on 2026-12-11. The custom domain and `https://blog.bhayushki.workers.dev` both serve the Worker. |
| Remote D1 | Database `bhayushki-blog` is visible. It holds the 27 posts, five admin slots, 11 PDF links and the media table. It has 0 editor media rows. |
| Local D1 | 27 posts. The local owner setup is open again after testing. |
| GitHub archive | 27 post files and the index in commit `54f192e`. The imported images stay in `public/uploads`. `content/media` is empty. |
| PDFs | 11 PDFs, about 547 MB in total. The largest is about 453 MB. All 11 are release assets in the `pdfs` release. |
| Owner console | `scripts/owner_chat.py` is tested against the local API. It is not an AI model. |
| Build | Typecheck, tests, build and Wrangler dry run pass. The dry run uploads nothing. |
| Preflight | 37 checks pass, 5 warnings, 0 failures after the launch. The warnings are reminders that the preflight is a pre-deploy tool. |
| Deployment | Live since 2026-12-11. The owner password is set, the custom domain is attached and the `GITHUB_TOKEN` secret is set. Zoho Mail is planned for mid-March 2027. |

## 3. Architecture

- **Frontend:** React 19, React Router, Vite 8 and Tailwind CSS 4.
- **Backend:** Hono in a Cloudflare Worker (`src/worker`).
- **Data:** Cloudflare D1 for posts, five admin accounts and sessions.
- **Files:** The Worker serves the built assets. Editor images are stored in D1 and served from `/media/…`.
- **Archive:** Every publish writes the post and index to GitHub. Uploaded images are copied to `content/media/`.
- **PDFs:** The 11 PDFs live in the public GitHub release `pdfs`. The Worker redirects `/files/pdfs/<name>` to the release through `PDF_BASE`.
- **Domain:** Cloudflare manages DNS. `bhayushki.dpdns.org` is attached to the Worker as a custom domain.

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
- Sessions are HttpOnly cookies and last 30 days. A password change ends the other sessions for that account; the session that made a self-edit stays signed in.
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

The site’s admin slots can publish, edit and delete posts. Only the owner can see or edit the other slots. The same owner-only rule applies to the Python console.

### Secrets

- `GITHUB_TOKEN` is a Worker secret. It never goes in a file or chat.
- `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` are deployment environment values. They are not in the repository.
- `.dev.vars` is ignored. Use [.dev.vars.example](.dev.vars.example) for local setup.
- The temporary local owner password used for tests was removed. The local setup is open again.

### Privacy and domain risks

- The DigitalPlat domain contact uses the owner’s personal address. Change it to the planned `owner@bhayushki.dpdns.org` mailbox after Zoho Mail is ready in mid-March 2027.
- Do not put personal email addresses in posts, public code or public docs.
- The private D1 backup contains admin data. Do not commit it or share it.
- The domain has a root A/AAAA record, made by the custom domain attach. The certificate is issued.
- The domain certificate is on file and ends on 2027-12-10. Renew the domain before that date.

## 7. Build and deployment preparation

### Build

The current build produces:

- Worker bundle: 132.82 kB (36.98 kB gzip), with a 249.70 kB source map.
- Client bundle: 540.88 kB (171.25 kB gzip). Vite warns that this chunk is over 500 kB. This warning existed before this work.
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

`wrangler.jsonc` defines the Worker `blog`, the D1 binding `DB`, the assets binding `ASSETS`, the GitHub and PDF variables, and the custom domain `bhayushki.dpdns.org` as a route. It sets `preview_urls` to false, so a deploy makes no public preview address for each version. Comment out the `routes` block for the first `workers.dev` deploy, so the owner password is set before the domain is public. The Vite build writes `dist/blog/wrangler.json` and `dist/client`. Wrangler uses the redirected build configuration. The dry run reads 36 asset files and shows the D1 and variable bindings, then exits without uploading.

### Preflight

`bun run deploy:preflight` runs:

- Archive and content checks: 27 posts, 27 files, 13 images, 11 PDFs, 11 PDF links, 0 media.
- Config checks: Worker name, entry, assets, D1, GitHub variables and PDF base.
- Git and privacy checks: no tracked private paths, `.dev.vars` ignored, no personal email in public files.
- Local checks: typecheck, tests, build and Wrangler dry run.
- Read-only remote checks: GitHub repository, push permission, PDF release, Cloudflare token, D1, zone, root DNS, Worker name and custom domain.
- Post-deploy reminders: Zoho Mail and Worker secret. The owner password is a real check: the preflight reads the admins table.

The result on 2026-12-10, before the launch: **35 passed, 8 warnings, 0 failed**. The warnings were:

1. The custom domain was in the config but not attached.
2. Some files are uncommitted.
3. The root domain had no A or AAAA record.
4. The custom domain was not attached.
5. The owner password is not set on the production Worker.
6. Zoho Mail is deferred to mid-March 2027.
7. The 36-hour soak test was not run. The project does not plan to run it; DEPLOYMENT.md section 15 keeps the advice for other developers.
8. The Worker `GITHUB_TOKEN` secret must be verified after the first deploy.

No deployment ran. `wrangler deploy --dry-run` exits before upload.

On 2026-12-11 the custom domain `bhayushki.dpdns.org` was added to `wrangler.jsonc`. The first warning then read: "Custom domain config — present; check the ordered rollout".

After the launch on 2026-12-11, the same command gives **37 passed, 5 warnings, 0 failed**. The root DNS check now passes, and the owner password check reads the admins table and passes. The five warnings are reminders: the domain config note, the Worker already exists, the domain is already attached, Zoho Mail and the secret check.

### Remote checks

- GitHub repository reachable.
- GitHub token can push.
- PDF release has 11 assets.
- Cloudflare token is active.
- Remote D1 `bhayushki-blog` is visible.
- Domain zone `bhayushki.dpdns.org` is active.
- Worker `blog` exists. The deploy ran on 2026-12-11.
- The custom domain is attached to `blog`.
- The root A/AAAA record exists.

The preflight proves read access. The deploy on 2026-12-11 proved write access for Workers Scripts, D1 and the custom domain.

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
| 2026-12-11 | First Worker deploy | `blog` deployed; 129.71 KiB upload; 27 asset files |
| 2026-12-11 | Owner password | Set on the live site; `/admin` shows the sign-in form |
| 2026-12-11 | Custom domain | `bhayushki.dpdns.org` attached; root A/AAAA record; certificate issued; HTTPS valid |
| 2026-12-11 | Domain pages | `/`, `/blog`, an article, `/topics/islam`, `/tags/physics`, `/authors/bhayushki`, `/saved`, `/admin`, `/rss.xml` and `/sitemap.xml` return 200; `/nope` returns 404 |
| 2026-12-11 | Old permalink | `/2026/10/27/the-known-method-of-achieving-nuclear-fusion/` redirects to `/blog/the-known-method-of-achieving-nuclear-fusion` |
| 2026-12-11 | PDF link | `/files/pdfs/wasilatu-shafi.pdf` returns 302 to the GitHub release |
| 2026-12-11 | Health | `{"ok":true,"db":true,"github":true}` on the domain |
| 2026-12-11 | Deployment preflight | 36 pass, 7 warnings, 0 fail |
| 2026-12-11 | Owner password check | The preflight reads the remote admins table with a SELECT; PASS, setup page closed |
| 2026-12-11 | Owner-only team | Admin 2 read `/api/team`: 403. Admin 2 edited the owner: 403. Admin 2 edited self: 200, no list. Owner read the team: 200, 5 rows |
| 2026-12-11 | Public admin links | Removed from the footer. `/admin` is not in the sitemap |
| 2026-12-11 | workers.dev deploy | Version `2c59296a`; `/`, `/blog`, `/admin` and `/api/health` return 200; `/api/team` 401 without a session; no footer admin link |
| 2026-12-11 | Account panel | A non-owner sees Posts and Account only; profile and password changes work; sign-in with the new password works |
| 2026-12-11 | Admin API tests | `tests/admin.test.ts`: owner-only team and edit rules, self-edit, and session cleanup after a password change all pass |
| 2026-12-11 | Live deploy `4ffb2204` | A non-owner sees the Account tab; a password change keeps the current session and ends another; version preview addresses return 404 |
| 2026-12-11 | Live deploy `fa0bfcad` | Both addresses return 200; a non-owner gets 403 from `/api/team`; the Team tab is hidden; preview addresses return 404 |
| 2026-12-11 | Domain certificate | 2026 certificate added to `Domain-Certificates/`; public at `/certificates/domain-certificate.pdf`; footer link added |
| 2026-12-11 | Bot challenge | Non-browser requests from a data-centre address get the Cloudflare challenge (403); browsers load the site |
| Earlier | Live GitHub binary test | 1x1 PNG committed to a temp branch, read back byte-identical, branch deleted |

### Not tested

- A 36-hour soak test. This project does not plan to run one. DEPLOYMENT.md section 15 keeps the advice for other developers.
- The owner console against the live domain. Non-browser requests from this machine get the Cloudflare bot challenge (403).
- A live publish with a GitHub token. The earlier binary test covers the GitHub path; the local fail-closed path is tested.
- The owner password value. The owner set it; it is not in this record.
- Zoho Mail (planned for mid-March 2027).
- Full use of all five admin accounts.
- Load and stress behavior.
- A frame-rate profile. The motion code uses the existing eased 0.22 to 0.9 second transitions. Reduced motion was checked. No frames-per-second measurement was made.

## 9. Costs and limits

Everything is on a free tier and no card is used.

- Cloudflare Workers free plan.
- Cloudflare D1 free plan: 500 MB per database and 2 MB per row.
- GitHub free public repository, archive and release.
- DigitalPlat free domain.
- Zoho Mail free plan for five inboxes, planned for mid-March 2027.

No R2 bucket is used. The PDFs are release assets because the largest is over GitHub’s 100 MB git file limit.

## 10. Known gaps and risks

1. Non-browser clients from a data-centre address get the Cloudflare bot challenge (403). Browsers pass it. If a feed reader or the owner console fails, add an allow rule or turn off Browser Integrity Check.
2. Zoho Mail is not set up, and the domain contact still uses the owner’s personal address. Zoho Mail is planned for mid-March 2027.
3. The printable PDF is a 2026-12-10 snapshot. Rebuild it when a print browser is available (section 7).
4. The private D1 backup contains admin data. Keep it out of git and chat.
5. No real post has been published on the live site yet. The first publish is the production test.
6. The domain certificate ends on 2027-12-10. Renew the domain before that date.

## 11. Next steps

1. Set up Zoho Mail in mid-March 2027 and change the domain contact address.
2. Run the owner console against https://bhayushki.dpdns.org. If the challenge blocks it, allow the client or turn off Browser Integrity Check.
3. Publish one real post. Check the GitHub commit, the post and its image.
4. Rebuild `DOCUMENTATION.pdf` from this file (section 7).
5. Renew the domain before 2027-12-10.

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
- `wrangler.jsonc` — Worker, D1, variable and custom domain config.
