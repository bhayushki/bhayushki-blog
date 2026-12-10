import type { Post } from '../data'
import { getMedia, type Env, type MediaRow } from './db'

/*
  GitHub archive for every published post.

  One publish makes one commit:
    content/posts/<slug>.json  the post entry
    content/index.json         the post list
    content/media/<id>.<ext>   images uploaded in the editor

  The post entry and the images it uses land together. The live site still
  reads D1, so a publish is visible at once; GitHub is the durable public copy.
*/

export const POSTS_DIR = 'content/posts'
export const MEDIA_DIR = 'content/media'
export const INDEX_PATH = 'content/index.json'

export interface GitHubConfig {
  owner: string
  repo: string
  branch: string
  token: string
}

export interface GitHubMedia {
  id: string
  path: string
  contentType: string
  bytes: number
  url: string
}

export interface GitHubFile {
  name: string
  href: string
  releaseAsset: string
  url: string
}

export interface GitHubPost extends Post {
  media: GitHubMedia[]
  files: GitHubFile[]
  updatedAt: string
}

export interface GitHubIndexEntry {
  slug: string
  title: string
  dek: string
  date: string
  category: string
  section: string
  tags: string[]
  author: string
  path: string
  cover: Post['cover']
  featured?: number
  hero?: boolean
}

export interface GitHubIndex {
  generatedAt: string
  posts: GitHubIndexEntry[]
}

export interface GitHubChange {
  path: string
  content?: string | Uint8Array
  delete?: boolean
}

export interface GitHubSync {
  enabled: boolean
  synced: boolean
  commit?: string
}

const API = 'https://api.github.com'
const AUTHOR = { name: 'bhayushki', email: '66157379+bhayushki@users.noreply.github.com' }
const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
}

/** The GitHub settings come from wrangler.jsonc, except the token secret. */
export function githubConfig(env: Env): GitHubConfig | null {
  const token = env.GITHUB_TOKEN?.trim()
  if (!token) return null
  return {
    token,
    owner: (env.GITHUB_OWNER ?? 'bhayushki').trim(),
    repo: (env.GITHUB_REPO ?? 'bhayushki-blog').trim(),
    branch: (env.GITHUB_BRANCH ?? 'main').trim(),
  }
}

export function extensionFor(contentType: string): string {
  return EXTENSIONS[contentType.toLowerCase().split(';')[0].trim()] ?? 'bin'
}

export function mediaPath(id: string, contentType: string): string {
  return `${MEDIA_DIR}/${id}.${extensionFor(contentType)}`
}

export function postPath(slug: string): string {
  return `${POSTS_DIR}/${slug}.json`
}

export function rawUrl(config: GitHubConfig, path: string): string {
  const file = path.split('/').map(encodeURIComponent).join('/')
  return `https://raw.githubusercontent.com/${config.owner}/${config.repo}/${config.branch}/${file}`
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

export function bytesFromMedia(data: MediaRow['data']): Uint8Array {
  if (data instanceof ArrayBuffer) return new Uint8Array(data)
  if (data instanceof Uint8Array) return data
  return Uint8Array.from(data)
}

class GitHubError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

async function github<T>(config: GitHubConfig, path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${config.token}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      'user-agent': 'bhayushki-blog',
      ...(init.body ? { 'content-type': 'application/json' } : {}),
      ...(init.headers as Record<string, string> | undefined),
    },
  })
  const text = await response.text()
  let data: any = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = null
    }
  }
  if (!response.ok) {
    const message = typeof data?.message === 'string' ? data.message : `GitHub returned ${response.status}.`
    throw new GitHubError(message, response.status)
  }
  return data as T
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

