# Pre-flight record: work after the 2026-12-10 documentation

Date: 2026-12-11
Branch: `freebuff/9dd60481499db30fb09d76aa`, based on `main` at `4bebf7f`
Status: the chip change is committed; the site is live at https://bhayushki.dpdns.org. Sections 8 to 10 record the work after the 2026-12-10 snapshot.

This folder holds the record of every change and check after the 2026-12-10
documentation snapshot. The screenshots and the raw preflight logs are in this
folder too. `DOCUMENTATION.md` points here.

The full record is [PRE_FLIGHT_DOCUMENTATION.md](PRE_FLIGHT_DOCUMENTATION.md).
It lists every change, check, commit and open item in one file.

## 1. What was done

The tag chips on the blog page (`/blog`) wrapped into many rows on a phone.
The rows pushed the posts down. The category tabs above them already scrolled
in one row, so they were not changed.

Changed file: `src/pages/Listing.tsx`. Only the filter row changed.

**Before:** `flex flex-wrap gap-2`. All 19 tags wrapped into 7 rows at 390 px.

**After:** one swipeable row on phones, and the same wrap as before from
640 px up:

```
no-scrollbar -mr-4 flex min-w-0 flex-1 snap-x gap-2 overflow-x-auto pr-4
sm:mr-0 sm:flex-wrap sm:overflow-visible sm:pr-0
```

Each chip also gets `shrink-0 snap-start`, so the chips keep their size and
snap to the left edge while you swipe. The row bleeds to the right screen edge
(`-mr-4 pr-4`), so the next chip shows at the edge. That edge shows the reader
that more tags are there. A short code comment explains the row.

The wrapping parent got `min-w-0`. It lets the row shrink inside the flex
column. Without it, the row could force the page wider.

## 2. Results at 390 px, the phone width

Measured in the browser at a 390 CSS px viewport. The old class list was put
back on the live row for one measurement, then the new class list was restored.
Chip count: 19.

| Measure | Before | After |
| --- | --- | --- |
| Rows of chips | 7 | 1 |
| Height of the chip row | 328 px | 40 px |
| Space saved above the posts | — | 288 px |
| Page scrolls sideways | no | no (0 px) |

The chip row is 1,898 px wide in total and 331 px of it is on screen. The rest
is one swipe away. All 19 tags stay reachable, and the active tag keeps its
`X` button.

Two live checks in the same 390 px viewport:

- Swipe: `scrollLeft` moved 294 px, up to a maximum of 1,583 px. The row moves.
- Tap: a click on `Books` set the URL to `/blog?tag=Books`, made `Books` the
  only pressed chip, and changed the count to `1 post`. The row stayed at one
  row.

## 3. Results at wider widths

| Width | Before | After |
| --- | --- | --- |
| 820 px (tablet) | 3 rows, 136 px | 3 rows, 136 px |
| 1440 px (PC) | 2 rows, 88 px | 2 rows, 88 px |

The PC and tablet layout did not change. There is no sideways page scroll at
any width.

## 4. Screenshots

- `blog-page-390px-before.png`: the old page. Seven rows of chips.
- `blog-page-390px.png`: the new page. One row of chips, and the next chip
  (`Coaching`) is cut at the right edge.

Both use a 390 CSS px viewport. The first file is 390 x 844 px. The second is
490 x 980 px because the browser added a 1.25 device scale.

## 5. Preflight

Command: `bun run deploy:preflight`. It ran the typecheck, the tests, the
build, a Wrangler dry run with no upload, and read-only GitHub and Cloudflare
checks. It did not deploy.

Result: **35 passed, 8 warnings, 0 failed. No blocking failure.**

The full output is in `deploy-preflight.log`. The results, in order:

### Archive and content

| Result | Check | Detail |
| --- | --- | --- |
| PASS | Archive index | 27 posts |
| PASS | Archive post files | 27 files |
| PASS | Imported images | 13 files in `public/uploads` |
| PASS | Local PDFs | 11 files, 547 MB total, largest 453 MB |
| PASS | PDF links in posts | 11 links |
| PASS | GitHub media | 0 editor images |

### Worker config

