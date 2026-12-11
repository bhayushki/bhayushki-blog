import { Hono, type Context } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'

import {
  allTags,
  AUTHORS,
  authorById,
  byDateDesc,
  categoryById,
  categoryLabel,
  CATEGORIES,
  POSTS,
  postBySlug,
  PHOTOS,
  SITE,
  tagSlug,
  type Post,
} from '../data'
import { WP_REDIRECTS } from '../wordpress'
import {
  adminForToken,
  allAdmins,
  revokeOtherSessions,
  allPosts,
  createSession,
  destroySession,
  findPost,
  getMedia,
  hashPassword,
  publicAdmin,
  removePost,
  saveMedia,
  savePost,
  verifyPassword,
  type AdminRow,
  type Env,
} from './db'
import { githubConfig, syncDeleteToGitHub, syncPostToGitHub, type GitHubSync } from './github'

// The Worker in front of the static site. Posts, accounts and sessions live in
// D1; feeds, the sitemap and per-URL share cards read the same rows. Without a
// DB binding the site still works from the bundled WordPress archive.
const app = new Hono<{ Bindings: Env }>()

const SESSION = 'ch_session'
const SESSION_MAX_AGE = 30 * 86_400
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
const rfc822 = (iso: string) => new Date(`${iso}T12:00:00Z`).toUTCString()
const today = () => new Date().toISOString().slice(0, 10)

const smallBody = bodyLimit({ maxSize: 256 * 1024, onError: (c) => c.json({ error: 'Request is too large.' }, 413) })
app.use('/api/*', (c, next) => (c.req.path === '/api/media' ? next() : smallBody(c, next)))

// Writes carry a header that a cross-site form cannot set and a cross-origin
// fetch cannot send without a CORS preflight (which this Worker never allows).
// The session cookie is SameSite=Lax as well.
app.use('/api/*', async (c, next) => {
  if (c.req.method !== 'GET' && c.req.method !== 'HEAD' && c.req.header('x-requested-with') !== 'fetch') {
    return c.json({ error: 'Missing request header.' }, 403)
  }
  await next()
})

// Old WordPress permalinks (/2023/09/04/monday/…) keep working.
app.use('*', async (c, next) => {
  if (c.req.method === 'GET') {
    let path = ''
    try {
      path = decodeURIComponent(new URL(c.req.url).pathname)
    } catch {
      path = new URL(c.req.url).pathname
    }
    const slug = WP_REDIRECTS[path]
    if (slug) return c.redirect(`/blog/${slug}`, 301)
  }
  await next()
})

app.get('/api/health', (c) => c.json({ ok: true, db: !!c.env.DB, github: !!githubConfig(c.env) }))

// ---------------------------------------------------------------------------
// Public posts
// ---------------------------------------------------------------------------
app.get('/api/posts', async (c) => {
  if (!c.env.DB) return c.json({ posts: POSTS, db: false })
  try {
    const posts = await allPosts(c.env.DB)
    return c.json({ posts, db: true })
  } catch {
    return c.json({ posts: POSTS, db: false })
  }
})

app.get('/api/posts/:slug', async (c) => {
  const slug = c.req.param('slug')
  const post = c.env.DB ? await findPost(c.env.DB, slug).catch(() => null) : postBySlug(slug)
  return post ? c.json({ post }) : c.json({ error: 'That post does not exist.' }, 404)
})

// ---------------------------------------------------------------------------
// Admin auth
// ---------------------------------------------------------------------------
function cookieOptions(c: { req: { url: string } }) {
  return {
    httpOnly: true,
    sameSite: 'Lax' as const,
    path: '/',
    secure: new URL(c.req.url).protocol === 'https:',
    maxAge: SESSION_MAX_AGE,
  }
}

app.get('/api/me', async (c) => {
  if (!c.env.DB) return c.json({ db: false, setup: false, admin: null })
  const admins = await allAdmins(c.env.DB)
  const owner = admins.find((a) => a.role === 'owner')
  const session = await adminForToken(c.env.DB, getCookie(c, SESSION))
  return c.json({ db: true, setup: !!owner && !owner.password, admin: session ? publicAdmin(session) : null })
})

