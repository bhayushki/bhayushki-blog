#!/usr/bin/env node
/*
  Read-only deployment preflight for the Bhayushki blog.

  This script does NOT deploy. It runs the local typecheck, tests, build and a
  Wrangler dry run (no upload), checks the archive and config, then makes
  read-only calls to GitHub and Cloudflare when the tokens are in the
  environment.

  Exit code 1 means a blocking local check failed. Warnings are expected for
  steps that happen after the first deploy: owner password, custom domain,
  Zoho Mail and the 36-hour soak test.
*/
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const ROOT = process.cwd()
const results = []

function record(status, name, detail = '') {
  results.push({ status, name, detail })
  console.log(`${status.padEnd(4)}  ${name}${detail ? ` — ${detail}` : ''}`)
}
const pass = (name, detail = '') => record('PASS', name, detail)
const warn = (name, detail = '') => record('WARN', name, detail)
const fail = (name, detail = '') => record('FAIL', name, detail)
const skip = (name, detail = '') => record('SKIP', name, detail)

function run(label, command, args) {
  console.log(`\n> ${label}`)
  const result = spawnSync(command, args, {
    cwd: ROOT,
    stdio: 'inherit',
    env: process.env,
    timeout: 240_000,
  })
  if (result.status === 0) {
    pass(label)
    return true
  }
  const detail = result.error ? result.error.message : result.signal ? `stopped by ${result.signal}` : `exit code ${result.status}`
  fail(label, detail)
  return false
}

function readJson(path) {
  return JSON.parse(readFileSync(join(ROOT, path), 'utf8'))
}

function walk(dir) {
  if (!existsSync(join(ROOT, dir))) return []
  const out = []
  for (const name of readdirSync(join(ROOT, dir))) {
    const path = join(dir, name)
    if (statSync(join(ROOT, path)).isDirectory()) out.push(...walk(path))
    else out.push(path)
  }
  return out
}

const git = (args) => spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' })

console.log('Bhayushki blog deployment preflight')
console.log('This script does not deploy and does not write remote data.\n')

// ---------------------------------------------------------------------------
// Archive and content
// ---------------------------------------------------------------------------
try {
  const index = readJson('content/index.json')
  const posts = Array.isArray(index) ? index : index.posts
  if (Array.isArray(posts) && posts.length === 27) pass('Archive index', '27 posts')
  else fail('Archive index', `expected 27 posts, got ${Array.isArray(posts) ? posts.length : 'unknown'}`)

  const postFiles = walk('content/posts').filter((p) => p.endsWith('.json'))
  if (postFiles.length === 27) pass('Archive post files', '27 files')
  else fail('Archive post files', `expected 27, got ${postFiles.length}`)

  const uploads = walk('public/uploads')
  if (uploads.length === 13) pass('Imported images', '13 files in public/uploads')
  else warn('Imported images', `expected 13, got ${uploads.length}`)

  const pdfs = walk('tmp/pdfs').filter((p) => p.toLowerCase().endsWith('.pdf'))
  if (pdfs.length === 11) {
    const sizes = pdfs.map((p) => statSync(join(ROOT, p)).size)
    const total = sizes.reduce((a, b) => a + b, 0)
    const largest = Math.max(...sizes)
    pass('Local PDFs', `11 files, ${(total / 1_000_000).toFixed(0)} MB total, largest ${(largest / 1_000_000).toFixed(0)} MB`)
  } else {
    warn('Local PDFs', `expected 11, got ${pdfs.length}; check tmp/pdfs`)
  }

  const pdfLinks = postFiles.flatMap((p) => {
    try {
      const post = readJson(p)
      return Array.isArray(post.files) ? post.files : []
    } catch {
      return []
    }
  })
  if (pdfLinks.length === 11) pass('PDF links in posts', '11 links')
  else warn('PDF links in posts', `expected 11, got ${pdfLinks.length}`)

  const media = walk('content/media')
  if (media.length === 0) pass('GitHub media', '0 editor images; imported images stay in public/uploads')
  else warn('GitHub media', `${media.length} files; check that they are intended`)
} catch (error) {
  fail('Content checks', String(error))
}

