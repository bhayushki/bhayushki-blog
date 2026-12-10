import { expect, test } from 'bun:test'

import type { Post } from '../src/data'
import { buildIndex, buildPostArchive, collectPostRefs, extensionFor, mediaPath } from '../src/worker/github'

const config = { owner: 'bhayushki', repo: 'bhayushki-blog', branch: 'main', token: 'test' }
const post: Post = {
  slug: 'a-post',
  title: 'A post',
  dek: 'A short summary for the test.',
  category: 'blog',
  section: 'blog',
  tags: ['Test'],
  author: 'bhayushki',
  date: '2026-12-10',
  cover: { src: '/media/img-1', alt: 'Cover' },
  body: [
    { type: 'p', text: 'Hello.' },
    { type: 'image', cover: { src: '/media/img-1', alt: 'One' } },
    { type: 'image', cover: { src: '/media/img-2', alt: 'Two' } },
    { type: 'file', href: '/files/pdfs/my%20guide.pdf', name: 'My guide' },
  ],
}

test('collects the uploaded images and the PDF files used by a post', () => {
  const refs = collectPostRefs(post)
  expect(refs.mediaIds).toEqual(['img-1', 'img-2'])
  expect(refs.files).toHaveLength(1)
  expect(refs.files[0].releaseAsset).toBe('my guide.pdf')
})

test('builds a post entry with GitHub image and release links', () => {
  const archive = buildPostArchive(
    post,
    [
      { id: 'img-1', content_type: 'image/jpeg', bytes: 10 },
      { id: 'img-2', content_type: 'image/webp', bytes: 20 },
    ],
    config,
    'https://github.com/bhayushki/bhayushki-blog/releases/download/pdfs',
    '2026-12-10T12:00:00.000Z',
  )
  expect(archive.media.map((m) => m.path)).toEqual(['content/media/img-1.jpg', 'content/media/img-2.webp'])
  expect(archive.media[0].url).toBe('https://raw.githubusercontent.com/bhayushki/bhayushki-blog/main/content/media/img-1.jpg')
  expect(archive.files[0].url).toBe(
    'https://github.com/bhayushki/bhayushki-blog/releases/download/pdfs/my%20guide.pdf',
  )
  expect(archive.updatedAt).toBe('2026-12-10T12:00:00.000Z')
})

test('builds a date-sorted index that points at each post file', () => {
  const older = { ...post, slug: 'older', title: 'Older', date: '2025-01-01' }
  const index = buildIndex([older, post], '2026-12-10T12:00:00.000Z')
  expect(index.posts.map((p) => p.slug)).toEqual(['a-post', 'older'])
  expect(index.posts[0].path).toBe('content/posts/a-post.json')
  expect(index.posts[1].path).toBe('content/posts/older.json')
})

test('maps image types to safe file extensions', () => {
  expect(extensionFor('image/png; charset=binary')).toBe('png')
  expect(extensionFor('image/jpeg')).toBe('jpg')
  expect(mediaPath('abc', 'image/avif')).toBe('content/media/abc.avif')
})