app.post('/api/setup', async (c) => {
  if (!c.env.DB) return c.json({ error: 'The database is not connected.' }, 503)
  const body = await c.req.json<{ password?: string }>().catch(() => null)
  const password = typeof body?.password === 'string' ? body.password : ''
  if (password.length < 8) return c.json({ error: 'Use at least 8 characters.' }, 400)
  const admins = await allAdmins(c.env.DB)
  const owner = admins.find((a) => a.role === 'owner')
  if (!owner) return c.json({ error: 'The owner account is missing.' }, 500)
  if (owner.password) return c.json({ error: 'Setup is done. Sign in instead.' }, 409)
  await c.env.DB.prepare('UPDATE admins SET password = ? WHERE id = ?').bind(await hashPassword(password), owner.id).run()
  setCookie(c, SESSION, await createSession(c.env.DB, owner.id), cookieOptions(c))
  return c.json({ admin: publicAdmin({ ...owner, password: 'set' }) })
})

app.post('/api/sign-in', async (c) => {
  const body = await c.req.json<{ identifier?: string; password?: string }>().catch(() => null)
  const identifier = typeof body?.identifier === 'string' ? body.identifier.trim().toLowerCase() : ''
  const password = typeof body?.password === 'string' ? body.password : ''
  if (!identifier || !password) return c.json({ error: 'Enter your email or username and your password.' }, 400)
  if (!c.env.DB) return c.json({ error: 'The database is not connected.' }, 503)
  const admins = await allAdmins(c.env.DB)
  const admin = admins.find((a) => (a.email && a.email.toLowerCase() === identifier) || a.username.toLowerCase() === identifier)
  if (!admin || !admin.email || !admin.password) return c.json({ error: 'That email, username or password is not correct.' }, 401)
  if (!(await verifyPassword(password, admin.password))) return c.json({ error: 'That email, username or password is not correct.' }, 401)
  setCookie(c, SESSION, await createSession(c.env.DB, admin.id), cookieOptions(c))
  return c.json({ admin: publicAdmin(admin) })
})

app.post('/api/sign-out', async (c) => {
  if (c.env.DB) await destroySession(c.env.DB, getCookie(c, SESSION))
  deleteCookie(c, SESSION, { path: '/' })
  return c.json({ ok: true })
})

// ---------------------------------------------------------------------------
// Admin team and publishing
// ---------------------------------------------------------------------------
async function requireAdmin(c: Context<{ Bindings: Env }>): Promise<AdminRow | null> {
  if (!c.env.DB) return null
  return adminForToken(c.env.DB, getCookie(c, SESSION))
}

app.get('/api/team', async (c) => {
  const admin = await requireAdmin(c)
  if (!admin) return c.json({ error: 'Sign in first.' }, 401)
  // Owner-only: other admins must not see the account list.
  if (admin.role !== 'owner') return c.json({ error: 'Only the owner can see the team.' }, 403)
  const admins = await allAdmins(c.env.DB!)
  return c.json({ admins: admins.map(publicAdmin) })
})

app.patch('/api/team/:id', async (c) => {
  const admin = await requireAdmin(c)
  if (!admin) return c.json({ error: 'Sign in first.' }, 401)
  const id = c.req.param('id')
  // Owner-only for other accounts. An admin may still edit their own account.
  if (admin.role !== 'owner' && admin.id !== id) {
    return c.json({ error: 'Only the owner can edit another account.' }, 403)
  }
  const admins = await allAdmins(c.env.DB!)
  const target = admins.find((a) => a.id === id)
  if (!target) return c.json({ error: 'That account does not exist.' }, 404)
  const body = await c.req.json<{ username?: unknown; email?: unknown; password?: unknown }>().catch(() => null)
  if (!body) return c.json({ error: 'Send a JSON body.' }, 400)

  let username = target.username
  let email = target.email
  let password = target.password
  let passwordChanged = false

  if (typeof body.username === 'string') {
    username = body.username.trim()
    if (username.length < 2 || username.length > 40) return c.json({ error: 'Use a name between 2 and 40 characters.' }, 400)
    if (admins.some((a) => a.id !== id && a.username.toLowerCase() === username.toLowerCase())) return c.json({ error: 'Another account uses that username.' }, 409)
  }
  if (typeof body.email === 'string') {
    email = body.email.trim().toLowerCase()
    if (target.role === 'owner' && !email) return c.json({ error: 'The owner account needs an email to sign in.' }, 400)
    if (email && !EMAIL.test(email)) return c.json({ error: 'Enter a valid email address.' }, 400)
    if (admins.some((a) => a.id !== id && a.email.toLowerCase() === email)) return c.json({ error: 'Another account uses that email.' }, 409)
  }
  if (typeof body.password === 'string' && body.password) {
    if (body.password.length < 8) return c.json({ error: 'Use at least 8 characters.' }, 400)
    password = await hashPassword(body.password)
    passwordChanged = true
  }

  await c.env.DB!.prepare('UPDATE admins SET username = ?, email = ?, password = ? WHERE id = ?').bind(username, email, password, id).run()
  if (passwordChanged) {
    // End the other sessions for that account. A self-edit keeps the session
    // that made the change; the owner editing another account ends them all.
    await revokeOtherSessions(c.env.DB!, id, admin.id === id ? getCookie(c, SESSION) : undefined)
  }
  const list = await allAdmins(c.env.DB!)
  const saved = list.find((a) => a.id === id)!
  // Only the owner gets the full list back; a self-edit returns one account.
  return c.json(admin.role === 'owner' ? { admin: publicAdmin(saved), admins: list.map(publicAdmin) } : { admin: publicAdmin(saved) })
})