// ---------------------------------------------------------------------------
// Worker config
// ---------------------------------------------------------------------------
try {
  const config = readFileSync(join(ROOT, 'wrangler.jsonc'), 'utf8')
  const checks = [
    ['Worker name', '"name": "blog"'],
    ['Worker entry', '"main": "src/worker/index.ts"'],
    ['Assets binding', '"binding": "ASSETS"'],
    ['D1 database', '"database_name": "bhayushki-blog"'],
    ['D1 database id', '"database_id": "1b97c8a0-1aed-4682-8d45-9c701c34af5d"'],
    ['GitHub owner', '"GITHUB_OWNER": "bhayushki"'],
    ['GitHub repo', '"GITHUB_REPO": "bhayushki-blog"'],
    ['GitHub branch', '"GITHUB_BRANCH": "main"'],
    ['PDF base', '"PDF_BASE": "https://github.com/bhayushki/bhayushki-blog/releases/download/pdfs"'],
  ]
  for (const [name, value] of checks) {
    if (config.includes(value)) pass(`Config: ${name}`)
    else fail(`Config: ${name}`, 'missing or different')
  }
  if (config.includes('GITHUB_TOKEN')) fail('Config: no token', 'GITHUB_TOKEN must be a secret, not a plain var')
  else pass('Config: token is not in wrangler.jsonc')
  if (config.includes('bhayushki.dpdns.org')) warn('Custom domain config', 'present; check the ordered rollout')
  else warn('Custom domain config', 'not attached; add it after the owner password')
} catch (error) {
  fail('Worker config', String(error))
}

// ---------------------------------------------------------------------------
// Git and privacy
// ---------------------------------------------------------------------------
const trackedPrivate = git(['ls-files', '.dev.vars', 'tmp', '.wrangler']).stdout.trim()
if (!trackedPrivate) pass('Private paths not tracked')
else fail('Private paths tracked', trackedPrivate)

if (git(['check-ignore', '.dev.vars']).status === 0) pass('.dev.vars is ignored')
else warn('.dev.vars is not ignored', 'check .gitignore before local publishing')

const dirty = git(['status', '--short']).stdout.trim()
if (dirty) warn('Uncommitted files', 'commit the intended files before deploy')
else pass('Git tree clean')

const origin = git(['remote', 'get-url', 'origin']).stdout.trim()
if (origin.includes('github.com/bhayushki/bhayushki-blog')) pass('Git remote', origin)
else warn('Git remote', origin || 'origin is missing')

try {
  const publicFiles = [
    ...walk('content'),
    ...walk('src'),
    ...['README.md', 'MIGRATION.md', 'DOCUMENTATION.md', 'DEPLOYMENT.md']
      .filter((p) => existsSync(join(ROOT, p))),
  ].filter((p) => /\.(md|json|ts|tsx)$/.test(p))
  const personal = []
  for (const path of publicFiles) {
    const text = readFileSync(join(ROOT, path), 'utf8')
    if (/@(gmail|outlook|yahoo|hotmail)\./i.test(text)) personal.push(relative(ROOT, path))
  }
  if (personal.length) fail('Personal email scan', `found in: ${personal.join(', ')}`)
  else pass('Personal email scan', 'no personal email in public content, source or docs')
} catch (error) {
  warn('Personal email scan', String(error))
}

const backups = existsSync(join(ROOT, 'tmp/backups'))
  ? readdirSync(join(ROOT, 'tmp/backups')).filter((n) => n.endsWith('.sql')).sort()
  : []
if (backups.length) pass('Pre-deploy backup', backups.at(-1))
else warn('Pre-deploy backup', 'run a fresh D1 export before the deploy')

// ---------------------------------------------------------------------------
// Environment names (values are never printed)
// ---------------------------------------------------------------------------
for (const name of ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID', 'GITHUB_TOKEN']) {
  if (process.env[name]) pass(`${name} is set`, 'value not shown')
  else warn(`${name} is not set`, 'needed for the remote checks and deploy')
}

