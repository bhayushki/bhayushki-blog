/*
  Site content: identity, topics, authors and posts.

  The posts come from the WordPress import in `src/wordpress.ts` (see
  scripts/import-wordpress.py). They are typed data, not MDX: a body is a list
  of blocks, and the article page renders each block with its own component
  (see components/Blocks.tsx).

  Inline text supports **bold**, *italic*, `code` and [links](https://example.com).
*/

import { WP_POSTS } from './wordpress'

// ---------------------------------------------------------------------------
// Imagery. Covers can be a photo from PHOTOS, imported artwork ({ src }) or
// generated art ({ art: n }, one of the gradient compositions in
// components/Cover.tsx).
// ---------------------------------------------------------------------------
export const PHOTOS = {
  office: '/images/office.jpg',
  app: '/images/app.jpg',
  type: '/images/type.jpg',
  abstract: '/images/abstract.jpg',
  campaign: '/images/campaign.jpg',
  flow: '/images/flow.jpg',
  portrait: '/images/portrait.jpg',
  studio: '/images/studio.jpg',
  stillLife: '/images/still-life.jpg',
  desk: '/images/desk.jpg',
} as const

export type PhotoKey = keyof typeof PHOTOS
export type Cover = { photo: PhotoKey; alt: string } | { art: number; alt: string } | { src: string; alt: string }

export const SITE = {
  name: 'Bhayushki Bachelani',
  wordmark: ['Bhayushki', 'Bachelani'] as const,
  tagline: 'An athlete and a computer nerd. I write about swimming, faith, school and the books I read.',
  /** Default share-card image (Open Graph / Twitter) for pages without a cover. */
  shareImage: '/images/portrait.jpg',
  nav: [
    { to: '/blog', label: 'Blog' },
    { to: '/topics/islam', label: 'Islam' },
    { to: '/topics/motivation', label: 'Motivation' },
    { to: '/topics/school', label: 'School' },
    { to: '/topics/books', label: 'Books' },
  ],
}

// ---------------------------------------------------------------------------
export type CategoryId = 'blog' | 'islam' | 'motivation' | 'school' | 'books'

export const CATEGORIES: { id: CategoryId; label: string; blurb: string }[] = [
  { id: 'blog', label: 'Blog', blurb: 'Life, swimming and everything in between.' },
  { id: 'islam', label: 'Islam', blurb: 'Qasidas, duas and notes on the deen.' },
  { id: 'motivation', label: 'Motivation', blurb: 'Short notes for the hard days.' },
  { id: 'school', label: 'School', blurb: 'A-levels, practicals and the countdown to the bell.' },
  { id: 'books', label: 'Books', blurb: 'What I am reading, and what stayed with me.' },
]

export const categoryLabel = (id: CategoryId) => CATEGORIES.find((c) => c.id === id)?.label ?? id

// ---------------------------------------------------------------------------
export interface Author {
  id: string
  name: string
  role: string
  bio: string
  /** Avatar tint; avatars are initials unless `photo` is set. */
  tone: string
  photo?: PhotoKey
  links: { label: string; href: string }[]
}

export const AUTHORS: Author[] = [
  {
    id: 'bhayushki',
    name: 'Bhayushki Bachelani',
    role: 'Writer',
    bio: 'I am an athlete and a computer nerd. I write here about swimming, faith, school and the books I read. Welcome to my blog.',
    tone: '#dbe8ff',
    links: [],
  },
  {
    id: 'admin',
    name: 'Admin',
    role: 'Administrator',
    bio: 'Runs this site and publishes posts from the admin desk. Sign-in accounts live at /admin.',
    tone: '#dbeafe',
    links: [],
  },
]

export const authorById = (id: string) => AUTHORS.find((a) => a.id === id)

// ---------------------------------------------------------------------------
export type Block =
  | { type: 'p'; text: string }
  | { type: 'h2'; text: string }
  | { type: 'h3'; text: string }
  | { type: 'quote'; text: string; cite?: string }
  | { type: 'image'; cover: Cover; caption?: string }
  | { type: 'audio'; src: string; caption?: string }
  | { type: 'file'; href: string; name: string }
  | { type: 'code'; lang: string; filename?: string; code: string }
  | { type: 'callout'; tone: 'info' | 'tip' | 'warning'; title: string; text: string }
  | { type: 'list'; ordered?: boolean; items: string[] }
  | { type: 'stat'; items: { value: string; label: string }[] }