function validPost(value: unknown): value is Post {
  if (!value || typeof value !== 'object') return false
  const p = value as Partial<Post>
  return (
    typeof p.slug === 'string' &&
    SLUG.test(p.slug) &&
    typeof p.title === 'string' &&
    p.title.trim().length >= 3 &&
    typeof p.dek === 'string' &&
    typeof p.date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(p.date) &&
    typeof p.category === 'string' &&
    !!CATEGORIES.find((x) => x.id === p.category) &&
    typeof p.author === 'string' &&
    !!AUTHORS.find((a) => a.id === p.author) &&
    Array.isArray(p.tags) &&
    p.tags.every((t) => typeof t === 'string') &&
    !!p.cover &&
    typeof p.cover === 'object' &&
    Array.isArray(p.body) &&
    p.body.length > 0
  )
}

// Images for new posts are stored in D1 (free plan, no card), served back
// from /media/… and copied to GitHub when the post is published. The browser
// shrinks big photos before the upload, because a D1 row holds at most 2 MB.
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
const IMAGE_MAX = 1_800_000

app.post('/api/media', async (c) => {
  const admin = await requireAdmin(c)
  if (!admin) return c.json({ error: 'Sign in first.' }, 401)
  if (!c.env.DB) return c.json({ error: 'The database is not connected.' }, 503)
  const form = await c.req.raw.formData().catch(() => null)
  const file = form?.get('file')
  if (!(file instanceof File)) return c.json({ error: 'Choose an image file.' }, 400)
  if (!IMAGE_TYPES.includes(file.type)) return c.json({ error: 'Use a JPG, PNG, WebP, GIF or AVIF image.' }, 415)
  if (file.size > IMAGE_MAX) return c.json({ error: 'Use an image smaller than 1.8 MB.' }, 413)
  const id = crypto.randomUUID()
  await saveMedia(c.env.DB, id, file.type, await file.arrayBuffer())
  return c.json({ url: `/media/${id}` })
})

app.post('/api/admin/posts', async (c) => {
  const admin = await requireAdmin(c)
  if (!admin) return c.json({ error: 'Sign in first.' }, 401)
  const body = await c.req.json<{ post?: unknown }>().catch(() => null)
  if (!validPost(body?.post)) return c.json({ error: 'Check the title, slug, date and body.' }, 400)

  const post: Post = {
    ...body.post,
    tags: body.post.tags.map((t) => t.trim()).filter(Boolean).slice(0, 12),
    section: 'blog',
  }
  const existing = await allPosts(c.env.DB!)
  const editing = existing.some((p) => p.slug === post.slug)
  const posts = [post, ...existing.filter((p) => p.slug !== post.slug)]

  if (!githubConfig(c.env)) {
    return c.json({ error: 'GitHub is not connected. Add the GITHUB_TOKEN secret before publishing.' }, 503)
  }

  let github: GitHubSync
  try {
    github = await syncPostToGitHub(c.env, post, posts, editing)
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : 'Could not save the post to GitHub.' }, 502)
  }

  await savePost(c.env.DB!, post)
  return c.json({ post, github })
})