const MEDIA_LINK = /^\/media\/([A-Za-z0-9-]+)(?:[?#].*)?$/
const PDF_LINK = /^\/files\/pdfs\/([^/?#]+)$/

export interface PostRefs {
  mediaIds: string[]
  files: { name: string; href: string; releaseAsset: string }[]
}

/** Uploaded images and PDF links used by one post. */
export function collectPostRefs(post: Post): PostRefs {
  const media = new Set<string>()
  const files = new Map<string, { name: string; href: string; releaseAsset: string }>()

  const addMedia = (value: string | undefined) => {
    const match = value?.match(MEDIA_LINK)
    if (match) media.add(match[1])
  }

  if ('src' in post.cover) addMedia(post.cover.src)
  for (const block of post.body) {
    if (block.type === 'image' && 'src' in block.cover) addMedia(block.cover.src)
    if (block.type === 'file') {
      const match = block.href.match(PDF_LINK)
      if (match) {
        const releaseAsset = safeDecode(match[1])
        files.set(releaseAsset, { name: block.name || releaseAsset, href: block.href, releaseAsset })
      }
    }
  }

  return {
    mediaIds: [...media].sort(),
    files: [...files.values()].sort((a, b) => a.releaseAsset.localeCompare(b.releaseAsset)),
  }
}

/** One post entry for content/posts/<slug>.json. */
export function buildPostArchive(
  post: Post,
  mediaRows: Pick<MediaRow, 'id' | 'content_type' | 'bytes'>[],
  config: GitHubConfig,
  pdfBase: string | undefined,
  now = new Date().toISOString(),
): GitHubPost {
  const refs = collectPostRefs(post)
  const byId = new Map(mediaRows.map((row) => [row.id, row]))
  const media = refs.mediaIds.map((id) => {
    const row = byId.get(id)
    if (!row) throw new Error(`The post uses an image (${id}) that is not stored. Add it again.`)
    const path = mediaPath(row.id, row.content_type)
    return {
      id: row.id,
      path,
      contentType: row.content_type,
      bytes: row.bytes,
      url: rawUrl(config, path),
    }
  })
  const base = (pdfBase ?? '').trim().replace(/\/+$/, '')
  const files = refs.files.map((file) => ({
    ...file,
    url: base ? `${base}/${encodeURIComponent(file.releaseAsset)}` : file.href,
  }))
  return { ...post, media, files, updatedAt: now }
}

/** The list at content/index.json. */
export function buildIndex(posts: Post[], now = new Date().toISOString()): GitHubIndex {
  return {
    generatedAt: now,
    posts: [...posts]
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((post) => {
        const entry: GitHubIndexEntry = {
          slug: post.slug,
          title: post.title,
          dek: post.dek,
          date: post.date,
          category: post.category,
          section: post.section,
          tags: post.tags,
          author: post.author,
          path: postPath(post.slug),
          cover: post.cover,
        }
        if (post.featured !== undefined) entry.featured = post.featured
        if (post.hero) entry.hero = true
        return entry
      }),
  }
}

interface RefResponse {
  object: { sha: string }
}
interface CommitResponse {
  tree: { sha: string }
}
interface BlobResponse {
  sha: string
}
interface TreeResponse {
  sha: string
}
interface NewCommitResponse {
  sha: string
}

function isConflict(error: unknown): boolean {
  return error instanceof GitHubError && (error.status === 409 || error.status === 422)
}

/**
 * Create one commit with every change. The ref update retries once if another
 * publish changed the branch in the meantime.
 */
export async function commitToGitHub(config: GitHubConfig, message: string, changes: GitHubChange[]): Promise<string> {
  if (!changes.length) throw new Error('There are no files to save to GitHub.')

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const ref = await github<RefResponse>(config, `/repos/${config.owner}/${config.repo}/git/ref/heads/${config.branch}`)
      const head = ref.object.sha
      const parent = await github<CommitResponse>(config, `/repos/${config.owner}/${config.repo}/git/commits/${head}`)
      const tree: { path: string; mode: string; type: string; sha: string | null }[] = []

      for (const change of changes) {
        if (change.delete) {
          tree.push({ path: change.path, mode: '100644', type: 'blob', sha: null })
          continue
        }
        const content = change.content
        if (content === undefined) throw new Error(`There is no content for ${change.path}.`)
        const blob = await github<BlobResponse>(config, `/repos/${config.owner}/${config.repo}/git/blobs`, {
          method: 'POST',
          body: JSON.stringify({
            content: typeof content === 'string' ? content : bytesToBase64(content),
            encoding: typeof content === 'string' ? 'utf-8' : 'base64',
          }),
        })
        tree.push({ path: change.path, mode: '100644', type: 'blob', sha: blob.sha })
      }

      const newTree = await github<TreeResponse>(config, `/repos/${config.owner}/${config.repo}/git/trees`, {
        method: 'POST',
        body: JSON.stringify({ base_tree: parent.tree.sha, tree }),
      })
      const commit = await github<NewCommitResponse>(config, `/repos/${config.owner}/${config.repo}/git/commits`, {
        method: 'POST',
        body: JSON.stringify({
          message: message.replace(/\s+/g, ' ').trim().slice(0, 200),
          tree: newTree.sha,
          parents: [head],
          author: AUTHOR,
          committer: AUTHOR,
        }),
      })
      await github(config, `/repos/${config.owner}/${config.repo}/git/refs/heads/${config.branch}`, {
        method: 'PATCH',
        body: JSON.stringify({ sha: commit.sha, force: false }),
      })
      return commit.sha
    } catch (error) {
      if (attempt === 0 && isConflict(error)) continue
      throw error
    }
  }

  throw new Error('GitHub did not accept the new commit.')
}

/**
 * Save a post, its index entry and its images in one commit. If GitHub is not
 * configured this is a no-op; the caller still saves the live D1 copy.
 */
export async function syncPostToGitHub(env: Env, post: Post, posts: Post[], editing: boolean): Promise<GitHubSync> {
  const config = githubConfig(env)
  if (!config) return { enabled: false, synced: false }
  if (!env.DB) throw new Error('The database is not connected.')

  const refs = collectPostRefs(post)
  const rows = await Promise.all(
    refs.mediaIds.map(async (id) => {
      const row = await getMedia(env.DB!, id)
      if (!row) throw new Error('The post uses an image that is not stored. Add it again.')
      return row
    }),
  )

  const now = new Date().toISOString()
  const archive = buildPostArchive(post, rows, config, env.PDF_BASE, now)
  const index = buildIndex(posts, now)
  const changes: GitHubChange[] = [
    { path: postPath(post.slug), content: `${JSON.stringify(archive, null, 2)}\n` },
    { path: INDEX_PATH, content: `${JSON.stringify(index, null, 2)}\n` },
    ...rows.map((row) => ({ path: mediaPath(row.id, row.content_type), content: bytesFromMedia(row.data) })),
  ]

  const commit = await commitToGitHub(config, `${editing ? 'Update' : 'Publish'}: ${post.title}`, changes)
  return { enabled: true, synced: true, commit }
}

/** Remove a post entry and refresh the index. Images stay in the archive. */
export async function syncDeleteToGitHub(env: Env, slug: string, posts: Post[]): Promise<GitHubSync> {
  const config = githubConfig(env)
  if (!config) return { enabled: false, synced: false }

  const index = buildIndex(posts)
  const commit = await commitToGitHub(config, `Delete: ${slug}`, [
    { path: postPath(slug), delete: true },
    { path: INDEX_PATH, content: `${JSON.stringify(index, null, 2)}\n` },
  ])
  return { enabled: true, synced: true, commit }
}
