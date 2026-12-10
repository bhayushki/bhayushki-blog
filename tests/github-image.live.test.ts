import { expect, test } from 'bun:test'

import { commitToGitHub, type GitHubConfig } from '../src/worker/github'

/*
  Live binary test. It creates a temporary branch, commits a 1x1 PNG through
  the same GitHub path as a publish, reads the file back, checks every byte,
  and deletes the branch. It never writes to main.

  Run it with:
    GITHUB_LIVE_TEST=1 GITHUB_TOKEN=... bun test tests/github-image.live.test.ts
*/

const enabled = process.env.GITHUB_LIVE_TEST === '1' && !!process.env.GITHUB_TOKEN
const token = process.env.GITHUB_TOKEN ?? ''
const owner = process.env.GITHUB_OWNER ?? 'bhayushki'
const repo = process.env.GITHUB_REPO ?? 'bhayushki-blog'
const API = 'https://api.github.com'
const headers = {
  authorization: `Bearer ${token}`,
  accept: 'application/vnd.github+json',
  'x-github-api-version': '2022-11-28',
  'user-agent': 'bhayushki-blog-test',
}

// A valid 1x1 transparent PNG.
const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
const png = Uint8Array.from(atob(PNG_BASE64), (c) => c.charCodeAt(0))

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: { ...headers, 'content-type': 'application/json', ...(init.headers as Record<string, string> | undefined) },
  })
  const text = await response.text()
  const data = text ? (JSON.parse(text) as { message?: string }) : null
  if (!response.ok) throw new Error(`GitHub test: ${data?.message ?? response.status}`)
  return data as T
}

test.skipIf(!enabled)('commits a small image and reads the same bytes back', async () => {
  const branch = `test-github-image-${Date.now()}`
  const imagePath = `content/media/${branch}.png`
  const notePath = `content/test/${branch}.json`
  let branchCreated = false

  try {
    const before = await api<{ object: { sha: string } }>(`/repos/${owner}/${repo}/git/ref/heads/main`)
    const mainSha = before.object.sha

    await api(`/repos/${owner}/${repo}/git/refs`, {
      method: 'POST',
      body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: mainSha }),
    })
    branchCreated = true

    const config: GitHubConfig = { owner, repo, branch, token }
    const commit = await commitToGitHub(config, 'Test: verify a binary attachment', [
      { path: imagePath, content: png },
      { path: notePath, content: `${JSON.stringify({ kind: 'binary-test', imagePath })}\n` },
    ])
    expect(commit).toBeString()

    const response = await fetch(`https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${imagePath}`)
    expect(response.status).toBe(200)
    const stored = new Uint8Array(await response.arrayBuffer())
    expect(stored).toEqual(png)

    const after = await api<{ object: { sha: string } }>(`/repos/${owner}/${repo}/git/ref/heads/main`)
    expect(after.object.sha).toBe(mainSha)
  } finally {
    if (branchCreated) {
      const deletion = await fetch(`${API}/repos/${owner}/${repo}/git/refs/heads/${branch}`, {
        method: 'DELETE',
        headers,
      })
      expect(deletion.status).toBe(204)
    }
  }
}, 20_000)