// ---------------------------------------------------------------------------
// Local build checks
// ---------------------------------------------------------------------------
run('Typecheck', 'bun', ['run', 'typecheck'])
run('Tests', 'bun', ['test', 'tests'])
const built = run('Build', 'bun', ['run', 'build'])
if (built) run('Worker dry run (no upload)', 'bunx', ['wrangler', 'deploy', '--dry-run', '--outdir', '.wrangler/dry-run-preflight'])
else fail('Worker dry run (no upload)', 'skipped because the build failed')

// ---------------------------------------------------------------------------
// Read-only remote checks
// ---------------------------------------------------------------------------
async function getJson(url, token) {
  try {
    const response = await fetch(url, {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
        'User-Agent': 'bhayushki-deploy-preflight',
      },
      signal: AbortSignal.timeout(12_000),
    })
    let body = null
    try {
      body = await response.json()
    } catch {
      body = null
    }
    return { status: response.status, body }
  } catch (error) {
    return { status: 0, error: String(error) }
  }
}

const config = existsSync(join(ROOT, 'wrangler.jsonc')) ? readFileSync(join(ROOT, 'wrangler.jsonc'), 'utf8') : ''
const dbId = config.match(/"database_id"\s*:\s*"([^"]+)"/)?.[1]

if (process.env.GITHUB_TOKEN) {
  const repo = await getJson('https://api.github.com/repos/bhayushki/bhayushki-blog', process.env.GITHUB_TOKEN)
  if (repo.status === 200) {
    pass('GitHub repository', repo.body?.full_name ?? 'reachable')
    if (repo.body?.permissions?.push) pass('GitHub token can push')
    else warn('GitHub token push permission', 'not reported; check Contents: Read and write')
  } else {
    warn('GitHub repository', repo.error ?? `HTTP ${repo.status}`)
  }

  const release = await getJson('https://api.github.com/repos/bhayushki/bhayushki-blog/releases/tags/pdfs', process.env.GITHUB_TOKEN)
  if (release.status === 200) {
    const assets = release.body?.assets?.length ?? 0
    if (assets >= 11) pass('PDF release', `${assets} assets`)
    else warn('PDF release', `${assets} assets; expected 11`)
  } else {
    warn('PDF release', release.error ?? `HTTP ${release.status}`)
  }
} else {
  skip('GitHub checks', 'GITHUB_TOKEN is not set')
}

if (process.env.CLOUDFLARE_API_TOKEN && process.env.CLOUDFLARE_ACCOUNT_ID) {
  const token = process.env.CLOUDFLARE_API_TOKEN
  const account = process.env.CLOUDFLARE_ACCOUNT_ID
  const api = 'https://api.cloudflare.com/client/v4'

  const verify = await getJson(`${api}/user/tokens/verify`, token)
  if (verify.status === 200 && verify.body?.success) pass('Cloudflare token active')
  else warn('Cloudflare token', verify.error ?? `HTTP ${verify.status}`)

  if (dbId) {
    const db = await getJson(`${api}/accounts/${account}/d1/database/${dbId}`, token)
    if (db.status === 200 && db.body?.success) pass('Remote D1 visible', db.body?.result?.name ?? 'bhayushki-blog')
    else warn('Remote D1', db.error ?? `HTTP ${db.status}`)
  } else {
    fail('Remote D1', 'database id not found in wrangler.jsonc')
  }

  const zone = await getJson(`${api}/zones?name=bhayushki.dpdns.org`, token)
  const zoneRow = zone.status === 200 ? zone.body?.result?.[0] : null
  if (zoneRow?.status === 'active') pass('Domain zone active', 'bhayushki.dpdns.org')
  else warn('Domain zone', zone.error ?? zoneRow?.status ?? `HTTP ${zone.status}`)

  if (zoneRow?.id) {
    const records = await getJson(`${api}/zones/${zoneRow.id}/dns_records?name=bhayushki.dpdns.org`, token)
    if (records.status === 200) {
      const addresses = (records.body?.result ?? []).filter((r) => r.type === 'A' || r.type === 'AAAA')
      if (addresses.length === 0) warn('Root DNS', 'no A/AAAA yet; the custom domain attach creates it')
      else pass('Root DNS', 'A/AAAA record present')
    } else {
      warn('Root DNS', records.error ?? `HTTP ${records.status}`)
    }
  }

  const worker = await getJson(`${api}/accounts/${account}/workers/scripts/blog`, token)
  if (worker.status === 200) warn('Worker name', 'a Worker named blog already exists; check it before deploy')
  else if (worker.status === 404) pass('Worker not deployed yet', 'first deploy is still pending')
  else warn('Worker check', worker.error ?? `HTTP ${worker.status}`)

  const domains = await getJson(`${api}/accounts/${account}/workers/domains`, token)
  if (domains.status === 200) {
    const attached = (domains.body?.result ?? []).some((d) => d.hostname === 'bhayushki.dpdns.org')
    if (attached) warn('Custom domain', 'already attached; check the owner setup order')
    else warn('Custom domain', 'not attached; attach it after the owner password')
  } else {
    warn('Custom domain', domains.error ?? `HTTP ${domains.status}`)
  }
} else {
  skip('Cloudflare checks', 'CLOUDFLARE_API_TOKEN or CLOUDFLARE_ACCOUNT_ID is not set')
}

