# Deployment documentation

This file records every deployment of the site: what was done, the
challenges, how they were solved, and what the next deploy will do. The
preflight runs that prepare a deploy are in `DEPLOY_PREP.md`, a separate file
in this folder.

Site: https://bhayushki.dpdns.org and https://blog.bhayushki.workers.dev
Worker: `blog`, Cloudflare D1 `bhayushki-blog`
Latest version: `fa0bfcad` (2026-12-11)

## 1. Current state

| Item | State |
| --- | --- |
| Public addresses | https://bhayushki.dpdns.org and https://blog.bhayushki.workers.dev |
| Latest version | `fa0bfcad` |
| Last deploy result | success on 2026-12-11; checks in section 5.1 |
| Domain | `bhayushki.dpdns.org` is a Cloudflare zone and a custom domain on the Worker |
| workers.dev | `workers_dev: true`; the test address stays on |
| Preview URLs | `preview_urls: false`; version preview addresses return 404 |
| Owner password | Set. The `/admin` setup page is closed. |
| Secret | `GITHUB_TOKEN` is set as `secret_text` |
| Data | Remote D1 holds 27 posts and five admin slots |
| Preflight | 37 pass, 5 warnings, 0 fail, twice on 2026-12-11 |

## 2. Deployment history

| Date | Version | Addresses | Main change |
| --- | --- | --- | --- |
| 2026-12-11 | first deploy | `blog.bhayushki.workers.dev` | First Worker deploy; the domain route was left out until the owner password was set |
| 2026-12-11 | `e8a5910a` | Domain attached | Custom domain added; the same deploy turned off the workers.dev route |
| 2026-12-11 | `2c59296a` | Both addresses | Owner-only team; workers.dev turned back on for test deploys |
| 2026-12-11 | `4ffb2204` | Both addresses | Account tab for every admin; password change ends other sessions; preview URLs off |
| 2026-12-11 | `fa0bfcad` | Both addresses | Deploy from a clean build after two preflight runs; live checks pass; preview URLs stay off |

Each deploy uploaded about 130 KiB of Worker code and 36 static asset files.

## 3. How a deploy is done

1. Check that the working tree is clean and `main` is pushed.
2. Run `bun run deploy:preflight` twice. Both runs must show 0 failed. Record
   the result in `DEPLOY_PREP.md`.
3. Run `bunx wrangler deploy`.
4. Read the deploy log: version id, both addresses, and no preview URL line.
5. Run the post-deploy checks in section 5.
6. Add a row to the history table and record any challenge in section 4.
7. If a check fails, roll back with `bunx wrangler rollback <version-id>`, or
   deploy an earlier version, then record what happened.

The deploy command builds nothing by itself in this repository flow. Run
`bun run build` before `wrangler deploy` when the build output is old, or run
the preflight, which builds.

## 4. Challenges and solutions

### 4.1 No workers.dev subdomain

The Cloudflare account had no `workers.dev` subdomain. The API token could
not create one with `POST`.

**Solution:** a `PUT` to
`/accounts/{account}/workers/subdomain` registered `bhayushki`. The Worker
then deployed to `https://blog.bhayushki.workers.dev`.

### 4.2 Domain attach needs a Worker, and the password comes first

A custom domain needs a deployed Worker. The setup page is open until the
owner password is set, so a public domain before that would let the first
visitor claim the owner account.

**Solution:** this order: deploy to workers.dev, set the owner password, set
the `GITHUB_TOKEN` secret, then attach the custom domain. The domain route
stayed in the config but was left out of the first deploy.

### 4.3 The owner password preflight check was fake

The old preflight printed fixed advice. It did not read the admin table.

**Solution:** one read-only query on the remote `admins` table. Two bugs
followed and were fixed: a JSON parse error, then a SQL error on the alias
`set`, which is a reserved word. The check now passes with the real state.

### 4.4 The domain deploy turned off workers.dev

`wrangler deploy` with the domain route disabled the workers.dev route. That
left no test address.

**Solution:** set `workers_dev: true` in `wrangler.jsonc` and deploy again.
Both addresses now serve the same version.

### 4.5 Preview URLs were public by default

Each version could get a public preview address on workers.dev. The owner did
not want that.

**Solution:** set `preview_urls: false` beside `workers_dev: true`. After
deploy `4ffb2204`, both version preview addresses returned 404 "There is
nothing here yet". The deploy log has no preview URL line.

### 4.6 Cloudflare challenge blocks plain HTTP clients

From this data-centre address, curl and other plain HTTP clients get a 403
"Just a moment" challenge. It happens for every user agent; the cause is the
source address, not the client name.

**Solution:** run the live checks in a browser. The zone setting was not
changed. If a feed reader fails later, allow that client or turn off Browser
Integrity Check.

### 4.7 Admin accounts could see and edit every account

Any signed-in admin could read the team list and edit the owner.

