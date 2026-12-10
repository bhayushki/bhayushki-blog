import {
  buildIndex,
  buildPostArchive,
  bytesFromMedia,
  commitToGitHub,
  INDEX_PATH,
  mediaPath,
  postPath,
} from '../src/worker/github.ts'

/*
  One-time (and repeatable) export of the live D1 archive to GitHub.

  Usage:
    CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... GITHUB_TOKEN=... \
      bun run github:export

  It reads D1 through the Cloudflare API, builds the same content/ files that a
  publish writes, and makes one commit. It does not print secrets.
*/

const account = process.env.CLOUDFLARE_ACCOUNT_ID
const cloudflareToken = process.env.CLOUDFLARE_API_TOKEN
const githubToken = process.env.GITHUB_TOKEN
const database = process.env.D1_DATABASE_ID ?? '1b97c8a0-1aed-4682-8d45-9c701c34af5d'
const pdfBase = process.env.PDF_BASE ?? 'https://github.com/bhayushki/bhayushki-blog/releases/download/pdfs'

if (!account || !cloudflareToken || !githubToken) {
  throw new Error('Set CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN and GITHUB_TOKEN.')
}

const config = {
  owner: process.env.GITHUB_OWNER ?? 'bhayushki',
  repo: process.env.GITHUB_REPO ?? 'bhayushki-blog',
  branch: process.env.GITHUB_BRANCH ?? 'main',
  token: githubToken,
}

async function query(sql) {
  const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/d1/database/${database}/query`, {
    method: 'POST',
    headers: { authorization: `Bearer ${cloudflareToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({ sql }),
  })
  const body = await response.json()
  if (!response.ok || !body.success) {
    throw new Error(`D1: ${body.errors?.[0]?.message ?? response.status}`)
  }
  return body.result?.[0]?.results ?? []
}

function toPost(row) {
  const post = {
    slug: row.slug,
    title: row.title,
    dek: row.dek,
    category: row.category,
    section: 'blog',
    tags: JSON.parse(row.tags),
    author: row.author,
    date: row.published_on,
    cover: JSON.parse(row.cover),
    body: JSON.parse(row.body),
  }
  if (row.hero) post.hero = true
  return post
}

function d1Bytes(value) {
  if (Array.isArray(value)) return Uint8Array.from(value)
  if (typeof value === 'string') {
    const binary = atob(value)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    return bytes
  }
  if (value && typeof value === 'object' && Array.isArray(value.data)) return Uint8Array.from(value.data)
  throw new Error('D1 returned an unknown BLOB format.')
}

async function main() {
  const postRows = await query('SELECT * FROM posts ORDER BY published_on DESC')
  const mediaRows = (await query('SELECT id, content_type, bytes, data FROM media')).map((row) => ({
    ...row,
    data: d1Bytes(row.data),
  }))
  const mediaById = new Map(mediaRows.map((row) => [row.id, row]))
  const posts = postRows.map(toPost)
  const now = new Date().toISOString()
  const changes = []
  const usedMedia = new Map()

  for (const post of posts) {
    const archive = buildPostArchive(post, mediaRows, config, pdfBase, now)
    changes.push({ path: postPath(post.slug), content: `${JSON.stringify(archive, null, 2)}\n` })
    for (const media of archive.media) usedMedia.set(media.id, media)
  }

  changes.push({ path: INDEX_PATH, content: `${JSON.stringify(buildIndex(posts, now), null, 2)}\n` })

  for (const id of usedMedia.keys()) {
    const row = mediaById.get(id)
    if (!row) throw new Error(`Media ${id} is missing from D1.`)
    changes.push({ path: mediaPath(id, row.content_type), content: bytesFromMedia(row.data) })
  }

  const commit = await commitToGitHub(config, `Archive: ${posts.length} posts and their attachments`, changes)
  console.log(`Archived ${posts.length} posts and ${usedMedia.size} images in commit ${commit}.`)
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
