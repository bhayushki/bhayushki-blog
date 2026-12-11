# Pre-flight documentation: every change after the 2026-12-10 snapshot

Date: 2026-12-11
Branch: `freebuff/9dd60481499db30fb09d76aa`, merged to `main`
Status: the site is live on two addresses. The latest Worker version is
`fa0bfcad`.

This file is the full record of the changes and checks after the 2026-12-10
documentation snapshot. `Pre-flight/README.md` holds the step-by-step detail
for each section. The screenshots and the raw preflight logs are in this
folder.

## 1. Live state

| Item | State |
| --- | --- |
| Public addresses | https://bhayushki.dpdns.org and https://blog.bhayushki.workers.dev |
| Worker | `blog`, latest version `fa0bfcad` |
| Data | Cloudflare D1 `bhayushki-blog` |
| Owner account | Slot 1, password set. The `/admin` setup page is closed. |
| Admin accounts | Five slots. Slots 2 to 5 are empty and have no password. |
| Preflight | 37 pass, 5 warnings, 0 fail (`deploy-preflight-owner.log`) |
| Tests | 17 pass, 1 skip, 0 fail |
| Documentation PDF | Still the 2026-12-10 snapshot. No print browser on this machine. |

## 2. Change log

| # | Change | Main files | Commit |
| --- | --- | --- | --- |
| 1 | Tag chips on `/blog` use one swipeable row on phones | `src/pages/Listing.tsx` | — |
| 2 | Custom domain `bhayushki.dpdns.org` added to the config | `wrangler.jsonc`, `DOCUMENTATION.md`, `DEPLOYMENT.md` | — |
| 3 | First deploy and domain attach (version `e8a5910a`) | Cloudflare state, owner password, `GITHUB_TOKEN` | — |
| 4 | Policy update: record folder, Zoho Mail date, no soak test | `DOCUMENTATION.md`, `DEPLOYMENT.md`, `scripts/deploy-preflight.mjs` | — |
| 5 | Preflight reads the real owner password state | `scripts/deploy-preflight.mjs` | — |
| 6 | The admin team is owner-only; public admin links removed | `src/worker/index.ts`, `src/pages/Admin.tsx`, `src/components/Footer.tsx`, `src/lib/api.ts`, `DOCUMENTATION.md`, `MIGRATION.md` | `37804dd` |
| 7 | Keep the `workers.dev` address for test deploys | `wrangler.jsonc` | `aaffca4` |
| 8 | Record the `workers.dev` test and both live addresses | `DEPLOYMENT.md`, `DOCUMENTATION.md` | `257a8b0` |
| 9 | Account tab for every admin; `preview_urls` set to false | `src/pages/Admin.tsx`, `wrangler.jsonc`, `DOCUMENTATION.md` | `63897bf` |
| 10 | Password change ends other sessions; API tests added | `src/worker/db.ts`, `src/worker/index.ts`, `tests/admin.test.ts`, `src/pages/Admin.tsx`, docs | `798fc58` |
| 11 | Deploy `4ffb2204` and record the live check | `DOCUMENTATION.md`, this folder | `73c27cf` |
| 12 | Live deploy `fa0bfcad`; non-owner 403 check | `Deployment/` records | `236fcf8`, `a518280` |

## 3. What each change does

### 3.1 Tag chips on phones

The 19 tag chips wrapped into seven rows at 390 px. The filter row now bleeds
to the right screen edge and scrolls in one row on phones. From 640 px up it
wraps as before. Results at 390 px: one row, 40 px high instead of 328 px.
No sideways page scroll at 390, 820 or 1440 px. Screenshots:
`blog-page-390px-before.png` and `blog-page-390px.png`.

### 3.2 First deploy and custom domain

The Worker deployed first to `blog.bhayushki.workers.dev`, then the custom
domain attached. The owner set the password before the domain went public.
The `GITHUB_TOKEN` secret was set, and `/api/health` returns
`{"ok":true,"db":true,"github":true}`.