app.delete('/api/admin/posts/:slug', async (c) => {
  const admin = await requireAdmin(c)
  if (!admin) return c.json({ error: 'Sign in first.' }, 401)
  const slug = c.req.param('slug')
  const existing = await allPosts(c.env.DB!)
  if (!existing.some((p) => p.slug === slug)) return c.json({ error: 'That post does not exist.' }, 404)
  const remaining = existing.filter((p) => p.slug !== slug)

  if (!githubConfig(c.env)) {
    return c.json({ error: 'GitHub is not connected. Add the GITHUB_TOKEN secret before deleting.' }, 503)
  }

  let github: GitHubSync
  try {
    github = await syncDeleteToGitHub(c.env, slug, remaining)
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : 'Could not remove the post from GitHub.' }, 502)
  }

  await removePost(c.env.DB!, slug)
  return c.json({ ok: true, github })
})

// Unknown API paths answer with JSON, never with the app's HTML shell.
app.all('/api/*', (c) => c.json({ error: 'Not found.' }, 404))

// ---------------------------------------------------------------------------
// Files: images from D1, and PDFs that live on a free file host.
// ---------------------------------------------------------------------------
app.get('/media/:id', async (c) => {
  if (!c.env.DB) return c.text('Not found.', 404)
  const row = await getMedia(c.env.DB, c.req.param('id')).catch(() => null)
  if (!row) return c.text('Not found.', 404)
  const bytes =
    row.data instanceof ArrayBuffer ? new Uint8Array(row.data) : row.data instanceof Uint8Array ? row.data : Uint8Array.from(row.data)
  return new Response(bytes.buffer as ArrayBuffer, {
    headers: {
      'content-type': row.content_type,
      'content-length': String(row.bytes),
      'cache-control': 'public, max-age=31536000, immutable',
      etag: `"${row.id}"`,
      'x-content-type-options': 'nosniff',
    },
  })
})

// The imported posts link to /files/pdfs/<name>. Send the browser to the
// public folder that holds the files (set PDF_BASE in wrangler.jsonc).
app.get('/files/pdfs/:name', (c) => {
  const base = (c.env.PDF_BASE ?? '').trim().replace(/\/+$/, '')
  if (!base) return c.text('This PDF is not connected yet.', 503)
  return c.redirect(`${base}/${encodeURIComponent(c.req.param('name'))}`, 302)
})

// ---------------------------------------------------------------------------
// Feeds and sitemap
// ---------------------------------------------------------------------------
async function postsFor(db: D1Database | undefined): Promise<Post[]> {
  if (!db) return POSTS
  return allPosts(db).catch(() => POSTS)
}