| Result | Check |
| --- | --- |
| PASS | Worker name, entry, assets binding |
| PASS | D1 database and database id |
| PASS | GitHub owner, repo and branch |
| PASS | PDF base |
| PASS | Token is not in `wrangler.jsonc` |
| WARN | Custom domain not attached |

### Git and privacy

| Result | Check | Detail |
| --- | --- | --- |
| PASS | Private paths not tracked | `tmp`, `.dev.vars` and `.wrangler` are not in Git |
| PASS | `.dev.vars` is ignored | |
| WARN | Uncommitted files | The change and this folder are not committed yet |
| PASS | Git remote | `github.com/bhayushki/bhayushki-blog` |
| PASS | Personal email scan | No personal email in public content, source or docs |
| PASS | Pre-deploy backup | `bhayushki-blog-2026-12-10.sql` |
| PASS | `CLOUDFLARE_API_TOKEN` is set | value not shown |
| PASS | `CLOUDFLARE_ACCOUNT_ID` is set | value not shown |
| PASS | `GITHUB_TOKEN` is set | value not shown |

### Local build checks

| Result | Check | Detail |
| --- | --- | --- |
| PASS | Typecheck | `tsc --noEmit`, no errors |
| PASS | Tests | 11 pass, 1 skip, 0 fail, 42 `expect()` calls, 12 tests in 3 files |
| PASS | Build | 37 server modules and 2,627 client modules transformed |
| PASS | Worker dry run | no upload, 129.71 KiB / 35.96 KiB gzip |

The build gave these files:

```
dist/blog/index.js                       132.82 kB │ gzip: 36.98 kB
dist/client/index.html                     2.06 kB │ gzip:  0.91 kB
dist/client/assets/index-*.css            62.46 kB │ gzip: 12.54 kB
dist/client/assets/index-*.js            540.88 kB │ gzip: 171.25 kB
```

The build prints one warning: the client chunk is more than 500 kB. That
warning was there before this change and did not fail the build.

The skipped test is the live GitHub image test. It runs only with
`bun run test:github:image`, and the preflight does not set that flag.

### Read-only remote checks

| Result | Check | Detail |
| --- | --- | --- |
| PASS | GitHub repository | `bhayushki/bhayushki-blog` |
| PASS | GitHub token can push | |
| PASS | PDF release | 11 assets |
| PASS | Cloudflare token active | |
| PASS | Remote D1 visible | `bhayushki-blog` |
| PASS | Domain zone active | `bhayushki.dpdns.org` |
| PASS | Worker not deployed yet | first deploy is still pending |
| WARN | Root DNS | no A/AAAA record yet; the custom domain attach makes it |
| WARN | Custom domain | not attached; attach it after the owner password |

### Warnings that wait for deploy day

These are expected before the first deploy. They are not faults in this change.

| Warning | Why it is open |
| --- | --- |
| Owner password | set it right after the first deploy |
| Custom domain | attach it after the owner password |
| Root DNS | the domain attach makes the record |
| Zoho Mail | deferred until after deployment |
| 36-hour soak test | not run yet |
| Worker secret | check `GITHUB_TOKEN` with `bunx wrangler secret list` |
| Uncommitted files | this change is not committed yet |
| Custom domain config | not in `wrangler.jsonc` yet |

## 6. What was and was not checked

Checked:

- The page at 390 px: one chip row, no sideways page scroll.
- 820 px and 1440 px: the old wrap, no change.
- The chip row scrolls, and the cut chip shows that more tags are there.
- Typecheck, tests, build and the dry run.

Not checked:

- A real phone. The browser ran at a 390 px viewport only.
- Safari and other phone browsers.
- Signed-in owner screens. There is no owner account on this machine.
- The live site. It was not deployed when this check ran. Section 9 records the launch.

## 7. How to repeat

```bash
bun run dev                     # start the site on port 3000
bun run deploy:preflight        # every check above, no deploy
bun run typecheck               # types only
bun test tests                  # tests only
```

## 8. Addendum, 2026-12-11: custom domain in the config

After the chip work, the owner asked for the custom domain in the repository
config. This was done:

- `wrangler.jsonc` now has `"routes": [{ "pattern": "bhayushki.dpdns.org", "custom_domain": true }]`.
- `DOCUMENTATION.md` and `DEPLOYMENT.md` now describe the route and the order
  of the first deploy.
