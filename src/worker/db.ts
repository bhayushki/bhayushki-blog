import { POSTS, type Post } from '../data'

/*
  D1 access for the Worker: the post archive, the five admin accounts and
  their sessions.

  A fresh database sets itself up on the first request (tables + seed), so a
  deployment only needs the DB binding. Until a binding exists, the site keeps
  serving the posts bundled in src/wordpress.ts.
*/
export interface Env {
  ASSETS: Fetcher
  DB?: D1Database
  /** Public folder that holds the PDFs (GitHub Releases, for example). */
  PDF_BASE?: string
  /** GitHub archive. GITHUB_TOKEN is a secret; the rest are plain vars. */
  GITHUB_TOKEN?: string
  GITHUB_OWNER?: string
  GITHUB_REPO?: string
  GITHUB_BRANCH?: string
}

export interface AdminRow {
  id: string
  slot: number
  username: string
  email: string
  role: 'owner' | 'admin'
  password: string | null
  created_at: string
}

export interface PublicAdmin {
  id: string
  username: string
  email: string
  role: 'owner' | 'admin'
  active: boolean
}

interface PostRow {
  slug: string
  title: string
  dek: string
  category: string
  section: string
  tags: string
  author: string
  published_on: string
  cover: string
  body: string
  hero: number
}

const now = () => new Date().toISOString()

const SEED_ADMINS: AdminRow[] = [
  { id: 'admin-1', slot: 1, username: 'Admin', email: 'owner@example.invalid', role: 'owner', password: null, created_at: '2026-12-10' },
  { id: 'admin-2', slot: 2, username: 'Admin 2', email: '', role: 'admin', password: null, created_at: '2026-12-10' },
  { id: 'admin-3', slot: 3, username: 'Admin 3', email: '', role: 'admin', password: null, created_at: '2026-12-10' },
  { id: 'admin-4', slot: 4, username: 'Admin 4', email: '', role: 'admin', password: null, created_at: '2026-12-10' },
  { id: 'admin-5', slot: 5, username: 'Admin 5', email: '', role: 'admin', password: null, created_at: '2026-12-10' },
]

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS posts (
    slug TEXT PRIMARY KEY, title TEXT NOT NULL, dek TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'blog', section TEXT NOT NULL DEFAULT 'blog',
    tags TEXT NOT NULL DEFAULT '[]', author TEXT NOT NULL DEFAULT 'bhayushki',
    published_on TEXT NOT NULL, cover TEXT NOT NULL, body TEXT NOT NULL DEFAULT '[]',
    hero INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS posts_date ON posts (published_on DESC)',
  `CREATE TABLE IF NOT EXISTS admins (
    id TEXT PRIMARY KEY, slot INTEGER NOT NULL UNIQUE, username TEXT NOT NULL,
    email TEXT NOT NULL DEFAULT '', role TEXT NOT NULL DEFAULT 'admin',
    password TEXT, created_at TEXT NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS admins_email ON admins (lower(email)) WHERE email <> ''`,
  `CREATE UNIQUE INDEX IF NOT EXISTS admins_username ON admins (lower(username))`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY, admin_id TEXT NOT NULL,
    expires_at TEXT NOT NULL, created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  // Images uploaded from the editor. D1 allows 2 MB per row; the browser
  // shrinks large photos before upload, so they stay well under that.
  `CREATE TABLE IF NOT EXISTS media (
    id TEXT PRIMARY KEY, content_type TEXT NOT NULL, bytes INTEGER NOT NULL,
    data BLOB NOT NULL, created_at TEXT NOT NULL
  )`,
]

let ready = false