**Solution:** the team API is owner-only. A non-owner gets 403 on the list
and on edits to another account. A self-edit still works and returns only
that account. The Team tab is hidden from non-owners.

### 4.8 An admin had no way to change their own email or password

After the team became owner-only, an admin could not edit their own account.

**Solution:** an Account tab for every signed-in admin. It saves through the
same `PATCH /api/team/:id` self-edit path.

### 4.9 Password changes left old sessions alive

A changed password did not end sessions that were already signed in.

**Solution:** a password change deletes the other sessions for that account.
A self-edit keeps the current session. The owner setting another admin's
password ends all of that admin's sessions. API tests in
`tests/admin.test.ts` cover the rule.

### 4.10 Large PDFs

The 11 PDFs total about 547 MB, and one is about 453 MB. They cannot go in the
repository or a Worker asset bundle.

**Solution:** the PDFs are release assets in the public GitHub `pdfs`
release. The Worker redirects `/files/pdfs/<name>` to the release through
`PDF_BASE`.

## 5. Checks after a deploy

| Check | Pass condition |
| --- | --- |
| `/` on both addresses | 200, correct title |
| `/blog` | 200 |
| `/admin` | 200, "Admin sign in" |
| `/api/health` | `{"ok":true,"db":true,"github":true}` |
| `/api/team` without a session | 401 |
| Footer | no `/admin` link |
| Version preview address | 404 |
| Deploy log | version id shown; no preview URL line |

For a change to the admin desk, also sign in with a temporary account, check
the tabs, and remove the test account and its sessions after the run.

### 5.1 Deploy `fa0bfcad`, 2026-12-11

This deploy followed the two preflight runs in `DEPLOY_PREP.md`.

- Build: pass. The client chunk is 544.17 kB; the same warning as before.
- `bunx wrangler deploy`: pass. No asset files changed, so only the Worker
  uploaded: 130.77 KiB / 36.24 KiB gzip.
- Version: `fa0bfcad-263a-4cce-b57f-51df642a90fc`.
- The deploy log lists both addresses: `blog.bhayushki.workers.dev` and
  `bhayushki.dpdns.org`.
- The log has no preview URL line.

| Check | Result |
| --- | --- |
| `https://bhayushki.dpdns.org/` | 200 |
| `https://bhayushki.dpdns.org/blog` | 200 |
| `https://blog.bhayushki.workers.dev/` | 200 |
| `/admin` | 200, "Admin desk" |
| Account tab for a temporary admin | present; profile and password cards show |
| Preview `https://fa0bfcad-blog.bhayushki.workers.dev/` | 404 "There is nothing here yet" |
| Non-owner `GET /api/team` | 403 "Only the owner can see the team." |
| Team tab for a non-owner | absent |

Screenshot: `deploy-account-live.png`. It uses a temporary admin with the
fake address `livetest@example.invalid`, so no personal email is in the file.

The temporary admin and its sessions were removed after the check. The owner
row did not change. The deploy log is `deploy-run.log`; the build log is
`build-before-deploy.log`.

The 403 check used a second temporary admin with the fake address
`nonowner@example.invalid`. It signed in on the live site. The Team tab was
absent, and `GET /api/team` returned 403 with "Only the owner can see the
team." The admin and all its sessions were removed after the run.

**Result: successful.** Both addresses serve the site. The Account tab
works. A non-owner gets 403 from the team API. Preview URLs stay off.

## 6. Preparation for the next deployment

On 2026-12-11 the preflight ran twice before the next deploy:

- Run 1: 37 pass, 5 warnings, 0 fail.
- Run 2: 37 pass, 5 warnings, 0 fail.
- The two logs differ only in test timings.
- `bunx wrangler secret list` shows `GITHUB_TOKEN`, type `secret_text`.

The full result, the five warnings and their meaning are in `DEPLOY_PREP.md`.
No blocking failure. The next deploy is ready when the owner asks for it.

## 7. Open items

- `DOCUMENTATION.pdf` is still the 2026-12-10 snapshot. No print browser is
  on this machine.
- Zoho Mail waits until mid-March 2027.
- The 36-hour soak test does not run for this project. It stays in
  `DEPLOYMENT.md` section 15 as advice for other developers.
- A real post has not been published from the live site yet. That writes a
  public GitHub commit. It waits for the owner.
- The owner-only 403 answers are proven by API tests, the local two-account
  test and a live call from a signed-in non-owner on 2026-12-11.

## 8. Related records

- `Deployment/DEPLOY_PREP.md`: the two preflight runs.
- `Deployment/deploy-run.log`: the deploy log for `fa0bfcad`.
- `Deployment/build-before-deploy.log`: the build before the deploy.
- `Pre-flight/PRE_FLIGHT_DOCUMENTATION.md`: every change after the
  2026-12-10 snapshot.
- `Pre-flight/README.md`: the step-by-step record.
- `DOCUMENTATION.md`: the project record.
- `DEPLOYMENT.md`: the general deployment guide.
