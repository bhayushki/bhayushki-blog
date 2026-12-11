# Deployment preflight record: two runs, 2026-12-11

This file records the preflight runs done to prepare the next deployment. It
is separate from `DEPLOY_DOCUMENTATION.md`, which records the deployment
itself.

- Command, both runs: `bun run deploy:preflight`
- The script does not deploy and does not write remote data.
- Run 1 log: `preflight-run-1.log`
- Run 2 log: `preflight-run-2.log`

## 1. Results

| Run | Exit code | Passed | Warnings | Failed | Blocking failure |
| --- | --- | --- | --- | --- | --- |
| 1 | 0 | 37 | 5 | 0 | none |
| 2 | 0 | 37 | 5 | 0 | none |

The two logs are the same except for test timings and the total test time
(52 lines differ, all inside the test output). The result of the two runs
matches.

## 2. What was checked

### Archive and content

| Check | Detail |
| --- | --- |
| Archive index | 27 posts |
| Archive post files | 27 files |
| Imported images | 13 files in `public/uploads` |
| Local PDFs | 11 files, 547 MB total, largest 453 MB |
| PDF links in posts | 11 links |
| GitHub media | 0 editor images |

### Worker config

| Check | Result |
| --- | --- |
| Worker name, entry, assets binding | pass |
| D1 database and database id | pass |
| GitHub owner, repo and branch | pass |
| PDF base | pass |
| Token is not in `wrangler.jsonc` | pass |
| Custom domain in the config | warning; expected after launch |

### Git, privacy and secrets

| Check | Result |
| --- | --- |
| Private paths not tracked | pass |
| `.dev.vars` is ignored | pass |
| Git tree clean | pass |
| Git remote | `github.com/bhayushki/bhayushki-blog` |
| Personal email scan | pass |
| Pre-deploy backup | `bhayushki-blog-2026-12-10.sql` |
| `CLOUDFLARE_API_TOKEN` is set | pass |
| `CLOUDFLARE_ACCOUNT_ID` is set | pass |
| `GITHUB_TOKEN` is set | pass |

### Local build checks

| Check | Result | Detail |
| --- | --- | --- |
| Typecheck | pass | `tsc --noEmit` |
| Tests | pass | 17 pass, 1 skip, 0 fail, 63 `expect()` calls, 18 tests in 4 files |
| Build | pass | 37 server modules and 2,627 client modules |
| Worker dry run | pass | no upload, 130.77 KiB / 36.24 KiB gzip |

The build prints one warning: the client chunk is more than 500 kB. That
warning was there before these changes and does not fail the build.

The skipped test is the live GitHub image test. It runs only with
`bun run test:github:image`.

### Read-only remote checks

| Check | Result |
| --- | --- |
| GitHub repository | `bhayushki/bhayushki-blog` |
| GitHub token can push | pass |
| PDF release | 11 assets |
| Cloudflare token active | pass |
| Remote D1 visible | `bhayushki-blog` |
| Domain zone active | `bhayushki.dpdns.org` |
| Root DNS | A/AAAA record present |
| Owner password | pass; the `/admin` setup page is closed |

## 3. The five warnings

| Warning | Why it is open | Action |
| --- | --- | --- |
| Custom domain config | The route is in `wrangler.jsonc`; the warning asks for the ordered rollout | None. It is the expected state for a live site. |
| Worker name | A Worker named `blog` already exists | None. A deploy updates it. |
| Custom domain | Already attached to the Worker | None. It is the expected state. |
| Zoho Mail | Deferred to mid-March 2027 | Later, as planned. |
| Worker secret | The preflight asks to verify `GITHUB_TOKEN` | Done: `bunx wrangler secret list` returns `GITHUB_TOKEN`, type `secret_text`. |

No warning blocks a deploy.

## 4. Conclusion

The project is ready for the next deployment. Both runs pass every blocking
check, and the two results match. The preflight did not deploy the site. The
deploy itself needs a separate request.