// ---------------------------------------------------------------------------
// Owner password: read the admin table with a SELECT. No writes.
// ---------------------------------------------------------------------------
function ownerPasswordState() {
  try {
    const config = readFileSync(join(ROOT, 'wrangler.jsonc'), 'utf8')
    const database = config.match(/"database_name"\s*:\s*"([^"]+)"/)?.[1]
    if (!database) return { ok: false, detail: 'database name not found in wrangler.jsonc' }
    const result = spawnSync(
      'bunx',
      [
        'wrangler',
        'd1',
        'execute',
        database,
        '--remote',
        '--json',
        '--command',
        "SELECT role, (password IS NOT NULL AND password <> '') AS has_password FROM admins ORDER BY slot",
      ],
      { cwd: ROOT, encoding: 'utf8', timeout: 120_000, env: process.env },
    )
    if (result.error) return { ok: false, detail: result.error.message }
    const text = result.stdout ?? ''
    const start = text.search(/[[{]/)
    if (start === -1) return { ok: false, detail: `wrangler returned no JSON${result.status ? ` (exit ${result.status})` : ''}` }
    const isArray = text[start] === '['
    const end = isArray ? text.lastIndexOf(']') : text.lastIndexOf('}')
    if (end <= start) return { ok: false, detail: 'wrangler returned cut JSON' }
    const parsed = JSON.parse(text.slice(start, end + 1))
    if (!isArray) {
      const detail = parsed?.error?.notes?.map((note) => note.text).join('; ') || parsed?.error?.text || 'wrangler error'
      return { ok: false, detail }
    }
    const rows = parsed[0]?.results ?? []
    const owner = rows.find((row) => row.role === 'owner')
    if (!owner) return { ok: false, detail: 'no owner row in the admin table' }
    return { ok: true, set: !!owner.has_password }
  } catch (error) {
    return { ok: false, detail: String(error) }
  }
}

const ownerPassword = ownerPasswordState()
if (!ownerPassword.ok) {
  warn('Owner password', `could not check: ${ownerPassword.detail}`)
} else if (ownerPassword.set) {
  pass('Owner password — set; the /admin setup page is closed')
} else {
  warn('Owner password — not set; the /admin setup page is open. Set it now.')
}

// ---------------------------------------------------------------------------
// Expected post-deploy work
// ---------------------------------------------------------------------------
warn('Zoho Mail', 'deferred to mid-March 2027')
warn('Worker secret', 'verify GITHUB_TOKEN with: bunx wrangler secret list')

const failures = results.filter((r) => r.status === 'FAIL')
const warnings = results.filter((r) => r.status === 'WARN')
const passes = results.filter((r) => r.status === 'PASS')
console.log(`\nPreflight: ${passes.length} passed, ${warnings.length} warnings, ${failures.length} failed.`)
if (failures.length) {
  console.log('Fix every FAIL item before the deploy.')
  process.exitCode = 1
} else {
  console.log('No blocking failure. This preflight did not deploy the site.')
}