/** Create the tables and seed the archive once per database. */
export async function ensureDb(db: D1Database): Promise<void> {
  if (ready) return
  await db.batch(SCHEMA.map((sql) => db.prepare(sql)))
  const seeded = await db.prepare("SELECT value FROM settings WHERE key = 'seeded'").first<{ value: string }>()
  if (!seeded) {
    const stamp = now()
    const insertPost = db.prepare(
      `INSERT OR IGNORE INTO posts
        (slug, title, dek, category, section, tags, author, published_on, cover, body, hero, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    const insertAdmin = db.prepare(
      "INSERT OR IGNORE INTO admins (id, slot, username, email, role, password, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    )
    const batch = [
      ...POSTS.map((p) =>
        insertPost.bind(
          p.slug,
          p.title,
          p.dek,
          p.category,
          p.section,
          JSON.stringify(p.tags),
          p.author,
          p.date,
          JSON.stringify(p.cover),
          JSON.stringify(p.body),
          p.hero ? 1 : 0,
          stamp,
          stamp,
        ),
      ),
      ...SEED_ADMINS.map((a) => insertAdmin.bind(a.id, a.slot, a.username, a.email, a.role, a.password, a.created_at)),
      db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('seeded', ?)").bind(stamp),
    ]
    await db.batch(batch)
  }
  ready = true
}

// ---------------------------------------------------------------------------
// Posts
// ---------------------------------------------------------------------------
function toPost(row: PostRow): Post {
  const post: Post = {
    slug: row.slug,
    title: row.title,
    dek: row.dek,
    category: row.category as Post['category'],
    section: 'blog',
    tags: JSON.parse(row.tags) as string[],
    author: row.author,
    date: row.published_on,
    cover: JSON.parse(row.cover) as Post['cover'],
    body: JSON.parse(row.body) as Post['body'],
  }
  if (row.hero) post.hero = true
  return post
}

export async function allPosts(db: D1Database): Promise<Post[]> {
  await ensureDb(db)
  const { results } = await db.prepare('SELECT * FROM posts ORDER BY published_on DESC').all<PostRow>()
  return results.map(toPost)
}

export async function findPost(db: D1Database, slug: string): Promise<Post | null> {
  await ensureDb(db)
  const row = await db.prepare('SELECT * FROM posts WHERE slug = ?').bind(slug).first<PostRow>()
  return row ? toPost(row) : null
}

export async function savePost(db: D1Database, post: Post): Promise<void> {
  await ensureDb(db)
  const stamp = now()
  await db
    .prepare(
      `INSERT INTO posts
        (slug, title, dek, category, section, tags, author, published_on, cover, body, hero, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'blog', ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(slug) DO UPDATE SET
        title = excluded.title, dek = excluded.dek, category = excluded.category,
        tags = excluded.tags, author = excluded.author, published_on = excluded.published_on,
        cover = excluded.cover, body = excluded.body, hero = excluded.hero, updated_at = excluded.updated_at`,
    )
    .bind(
      post.slug,
      post.title,
      post.dek,
      post.category,
      JSON.stringify(post.tags),
      post.author,
      post.date,
      JSON.stringify(post.cover),
      JSON.stringify(post.body),
      post.hero ? 1 : 0,
      stamp,
      stamp,
    )
    .run()
}

export async function removePost(db: D1Database, slug: string): Promise<void> {
  await ensureDb(db)
  await db.prepare('DELETE FROM posts WHERE slug = ?').bind(slug).run()
}

// ---------------------------------------------------------------------------
// Images: stored in D1, served from /media/…
// ---------------------------------------------------------------------------
export interface MediaRow {
  id: string
  content_type: string
  bytes: number
  /** D1 returns a BLOB as an ArrayBuffer in Workers and as bytes in local dev. */
  data: ArrayBuffer | Uint8Array | number[]
}

export async function saveMedia(db: D1Database, id: string, contentType: string, data: ArrayBuffer): Promise<void> {
  await ensureDb(db)
  await db
    .prepare('INSERT INTO media (id, content_type, bytes, data, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(id, contentType, data.byteLength, data, now())
    .run()
}

export async function getMedia(db: D1Database, id: string): Promise<MediaRow | null> {
  await ensureDb(db)
  return db.prepare('SELECT id, content_type, bytes, data FROM media WHERE id = ?').bind(id).first<MediaRow>()
}

// ---------------------------------------------------------------------------
// Admins and sessions
// ---------------------------------------------------------------------------
export async function allAdmins(db: D1Database): Promise<AdminRow[]> {
  await ensureDb(db)
  const { results } = await db.prepare('SELECT * FROM admins ORDER BY slot').all<AdminRow>()
  return results
}

export const publicAdmin = (a: AdminRow): PublicAdmin => ({
  id: a.id,
  username: a.username,
  email: a.email,
  role: a.role,
  active: !!a.email && !!a.password,
})

// PBKDF2-SHA-256, 60k rounds. The iteration count is stored with the hash, so
// it can be raised later without breaking existing passwords.
const ROUNDS = 60_000
const enc = new TextEncoder()

function toB64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf)
  let out = ''
  for (const b of bytes) out += String.fromCharCode(b)
  return btoa(out)
}

function fromB64(s: string): Uint8Array {
  const bin = atob(s)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

async function derive(password: string, salt: Uint8Array, rounds: number): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: salt as BufferSource, iterations: rounds, hash: 'SHA-256' }, key, 256)
  return toB64(bits)
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const hash = await derive(password, salt, ROUNDS)
  return `pbkdf2:${ROUNDS}:${toB64(salt.buffer as ArrayBuffer)}:${hash}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [alg, rounds, salt, hash] = stored.split(':')
  if (alg !== 'pbkdf2' || !rounds || !salt || !hash) return false
  return (await derive(password, fromB64(salt), Number(rounds))) === hash
}

export async function sha256(value: string): Promise<string> {
  return toB64(await crypto.subtle.digest('SHA-256', enc.encode(value)))
}

export function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return toB64(bytes.buffer as ArrayBuffer).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

const SESSION_DAYS = 30

export async function createSession(db: D1Database, adminId: string): Promise<string> {
  await ensureDb(db)
  const token = newToken()
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000).toISOString()
  await db
    .prepare('INSERT INTO sessions (token_hash, admin_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
    .bind(await sha256(token), adminId, expires, now())
    .run()
  return token
}

export async function adminForToken(db: D1Database, token: string | undefined): Promise<AdminRow | null> {
  if (!token) return null
  await ensureDb(db)
  const row = await db
    .prepare(
      `SELECT a.* FROM sessions s JOIN admins a ON a.id = s.admin_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .bind(await sha256(token), now())
    .first<AdminRow>()
  return row ?? null
}

export async function destroySession(db: D1Database, token: string | undefined): Promise<void> {
  if (!token) return
  await ensureDb(db)
  await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run()
}

/**
 * Sign out every session for an account. When keepToken is given, the session
 * with that token stays; an admin who changes their own password keeps the
 * session they are using.
 */
export async function revokeOtherSessions(db: D1Database, adminId: string, keepToken: string | undefined): Promise<void> {
  await ensureDb(db)
  if (keepToken) {
    await db
      .prepare('DELETE FROM sessions WHERE admin_id = ? AND token_hash <> ?')
      .bind(adminId, await sha256(keepToken))
      .run()
  } else {
    await db.prepare('DELETE FROM sessions WHERE admin_id = ?').bind(adminId).run()
  }
}

export async function cleanupSessions(db: D1Database): Promise<void> {
  await ensureDb(db)
  await db.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now()).run()
}