export type Section = 'blog'

export interface Post {
  slug: string
  title: string
  dek: string
  category: CategoryId
  section: Section
  tags: string[]
  author: string
  /** ISO date (YYYY-MM-DD). */
  date: string
  cover: Cover
  /** Shown in the "Featured posts" rail on the home page, in this order. */
  featured?: number
  /** The home page hero. Exactly one post should set this. */
  hero?: boolean
  body: Block[]
}

/** Every post on the site: the WordPress archive plus anything added later. */
export const POSTS: Post[] = WP_POSTS

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------
export const byDateDesc = (a: Post, b: Post) => b.date.localeCompare(a.date)
export const postBySlug = (slug: string, posts: Post[] = POSTS) => posts.find((x) => x.slug === slug)
export const heroPost = (posts: Post[] = POSTS) => posts.find((x) => x.hero) ?? [...posts].sort(byDateDesc)[0]
export const featuredPosts = (posts: Post[] = POSTS) => {
  const marked = posts.filter((x) => x.featured).sort((a, b) => (a.featured ?? 0) - (b.featured ?? 0))
  return marked.length ? marked : [...posts].sort(byDateDesc).slice(0, 4)
}
export const latestPosts = (n = 6, posts: Post[] = POSTS) => [...posts].sort(byDateDesc).slice(0, n)
export const allTags = (posts: Post[] = POSTS) => [...new Set(posts.flatMap((x) => x.tags))].sort()

export function relatedPosts(post: Post, n = 3, posts: Post[] = POSTS): Post[] {
  return posts
    .filter((x) => x.slug !== post.slug)
    .map((x) => ({ x, score: (x.category === post.category ? 2 : 0) + x.tags.filter((t) => post.tags.includes(t)).length }))
    .sort((a, b) => b.score - a.score || byDateDesc(a.x, b.x))
    .slice(0, n)
    .map((r) => r.x)
}

export function readMinutes(post: Post): number {
  const words = post.body
    .map((b) => ('text' in b ? b.text : b.type === 'list' ? b.items.join(' ') : b.type === 'code' ? b.code : b.type === 'file' ? b.name : ''))
    .join(' ')
    .split(/\s+/)
    .filter(Boolean).length
  return Math.max(1, Math.round(words / 220))
}

/** Ids for h2/h3 headings, shared by the article renderer and the table of contents. */
export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

export const tagSlug = (tag: string) => slugify(tag)
export const tagFromSlug = (slug: string, posts: Post[] = POSTS) => allTags(posts).find((t) => tagSlug(t) === slug)
export const categoryById = (id: string) => CATEGORIES.find((c) => c.id === id)
export const postsInCategory = (id: CategoryId, posts: Post[] = POSTS) => posts.filter((x) => x.category === id).sort(byDateDesc)
export const postsWithTag = (tag: string, posts: Post[] = POSTS) => posts.filter((x) => x.tags.includes(tag)).sort(byDateDesc)
export const topicHref = (id: CategoryId) => `/topics/${id}`
export const tagHref = (tag: string) => `/tags/${tagSlug(tag)}`

/** Absolute image path for a post's share card: its own image, or the site default. */
export const shareImageFor = (post: Post) =>
  'photo' in post.cover ? PHOTOS[post.cover.photo] : 'src' in post.cover ? post.cover.src : SITE.shareImage

// ---------------------------------------------------------------------------
// Pagination. Listings show PAGE_SIZE items and keep ?page= in the URL.
// ---------------------------------------------------------------------------
export const PAGE_SIZE = 6

export function paginate<T>(items: T[], page: number, size = PAGE_SIZE) {
  const pageCount = Math.max(1, Math.ceil(items.length / size))
  const current = Math.min(Math.max(1, page || 1), pageCount)
  return { items: items.slice((current - 1) * size, current * size), page: current, pageCount, total: items.length }
}
