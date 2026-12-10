import { expect, test } from 'bun:test'
import app from '../src/worker/index'

// An empty environment stands in for a deployment with no D1 binding.
const env = { ASSETS: undefined as unknown as Fetcher }
const get = (path: string) => app.request(`https://example.test${path}`, undefined, env)
const post = (path: string, body: string) =>
  app.request(
    `https://example.test${path}`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-requested-with': 'fetch' },
      body,
    },
    env,
  )

test('the bundled WordPress archive is served when no database is connected', async () => {
  const response = await get('/api/posts')
  expect(response.status).toBe(200)
  const data = (await response.json()) as { posts: unknown[]; db: boolean }
  expect(data.posts.length).toBe(27)
  expect(data.db).toBe(false)
})

test('writes need the request header', async () => {
  const blocked = await app.request(
    'https://example.test/api/sign-in',
    { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"identifier":"a","password":"b"}' },
    env,
  )
  expect(blocked.status).toBe(403)
})

test('malformed sign-in input is rejected with JSON rather than a server error', async () => {
  for (const body of ['null', '[]', '{}', '{', '{"identifier": {}}']) {
    const response = await post('/api/sign-in', body)
    expect(response.status).toBeGreaterThanOrEqual(400)
    expect(response.status).toBeLessThan(500)
    expect(((await response.json()) as { error: string }).error).toBeString()
  }
})

test('oversized requests and unknown API routes never fall through to HTML', async () => {
  const oversized = await app.request('https://example.test/api/sign-in', { method: 'POST', body: 'x'.repeat(300_000) }, env)
  expect(oversized.status).toBe(413)
  const missing = await get('/api/missing')
  expect(missing.status).toBe(404)
  expect(((await missing.json()) as { error: string }).error).toBeString()
})

test('old WordPress permalinks redirect to the new post URL', async () => {
  const response = await get('/2026/10/27/the-known-method-of-achieving-nuclear-fusion/')
  expect(response.status).toBe(301)
  expect(response.headers.get('location')).toBe('/blog/the-known-method-of-achieving-nuclear-fusion')
})

test('PDF links redirect to the file host, and fail clearly when it is not set', async () => {
  const hosted = { ...env, PDF_BASE: 'https://github.com/me/files/releases/download/pdfs/' }
  const redirect = await app.request('https://example.test/files/pdfs/level1-finalmanual28129.pdf', undefined, hosted)
  expect(redirect.status).toBe(302)
  expect(redirect.headers.get('location')).toBe('https://github.com/me/files/releases/download/pdfs/level1-finalmanual28129.pdf')
  const unset = await get('/files/pdfs/level1-finalmanual28129.pdf')
  expect(unset.status).toBe(503)
})

test('the feed lists the imported posts', async () => {
  const response = await get('/rss.xml')
  expect(response.status).toBe(200)
  const xml = await response.text()
  expect(xml).toContain('<title>The Known Method of Achieving Nuclear Fusion</title>')
})
