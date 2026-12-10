import { Link } from 'react-router'

import { authorById, categoryLabel, readMinutes, topicHref, type Post } from '../data'
import { cx } from '../lib/cx'
import { shortDate } from '../lib/format'
import { BookmarkButton } from './BookmarkButton'
import { Cover } from './Cover'
import { Eyebrow } from './ui'

export const postHref = (post: Post) => `/blog/${post.slug}`

export const readLabel = (post: Post) => `${readMinutes(post)} min read`

/** "Jessica Martinez  2/15/26" — author links to their page. `readTime` appends "· 6 min read". */
export function Byline({ post, className, spread, readTime }: { post: Post; className?: string; spread?: boolean; readTime?: boolean }) {
  const author = authorById(post.author)
  return (
    <div className={cx('flex items-center gap-[14px] text-[14px]', spread && 'justify-between', className)}>
      <Link to={`/authors/${post.author}`} className="hit-y relative z-10 text-ink-2 transition-colors hover:text-accent">
        {author?.name}
      </Link>
      <time dateTime={post.date} className="text-faint tabular-nums">
        {shortDate(post.date)}
      </time>
      {readTime && <span className="text-faint">· {readLabel(post)}</span>}
    </div>
  )
}

/**
 * Grid card: cover, category, title, optional dek and byline. The whole card
 * is clickable via a stretched link on the title; the author link sits above it.
 */
export function PostCard({ post, showDek = true, size = 'md', className }: { post: Post; showDek?: boolean; size?: 'md' | 'lg'; className?: string }) {
  return (
    <article className={cx('group relative flex flex-col', className)}>
      <div className="relative">
        <Cover cover={post.cover} rounded="rounded-card" className={size === 'lg' ? 'aspect-[16/10]' : 'aspect-[3/2]'} />
        <BookmarkButton slug={post.slug} variant="card" className="absolute top-3 right-3" />
      </div>
      <div className="mt-4 flex items-center gap-2.5">
        <Eyebrow to={topicHref(post.category)} className="relative z-10">
          {categoryLabel(post.category)}
        </Eyebrow>
        <span className="text-[12.5px] text-faint">{readLabel(post)}</span>
      </div>
      <h3 className={cx('mt-2 font-bold tracking-[-0.01em] text-ink', size === 'lg' ? 'text-[24px] leading-[1.22]' : 'text-[18px] leading-[1.32]')}>
        <Link to={postHref(post)} className="title-link after:absolute after:inset-0 after:content-['']">
          {post.title}
        </Link>
      </h3>
      {showDek && <p className="mt-2 line-clamp-2 text-[15px] leading-[1.6] text-muted">{post.dek}</p>}
      <Byline post={post} className="mt-3" />
    </article>
  )
}

/** A row in the "Featured Posts" rail: bold title, author left, date right, hairline below. */
export function PostRow({ post, className }: { post: Post; className?: string }) {
  return (
    <article className={cx('group relative border-b border-line py-[16px]', className)}>
      <h3 className="text-[16.5px] leading-[1.36] font-semibold tracking-[-0.003em] text-ink">
        <Link to={postHref(post)} className="title-link after:absolute after:inset-0 after:content-['']">
          {post.title}
        </Link>
      </h3>
      <Byline post={post} spread className="mt-[12px] text-[14px] [&_a]:text-muted [&_time]:text-muted" />
    </article>
  )
}

/** Horizontal item: thumbnail left, text right. Used on author pages and lists. */
export function PostListItem({ post, className }: { post: Post; className?: string }) {
  return (
    <article className={cx('group relative grid grid-cols-[112px_1fr] gap-4 sm:grid-cols-[200px_1fr] sm:gap-6', className)}>
      <Cover cover={post.cover} rounded="rounded-card" className="aspect-[4/3]" />
      <div className="min-w-0 self-center">
        <Eyebrow to={topicHref(post.category)} className="relative z-10">
          {categoryLabel(post.category)}
        </Eyebrow>
        <h3 className="mt-1.5 text-[16px] leading-[1.35] font-bold tracking-[-0.01em] sm:text-[19px]">
          <Link to={postHref(post)} className="title-link after:absolute after:inset-0 after:content-['']">
            {post.title}
          </Link>
        </h3>
        <p className="mt-1.5 line-clamp-2 text-[15px] leading-[1.6] text-muted max-sm:hidden">{post.dek}</p>
        <Byline post={post} className="mt-2" />
      </div>
    </article>
  )
}
