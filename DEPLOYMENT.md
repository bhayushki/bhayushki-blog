# Deployment runbook

**DEPLOYED ON 2026-12-11.** The site is live at https://bhayushki.dpdns.org.

Every step below ran on 2026-12-11. Keep this file as the rollback and check record.

Related: [DOCUMENTATION.md](DOCUMENTATION.md), [MIGRATION.md](MIGRATION.md), [README.md](README.md).

## 1. Rules

- Stay on free plans. Do not add a card or a paid tier.
- Do not put tokens or passwords in files, git, chat or screenshots.
- Set the owner password before the public custom domain is attached.
- The remote D1 database already exists and has the 27 posts. Do not create or reseed it.
- Keep the private D1 backup out of git and chat.
- The first deploy went to `workers.dev`. The custom domain was attached after the owner password was set.

## 2. What is ready

- Public GitHub repository `bhayushki/bhayushki-blog`, MIT.
- 27 archived posts and the index in commit `54f192e`.
- 13 imported images in `public/uploads`.
- 11 PDFs in the public `pdfs` release.
- Remote D1 `bhayushki-blog` with 27 posts, 5 admin slots, 11 PDF links and the media table.
- Domain zone `bhayushki.dpdns.org` active in Cloudflare.
- Local build, tests, Wrangler dry run and deployment preflight pass.
- Private pre-deploy D1 backup in `tmp/backups/`.
- Owner console with an owner-only guard.
- The live site at https://bhayushki.dpdns.org. The Worker `blog` serves it.
- Owner password set on the live site; `/admin` shows the sign-in form.
- Worker `GITHUB_TOKEN` secret set.
- Custom domain attached with a root A/AAAA record and a certificate.

## 3. What is not ready

- Zoho Mail and the domain contact address. Planned for mid-March 2027.
- A real post on the live site. The first publish is the production test.
- The owner console checks on the live domain. The bot challenge blocked them from this machine.

## 4. Preflight

Run this before the deploy. It does not deploy and it writes no remote data.

```bash
bun install
bun run deploy:preflight
```

Result before the launch on 2026-12-10: 35 passed, 8 warnings, 0 failed.

Result after the launch on 2026-12-11: 37 passed, 5 warnings, 0 failed. The warnings are reminders: the config note, the Worker and domain already exist, Zoho Mail and the secret. The owner password is a real check: the preflight reads the admins table.

The preflight runs typecheck, tests, build and a Wrangler dry run. The dry run reads the built assets and exits before upload. It also makes read-only calls to GitHub and Cloudflare.

Optional separate dry run:

```bash
bun run deploy:dry-run
```

This also stops before upload.

Before the deploy, check the files and commit the intended ones:

```bash
git status
git diff
```

Do not commit `.dev.vars`, `tmp/`, `.wrangler/` or the private D1 backup.

## 5. Fresh backup

Make a new export on the deploy day. The export can briefly lock the D1 database, so do it in a quiet window.

```bash
mkdir -p tmp/backups
bunx wrangler d1 export bhayushki-blog --remote \
  --output tmp/backups/bhayushki-blog-DATE.sql
```

The 2026-12-10 backup is about 31 KB. Keep the backup and any temporary download link private. The file contains admin rows.

## 6. Cloudflare access

Use the existing environment values if they have the needed write permissions:

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

The preflight proves read access to the account, D1, the zone and the Worker list. The actual deploy also needs:

- Workers Scripts: Edit
- D1: Edit
- Workers Routes: Edit, for the custom domain
- Zone: Read and DNS: Edit, for the custom domain

If the token cannot write, run this on a computer with a browser:

```bash
bunx wrangler login
```

Do not run `wrangler login` in a headless shell. It needs a browser.

## 7. First deploy to workers.dev only

**Done on 2026-12-11.** The Worker `blog` went to `https://blog.bhayushki.workers.dev` with the route left out. The route deploy disabled `workers.dev`; a later deploy turned it back on, so the test address stays.

`wrangler.jsonc` now has the `routes` block for `bhayushki.dpdns.org`. A plain deploy attaches the domain at once, and the setup page would be public at the same time. Comment out the `routes` block for this first deploy, then restore it in section 11. The setup page must be locked first.

```bash
bun run build
bunx wrangler deploy
```

The command prints a URL like `https://blog.<account>.workers.dev`. Save the URL. The dry run has already passed; this command is the first real production change.

This step ran on 2026-12-11. A `workers.dev` subdomain had to be registered first; the account had none.

## 8. Lock the owner account

**Done on 2026-12-11.** `/admin` on the live site shows the sign-in form.

Open the `workers.dev` URL and go to `/admin`.

1. Set a long, unique owner password.
2. Store it in a password manager.
3. Do not reuse the local test password.
4. Sign in and confirm that the setup page is closed.
5. Keep the private owner address out of public content.

Until this step is finished, anyone who finds the setup page can claim the owner account. That is why the custom domain stays off.

## 9. Add the GitHub Worker secret

**Done on 2026-12-11.** `wrangler secret list` shows `GITHUB_TOKEN`.

The archive needs a GitHub token with **Contents: Read and write** on `bhayushki/bhayushki-blog`.

```bash
bunx wrangler secret put GITHUB_TOKEN
```

Paste the token when asked. Do not put it in a file, a command argument or chat. Then check that the name exists:

```bash
bunx wrangler secret list
```

The command shows the secret name, not the value. If the secret is missing, publish and delete stop with HTTP 503. This is the fail-closed rule.