- The preflight ran again: **35 passed, 8 warnings, 0 failed**. The config
  warning now reads "Custom domain config — present; check the ordered
  rollout". The full output is in `deploy-preflight-domain.log`.

The domain was **not** attached. These read-only checks show why:

- Under Cloudflare, `GET /workers/scripts/blog` returns 404 "This Worker does
  not exist on your account". A custom domain needs a Worker.
- `GET /workers/domains` returns 0 custom domains.
- The remote D1 `admins` table has five rows. Every `password` value is empty,
  so the production owner password is **not** set.
- `https://bhayushki.dpdns.org/` does not answer, and the root has no A or AAAA
  record. Section 9 records the later attach and DNS record.

The runbook rule still applies: set the owner password before the domain is
public. So the domain route stays in the config, and the first deploy must
skip it until the password is set. No DNS record was made. Section 9 records
the next step.

## 9. Launch, 2026-12-11

The owner set the password at the live `/admin`, and the launch went ahead in
this order.

1. **workers.dev deploy.** The account had no `workers.dev` subdomain. The
   dashboard normally creates it, and the API token could not use `POST`. A
   `PUT` to `/accounts/{account}/workers/subdomain` registered `bhayushki`.
   The Worker `blog` deployed to `https://blog.bhayushki.workers.dev` with the
   `routes` block left out: 129.71 KiB upload, 27 asset files.
2. **Owner password.** The owner set it on the live site. The remote D1
   `admins` table then showed slot 1, role `owner`, with an 82-character
   password hash. The live `/admin` shows the "Admin sign in" form, not the
   setup form.
3. **GitHub secret.** `wrangler secret put GITHUB_TOKEN` succeeded.
   `wrangler secret list` shows the name. Health returns
   `{"ok":true,"db":true,"github":true}`.
4. **Custom domain.** `bunx wrangler deploy` with the route in the config
   printed `bhayushki.dpdns.org (custom domain)` and version
   `e8a5910a-3604-4bc1-ba0a-123ecc2dfcb0`. The same deploy disabled the
   `workers.dev` route, so the domain is now the only address.
5. **Cloudflare state.** `GET /workers/domains` returns 1 domain: service
   `blog`, zone `bhayushki.dpdns.org`, `enabled: true`, with a certificate id.
   The root A/AAAA record exists. HTTPS verifies.

### Domain checks, in a browser

| Path | Result |
| --- | --- |
| `/` | 200, correct title and content |
| `/blog` | 200 |
| `/blog/the-known-method-of-achieving-nuclear-fusion` | 200 |
| `/topics/islam` | 200 |
| `/tags/physics` | 200 |
| `/authors/bhayushki` | 200 |
| `/saved` | 200 |
| `/admin` | 200, "Admin sign in" form |
| `/rss.xml` | 200, RSS XML |
| `/sitemap.xml` | 200, sitemap XML |
| `/nope` | 404, "Page not found" |
| `/2026/10/27/the-known-method-of-achieving-nuclear-fusion/` | 301 to `/blog/the-known-method-of-achieving-nuclear-fusion` |
| `/files/pdfs/wasilatu-shafi.pdf` | 302 to the GitHub release |
| `/api/health` | `{"ok":true,"db":true,"github":true}` |

### One finding: the Cloudflare bot challenge

Plain HTTP clients get a `403` "Just a moment" challenge from Cloudflare. This
is not a site fault:

- It happens for every tested user agent: curl, python-requests, Feedly,
  Googlebot and a desktop Chrome string. It also happens for `/cdn-cgi/trace`.
  So the cause is the source address, not the client name.
- The cloud browser loads every page above with status 200.

The zone has `security_level: medium` and `browser_check: on`. If a feed reader
or the owner console fails, allow that client or turn off Browser Integrity
Check. This was not changed, because the owner did not ask for it.

### Preflight after the launch

`bun run deploy:preflight` gives **36 passed, 7 warnings, 0 failed**. The root
DNS check now passes. The remaining warnings are the pre-deploy reminders: the
domain config note, the Worker already exists, the domain is already attached,
the owner password, Zoho Mail, the soak test and the secret check. The raw log
is `deploy-preflight-live.log`. Section 10 records the later run after the soak
reminder was removed.