### 3.3 Policy update

- Every change after the 2026-12-10 snapshot is recorded in this folder.
- Zoho Mail waits until mid-March 2027.
- The 36-hour soak test does not run for this project. `DEPLOYMENT.md`
  section 15 keeps it as advice for other developers.

### 3.4 Owner password check in the preflight

The old warning was fixed text. The preflight now runs one read-only query on
the remote `admins` table. A set owner password gives PASS. A missing one
gives WARN. A failed call gives WARN with the reason. The check passes now.

### 3.5 Owner-only team

The Team tab is for the owner only. The API enforces the rule, not just the
screen:

- `GET /api/team` returns 403 for a non-owner.
- `PATCH /api/team/:id` returns 403 when a non-owner edits another account.
- A non-owner can edit their own account. The reply holds only that account.
- The public footer has no `/admin` link. `/admin` is not in the sitemap.

`MIGRATION.md` now describes these admin rights.

### 3.6 workers.dev address

`workers_dev` is true, so the Worker also answers on
`https://blog.bhayushki.workers.dev`. This gives a test address beside the
domain.

### 3.7 Account tab

Every signed-in admin has an Account tab. It has two cards:

- **Your profile:** username and email. A new email is needed to sign in later.
- **Your password:** a new password and a confirmation.

The panel saves through `PATCH /api/team/:id` with the account's own id. The
owner sees Posts, Team and Account. Other admins see Posts and Account.

### 3.8 Session cleanup on a password change

- A password change ends the other sessions for that account.
- A self-edit keeps the session that made the change.
- When the owner sets another admin's password, all sessions for that admin
  end. The owner must give the new password to that admin.
- The password card says this: "Your other signed-in devices sign out. This
  one stays signed in."

### 3.9 Preview URLs off

`wrangler.jsonc` sets `"preview_urls": false` beside `"workers_dev": true`. A
deploy makes no public preview address for each version. The setting applied
at deploy `4ffb2204`.

## 4. Documentation changes

| File | What changed |
| --- | --- |
| `DOCUMENTATION.md` | Live status, the record pointer, account and session rules, `preview_urls`, and test rows for every change |
| `DEPLOYMENT.md` | Domain route, deploy order, both live addresses, soak advice in section 15 |
| `MIGRATION.md` | Owner-only admin rights and the self-edit rule |
| `README.md` | Points to the project record |
| `Pre-flight/README.md` | Sections 1 to 15: each change with its checks, screenshots and logs |
| `Pre-flight/PRE_FLIGHT_DOCUMENTATION.md` | This full record |
| `DOCUMENTATION.pdf` | Not rebuilt; still the 2026-12-10 snapshot |

## 5. Checks and results

| Check | Result |
| --- | --- |
| Typecheck (`tsc --noEmit`) | pass |
| Build (`vite build` plus postbuild) | pass; one chunk-size warning, present before these changes |
| Tests (`bun test tests`) | 17 pass, 1 skip, 0 fail, 63 `expect()` calls |
| Preflight (`bun run deploy:preflight`) | 37 pass, 5 warnings, 0 fail |
| Owner password | PASS, read from the remote `admins` table |
| Local UI, Account panel | pass (section 13) |
| Live Account panel | pass (section 15) |
| Preview URLs | off; version preview addresses return 404 |

The skipped test is the live GitHub image test. It runs only with
`bun run test:github:image`.

### 5.1 Local two-account test (owner-only team)

| Check | Result |
| --- | --- |
| Owner creates admin 2 | 200, full list |
| Admin 2 reads the team | 403 |
| Admin 2 edits the owner | 403 |
| Admin 2 edits self | 200, one account |
| Owner reads the team | 200, 5 rows |

### 5.2 Local UI test (Account tab)

| Check | Result |
| --- | --- |
| Tabs for a non-owner | Posts, Account. No Team |
| Save profile | Username changed; the header updated |
| Change password | "Password changed" |
| Sign out and back in with the new password | Works |