## 10. Check the owner console

**Not run on the live domain.** The console was tested locally. From this machine, non-browser requests get the Cloudflare bot challenge (403). Run it from a normal network, or allow the client.

Point the console at the live `workers.dev` URL:

```bash
python3 scripts/owner_chat.py --base-url https://blog.<account>.workers.dev
```

Run:

- `health` — API, D1 and GitHub should be yes.
- `posts 3` — the newest posts should appear.
- `signin` — sign in as the owner.
- `team` — five slots.
- `whoami` — owner role.
- `quit`

Do not run `deploy` from the console yet. The first deploy is the step above.

A non-interactive check is also possible:

```bash
OWNER_PASSWORD=... python3 scripts/owner_chat.py \
  --base-url https://blog.<account>.workers.dev --self-test
```

Do not save that password in a shell history or a file. The interactive `signin` is better.

## 11. Attach the custom domain

**Done on 2026-12-11.** The route deploy attached the domain. The root A/AAAA record exists and HTTPS works.

The `routes` block in `wrangler.jsonc` holds the custom domain. Remove the comment around it, then deploy again:

```bash
bunx wrangler deploy
```

Wrangler attaches `bhayushki.dpdns.org`, creates the root DNS record and asks Cloudflare for the certificate. You can also attach it in the dashboard:

1. Open Cloudflare Dashboard → Workers & Pages → `blog`.
2. Open Settings → Domains & Routes.
3. Add the custom domain `bhayushki.dpdns.org`.
4. Let Cloudflare create the DNS record and the certificate.

Then check the DNS:

```bash
dig +short bhayushki.dpdns.org
dig +short bhayushki.dpdns.org NS
```

The zone is already active. The attach created the root A/AAAA record and the certificate.

The old WordPress site can stay online until the new domain is checked. The new domain is independent.

## 12. Acceptance checks

**Result on 2026-12-11:** the pages, admin sign-in, RSS, sitemap, 404, old permalink and PDF redirect pass in a browser. The console checks and the search, theme and motion checks were not repeated on the domain.

Run these on the custom domain:

- `/` and `/blog` show the 27 posts.
- An article page loads its text and images.
- `/topics/islam`, `/tags/physics`, `/authors/bhayushki` and `/saved` load.
- `/admin` shows the sign-in form, not the setup form.
- `/rss.xml` and `/sitemap.xml` return the site data.
- An old WordPress permalink redirects to `/blog/<slug>`.
- A missing path returns the 404 page.
- The browser console has no errors except the expected 404 document entry.
- Desktop and mobile layouts have no horizontal overflow.
- Search, theme switch, mobile menu and reading progress work.
- The owner console health, posts and team checks pass.
- The `GITHUB_TOKEN` secret is set. Health shows GitHub yes.
- No private email address appears in public content.
- The PDF redirect opens a PDF.

Do not create a test post on the live site unless the owner wants a real post. The first real publish writes a public GitHub commit. Review the commit and the post.

## 13. Rollback

If the Worker is wrong:

1. Open the Worker in the Cloudflare dashboard.
2. Use Deployments → Rollback to the previous version.
3. Do not delete the D1 database.
4. If the custom domain is wrong, detach it in Domains & Routes.
5. Use the fresh D1 export only if the database is damaged. Restoring it will replace live data.
6. The GitHub archive commits can be reverted. The D1 copy is saved only after GitHub succeeds.

The custom domain DNS change is the slowest step to undo. Do it last.

## 14. Zoho Mail and the domain contact

Planned for mid-March 2027. The steps:

1. Create the free Zoho Mail account for five inboxes.
2. Add the Zoho DNS records in Cloudflare.
3. Test send and receive.
4. Create `owner@bhayushki.dpdns.org`.
5. Change the DigitalPlat domain contact address to that mailbox.
6. Do not publish the personal owner address.

The domain certificate ends on 2027-12-10. Renew the domain before that date.

## 15. 36-hour test (advice for other developers)

This project does not plan to run a 36-hour soak test. The owner set it aside on 2026-12-11, and the preflight no longer reminds you about it.

For other teams, the advice still holds. A long soak test can find memory, session and cache problems that short checks miss. This environment limits commands to five minutes, and work is turn-based, so the checks in this runbook are a focused pass, not a soak test. Do not claim a 36-hour test unless it actually runs.

## 16. Checklist

- [x] Owner approved the launch on 2026-12-11.
- [x] Uncommitted files reviewed and committed.
- [x] `bun run deploy:preflight` has 0 failures.
- [ ] Fresh D1 export made on the deploy day. The newest backup is from 2026-12-10.
- [x] Cloudflare write permission confirmed.
- [x] `bun run build` passes.
- [x] First deploy to `workers.dev` only.
- [x] Owner password set and setup page closed.
- [x] Worker `GITHUB_TOKEN` secret set and listed.
- [ ] Owner console health, posts and team checks pass. Not run on the live domain.
- [x] `routes` block in `wrangler.jsonc` uncommented for the attach.
- [x] Custom domain attached and HTTPS works.
- [x] Public route, API, RSS, sitemap and 404 checks pass.
- [ ] Mobile, desktop, search, theme and reading progress checks on the live domain. Not repeated.
- [x] No private email in public content.
- [ ] Zoho Mail and the domain contact address updated. Planned for mid-March 2027.

Every deploy step ran on 2026-12-11. The site is live at https://bhayushki.dpdns.org. Zoho Mail (mid-March 2027) is still open.