### Not done

- `DOCUMENTATION.pdf` was not rebuilt. This machine has no print browser.
- The owner console was not run against the domain; the bot challenge blocks
  non-browser clients from here.
- No real post was published yet.
- Zoho Mail is planned for mid-March 2027.

## 10. Policy update, 2026-12-11

The owner set three rules after the 2026-12-10 documentation.

1. **Where the record lives.** Every change and check after the 2026-12-10
   snapshot is recorded in this folder. `DOCUMENTATION.md` now says so.
2. **Zoho Mail.** Deferred to mid-March 2027. The docs and the preflight
   reminder now use that date.
3. **36-hour soak test.** This project will not run it. It is removed from the
   preflight warnings, the known gaps, the next steps and the checklist.
   `DEPLOYMENT.md` section 15 keeps it as advice for other developers, as the
   owner asked.

### GITHUB_TOKEN check

- `bunx wrangler secret list` shows `GITHUB_TOKEN`, type `secret_text`. Nothing
  was missing, so nothing was changed.
- The live `/api/health` returns `"github": true`. The handler returns true
  only when `GITHUB_TOKEN` is not empty (`src/worker/github.ts`).
- The same token in the project environment can push to GitHub. The preflight
  "GitHub token can push" check passes, and the commits in this folder went to
  `main`.
- What is not proven: a real publish from the site. That writes a public GitHub
  commit and a post, so it waits for the owner. If the token lacks
  Contents: Read and write, publish returns 503.

### Owner password check (fixed, 2026-12-11)

The old preflight printed this fixed line on every run:

```
WARN  Owner password — set it immediately after the first deploy; the setup page is open until then
```

It was advice, not a test. The preflight did not read the admin table, so it
could not see the real state.

The script now checks the real state with one read-only call:

```
bunx wrangler d1 execute <database> --remote --json \
  --command "SELECT role, (password IS NOT NULL AND password <> '') AS has_password FROM admins ORDER BY slot"
```

- Owner row has a password: `PASS  Owner password — set; the /admin setup page is closed`.
- Owner row has no password: `WARN  Owner password — not set; the /admin setup page is open. Set it now.`
- The call fails: `WARN  Owner password — could not check: <reason>`.

The first version of the check failed twice: a JSON parse error, then a SQL
error on the alias `set`, which is a reserved word. Both are fixed. The check
now reads the remote database and passes.

Why the password matters: on a new site, the first visitor to `/admin` can
claim the owner account. Set it before the domain is public.

### Preflight after the owner password check

`bun run deploy:preflight` gives **37 passed, 5 warnings, 0 failed**. The owner
password is a PASS. The raw log is `deploy-preflight-owner.log`.

The earlier policy run (36 passed, 6 warnings) is in
`deploy-preflight-final.log`.

## 11. Owner-only team and public links, 2026-12-11

Any signed-in admin could list and edit every account, including the owner.
The team API and the desk are now owner-only.

- `GET /api/team`: 403 for a non-owner ("Only the owner can see the team.").
- `PATCH /api/team/:id`: 403 for a non-owner who edits another account. An
  admin can still edit their own account; the reply then holds only that
  account, not the list.
- The Team tab is hidden from non-owners, and the panel renders only for the
  owner.
- The public footer no longer links to `/admin`. The route still shows the
  sign-in form for a direct visit. `/admin` is not in the sitemap.

Tested on the local site with two accounts:

| Check | Result |
| --- | --- |
| Owner creates admin 2 | 200, full list |
| Admin 2 reads the team | 403 |
| Admin 2 edits the owner | 403 |
| Admin 2 edits self | 200, one account, no list |
| Owner reads the team | 200, 5 rows |
| Typecheck, build, tests | pass; 11 pass, 1 skip, 0 fail |

The test account, its password and its sessions were removed from the local
database after the run. The owner row did not change.

## 12. Deploy and workers.dev test, 2026-12-11

The owner-only change was committed and pushed (`37804dd`). A second commit
(`aaffca4`) set `workers_dev = true`, so the Worker has a test address beside
the domain.

`bunx wrangler deploy` uploaded version `2c59296a` to both addresses:
`https://blog.bhayushki.workers.dev` and `bhayushki.dpdns.org`.