### 5.3 API tests (`tests/admin.test.ts`)

The tests run against an in-memory database behind a small D1 adapter:

- The owner reads the team; an admin gets 403.
- An admin cannot edit another account, and the owner password does not
  change.
- An admin edits self and gets only that account back.
- A self password change keeps the current session and ends another.
- The owner changing another password ends all sessions of that account.

### 5.4 Live test on workers.dev

| Check | Result |
| --- | --- |
| Owner signs in | Posts, Team, Account |
| Non-owner signs in | Posts, Account. No Team |
| Account panel | Both cards show |
| Change own password | "Password changed"; the current session stays |
| A second session for the same account | `/api/me` returns `admin: null` |
| Cleanup | Slot 2 empty; `admin-2` sessions gone; old password 401 |

Screenshot: `admin-account-live.png`.

### 5.5 Live 403 check (deploy `fa0bfcad`)

A temporary admin with the fake address `nonowner@example.invalid` signed in
on the live site. The Team tab was absent. `GET /api/team` returned 403 with
"Only the owner can see the team." The admin and its sessions were removed
after the run. The owner row did not change.

## 6. Live checks on both addresses

| Path or check | Result |
| --- | --- |
| `/` | 200 |
| `/blog` | 200 |
| `/admin` | 200, "Admin sign in" |
| `/api/health` | 200, `{"ok":true,"db":true,"github":true}` |
| `/api/team` without a session | 401 "Sign in first." |
| Footer admin link | none |
| Version preview URLs | 404 "There is nothing here yet" |
| Plain HTTP clients | 403 Cloudflare challenge from this data-centre address; browsers pass |

The Cloudflare challenge is not a site fault. It applies to every plain HTTP
client from this address, including feed readers and search bots. The browser
checks pass.

## 7. Commits

| Commit | Message |
| --- | --- |
| `37804dd` | Make the admin team owner-only and remove the public admin links |
| `aaffca4` | Keep the workers.dev address for test deploys |
| `257a8b0` | Record the workers.dev test and the two live addresses |
| `63897bf` | Give every admin an Account tab and turn off preview URLs |
| `798fc58` | End other sessions on a password change and test the admin rules |
| `73c27cf` | Record the live Account tab check and the preview URL shutoff |

All commits are on `main`. The working tree was clean after `73c27cf`.

## 8. Limits and open items

- `DOCUMENTATION.pdf` is not rebuilt. This machine has no print browser.
- Zoho Mail waits until mid-March 2027.
- The 36-hour soak test is not run for this project. It stays in
  `DEPLOYMENT.md` section 15 as advice.
- The owner-only 403 answers are proven by the API tests, the local
  two-account test and a live call from a signed-in non-owner on 2026-12-11.
- No real post has been published yet. That writes a public GitHub commit and
  a post, so it waits for the owner.
- Test admins and test sessions are removed from the live database. The owner
  row did not change.

## 9. Files in this folder

| File | What it shows |
| --- | --- |
| `README.md` | Step-by-step record, sections 1 to 15 |
| `PRE_FLIGHT_DOCUMENTATION.md` | This full record |
| `blog-page-390px-before.png` | The tag chips before the change |
| `blog-page-390px.png` | The tag chips after the change |
| `admin-account-panel.png` | The Account panel on the local site |
| `admin-account-live.png` | The Account panel on the live site |
| `deploy-preflight.log` | Preflight before the domain route |
| `deploy-preflight-domain.log` | Preflight after the domain route |
| `deploy-preflight-live.log` | Preflight after the launch |
| `deploy-preflight-final.log` | Preflight after the policy update |
| `deploy-preflight-owner.log` | Latest preflight, with the real owner check |

## 10. How to repeat the checks

```bash
bun run dev                     # local site on port 3000
bun run typecheck               # types only
bun test tests                  # tests only
bun run build                   # client and Worker build
bun run deploy:preflight        # all checks, no deploy
bunx wrangler deploy            # deploy, only when asked
```