app.get('/rss.xml', async (c) => {
  const origin = new URL(c.req.url).origin
  const topic = c.req.query('topic')
  const category = topic ? categoryById(topic) : undefined
  if (topic && !category) return c.text('Unknown topic', 404)
  const posts = (await postsFor(c.env.DB)).filter((p) => !category || p.category === category.id).sort(byDateDesc).slice(0, 30)
  const title = category ? `${SITE.name}: ${category.label}` : SITE.name
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${esc(title)}</title>
<link>${origin}${category ? `/topics/${category.id}` : '/'}</link>
<description>${esc(category?.blurb ?? SITE.tagline)}</description>
<language>en-us</language>
<atom:link href="${origin}/rss.xml${category ? `?topic=${category.id}` : ''}" rel="self" type="application/rss+xml"/>
${posts
  .map(
    (p) => `<item>
<title>${esc(p.title)}</title>
<link>${origin}/blog/${p.slug}</link>
<guid isPermaLink="true">${origin}/blog/${p.slug}</guid>
<pubDate>${rfc822(p.date)}</pubDate>
<dc:creator xmlns:dc="http://purl.org/dc/elements/1.1/">${esc(authorById(p.author)?.name ?? '')}</dc:creator>
<category>${esc(categoryLabel(p.category))}</category>
<description>${esc(p.dek)}</description>
</item>`,
  )
  .join('\n')}
</channel>
</rss>`
  return c.body(xml, 200, { 'content-type': 'application/rss+xml; charset=utf-8', 'cache-control': 'public, max-age=600' })
})

app.get('/sitemap.xml', async (c) => {
  const origin = new URL(c.req.url).origin
  const posts = await postsFor(c.env.DB)
  const latest = [...posts].sort(byDateDesc)[0]?.date ?? today()
  const urls: [string, string?][] = [
    ['/', latest],
    ['/blog', latest],
    ['/saved'],
    ...posts.map((p): [string, string] => [`/blog/${p.slug}`, p.date]),
    ...CATEGORIES.map((x): [string] => [`/topics/${x.id}`]),
    ...allTags(posts).map((t): [string] => [`/tags/${tagSlug(t)}`]),
    ...AUTHORS.map((a): [string] => [`/authors/${a.id}`]),
  ]
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(([path, mod]) => `<url><loc>${origin}${path}</loc>${mod ? `<lastmod>${mod}</lastmod>` : ''}</url>`).join('\n')}
</urlset>`
  return c.body(xml, 200, { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' })
})

app.get('/robots.txt', (c) => c.text(`User-agent: *\nAllow: /\nSitemap: ${new URL(c.req.url).origin}/sitemap.xml\n`))

// ---------------------------------------------------------------------------
// HTML: share-card meta per URL, and a 404 status for unknown pages.
// ---------------------------------------------------------------------------
interface PageMeta {
  title: string
  description: string
  image: string
  type: 'website' | 'article'
}

async function metaFor(path: string, db: D1Database | undefined): Promise<PageMeta | null> {
  const base = { description: SITE.tagline, image: SITE.shareImage, type: 'website' as const }
  const parts = path.replace(/\/+$/, '').split('/').filter(Boolean).map(decodeURIComponent)
  const [a, b, extra] = parts
  if (extra) return null
  if (!a) return { ...base, title: SITE.name }
  const statics: Record<string, string> = { blog: 'Blog', saved: 'Saved posts', admin: 'Admin desk' }
  if (!b) return statics[a] ? { ...base, title: statics[a] } : null
  if (a === 'blog') {
    const post = (db ? await findPost(db, b).catch(() => null) : null) ?? postBySlug(b)
    if (!post) return null
    const image = 'photo' in post.cover ? PHOTOS[post.cover.photo] : 'src' in post.cover ? post.cover.src : SITE.shareImage
    return { title: post.title, description: post.dek, image, type: 'article' }
  }
  if (a === 'topics') {
    const cat = categoryById(b)
    return cat ? { ...base, title: cat.label, description: cat.blurb } : null
  }
  if (a === 'tags') {
    const tag = allTags(await postsFor(db)).find((t) => tagSlug(t) === b)
    return tag ? { ...base, title: `#${tag}` } : null
  }
  if (a === 'authors') {
    const author = authorById(b)
    return author ? { ...base, title: author.name, description: author.bio } : null
  }
  return null
}

app.get('*', async (c) => {
  const path = decodeURIComponent(new URL(c.req.url).pathname)
  const meta = await metaFor(path, c.env.DB)
  const asset = await c.env.ASSETS.fetch(c.req.raw)
  const type = asset.headers.get('content-type') ?? ''
  if (!type.includes('text/html')) return asset

  const html = await asset.text()
  if (!meta) {
    return new Response(html, { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } })
  }

  const origin = new URL(c.req.url).origin
  const image = new URL(meta.image, origin).href
  const title = `${meta.title} | ${SITE.name}`
  const tags = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(meta.description)}">`,
    `<meta property="og:title" content="${esc(meta.title)}">`,
    `<meta property="og:description" content="${esc(meta.description)}">`,
    `<meta property="og:type" content="${meta.type}">`,
    `<meta property="og:url" content="${esc(origin + path)}">`,
    `<meta property="og:image" content="${esc(image)}">`,
    `<meta property="og:site_name" content="${esc(SITE.name)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${esc(meta.title)}">`,
    `<meta name="twitter:description" content="${esc(meta.description)}">`,
    `<meta name="twitter:image" content="${esc(image)}">`,
  ].join('\n')

  const withMeta = html.replace(/<meta name="description"[^>]*>\s*/i, '').replace(/<title>[\s\S]*?<\/title>/, tags)

  return new Response(withMeta, {
    status: asset.status,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=60' },
  })
})

export default app