| Check on workers.dev | Result |
| --- | --- |
| `/` | 200 |
| `/blog` | 200 |
| `/admin` | 200, "Admin sign in" |
| `/api/health` | 200 |
| `/api/team` without a session | 401 "Sign in first." |
| Footer admin links | none |

The domain serves the same version. Its pages return 200. A non-browser API
call to the domain gets the Cloudflare challenge (section 9), so the API check
above was made on the workers.dev address.

What is not proven on the live site: the 403 answers for a signed-in
non-owner. That needs a second live admin account. The same rules passed on
the local site with two accounts (section 11).

## 13. Account panel and preview URLs, 2026-12-11

The Team tab is owner-only, so an admin had no way to change their own email
or password. Every signed-in admin now has an Account tab.

- The tab shows "Your profile" (username and email) and "Your password" (new
  password and confirm).
- The panel calls `PATCH /api/team/:id` with the signed-in account's own id.
  The server allows a self-edit and returns only that account.
- The owner sees Posts, Team and Account. Other admins see Posts and Account.
- `wrangler.jsonc` now sets `preview_urls: false`, so a deploy makes no public
  preview address for each version. This applies at the next deploy.

Test with a temporary second admin on the local site:

| Check | Result |
| --- | --- |
| Tabs for a non-owner | Posts, Account. No Team |
| Save profile | Username changed from Test Admin 2 to Test Admin 3; the header updated |
| Change password | "Password changed" |
| Sign out and back in with the new password | Works |
| Typecheck, build, tests | pass; 11 pass, 1 skip, 0 fail |

The screenshot is `admin-account-panel.png`. The test account, its password
and its sessions were removed from the local database after the run.

The live site still runs version `2c59296a`, which has no Account tab. The
panel and `preview_urls` reach the live site at the next deploy.

## 14. Password changes and API tests, 2026-12-11

- A password change ends the other sessions for that account.
- When an admin changes their own password, the session they used stays
  signed in.
- When the owner sets another admin's password, all sessions for that admin
  end. The owner must give the new password to that admin.
- New API tests in `tests/admin.test.ts` run against an in-memory database
  behind a small D1 adapter. They cover:
  - the owner reads the team, and an admin gets 403;
  - an admin cannot edit another account, and the owner password does not
    change;
  - an admin edits self and gets only that account back;
  - a self password change keeps the current session and ends the others;
  - the owner changing another password ends all sessions of that account.
- Test run: 17 pass, 1 skip, 0 fail. Typecheck and build pass.

## 15. Account panel live test, 2026-12-11

This live check ran on version `4ffb2204`. The current live version is
`fa0bfcad` (section 16).

Preview URLs are off. Both version preview addresses (the short version id
and the full id before `-blog`) returned 404 "There is nothing here yet".
The deploy log has no preview URL line.

Live test with a temporary second admin:

| Check | Result |
| --- | --- |
| Owner signs in | Posts, Team, Account |
| Non-owner signs in | Posts, Account. No Team |
| Account panel | Profile and password cards show |
| Change own password | "Password changed"; the current session stays signed in |
| A second session for the same account | `/api/me` returns `admin: null` after the change |
| Cleanup | Slot 2 is empty; all `admin-2` sessions are gone; old password fails with 401 |

The temporary admin and the temporary owner session were removed from the
live database after the run. The owner row did not change. The screenshot is
`admin-account-live.png`.

## 16. Live deploy `fa0bfcad` and the non-owner 403, 2026-12-11

Version `fa0bfcad` is the current live version. It was built and deployed
after the two preflight runs in `Deployment/DEPLOY_PREP.md`.

| Check | Result |
| --- | --- |
| Both addresses | 200 |
| `/blog` | 200 |
| `/admin` | 200, "Admin sign in" |
| `/api/health` | ok, db and github true |
| Version preview address | 404 |
| Non-owner `/api/team` | 403 "Only the owner can see the team." |
| Team tab for a non-owner | absent |

The 403 check used a temporary admin with the fake address
`nonowner@example.invalid`. The admin and its sessions were removed after the
run. The owner row did not change. The full record is
`Deployment/DEPLOY_DOCUMENTATION.md`.
