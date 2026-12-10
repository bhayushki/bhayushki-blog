import { ArrowRight, CornerDownLeft, Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router'

import { allTags, authorById, byDateDesc, categoryLabel, type Post } from '../data'
import { cx } from '../lib/cx'
import { shortDate } from '../lib/format'
import { useSitePosts } from '../lib/sitePosts'
import { useUi } from '../lib/ui'
import { Cover } from './Cover'
import { Dialog } from './Dialog'
import { postHref } from './PostCard'
import { Kbd } from './ui'

function score(post: Post, terms: string[]): number {
  const author = authorById(post.author)?.name ?? ''
  const hay = {
    title: post.title.toLowerCase(),
    rest: [post.dek, author, categoryLabel(post.category), ...post.tags].join(' ').toLowerCase(),
  }
  let s = 0
  for (const t of terms) {
    if (hay.title.includes(t)) s += 3
    else if (hay.rest.includes(t)) s += 1
    else return 0
  }
  return s
}

/** Command-palette style search: arrows move, Enter opens, Esc closes. */
export function SearchOverlay() {
  const { searchOpen, closeSearch } = useUi()
  return (
    <Dialog open={searchOpen} onClose={closeSearch} placement="top" label="Search articles">
      <Palette onClose={closeSearch} />
    </Dialog>
  )
}

function Palette({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate()
  const posts = useSitePosts()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  const results = useMemo(() => {
    const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
    if (!terms.length) return [...posts].sort(byDateDesc).slice(0, 5)
    return posts.map((p) => ({ p, s: score(p, terms) }))
      .filter((r) => r.s > 0)
      .sort((a, b) => b.s - a.s || byDateDesc(a.p, b.p))
      .map((r) => r.p)
  }, [query, posts])

  useEffect(() => setActive(0), [query])
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const open = (post: Post) => {
    onClose()
    navigate(postHref(post))
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => (results.length ? (i + 1) % results.length : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => (results.length ? (i - 1 + results.length) % results.length : 0))
    } else if (e.key === 'Enter' && results[active]) {
      e.preventDefault()
      open(results[active])
    }
  }

  return (
    <div onKeyDown={onKeyDown}>
        <div className="flex items-center gap-3 border-b border-line px-5">
          <Search className="size-5 shrink-0 text-muted" />
          <input
            ref={inputRef}
            data-autofocus
            aria-label="Search articles"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search articles, authors, topics"
            role="combobox"
            aria-expanded="true"
            aria-controls="search-results"
            aria-activedescendant={results[active] ? `search-${results[active].slug}` : undefined}
            className="h-16 min-w-0 flex-1 bg-transparent text-[17px] text-ink outline-none placeholder:text-faint"
          />
          <button type="button" onClick={onClose} className="grid size-10 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink" aria-label="Close search">
            <X className="size-4.5" />
          </button>
        </div>

        {!query && (
          <div className="flex flex-wrap gap-2 border-b border-line px-5 py-3.5">
            {allTags()
              .slice(0, 8)
              .map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setQuery(t)}
                  className="h-8 rounded-full bg-surface px-3 text-[13px] font-medium text-ink-2 transition-colors hover:bg-accent-soft hover:text-accent"
                >
                  {t}
                </button>
              ))}
          </div>
        )}

        <div className="px-5 pt-3 pb-1 text-[12px] font-semibold tracking-[0.06em] text-muted uppercase">
          {query ? `${results.length} result${results.length === 1 ? '' : 's'}` : 'Latest'}
        </div>
        <ul id="search-results" ref={listRef} role="listbox" className="max-h-[52vh] overflow-y-auto px-2 pb-2">
          {results.map((post, i) => (
            <li
              key={post.slug}
              id={`search-${post.slug}`}
              role="option"
              aria-selected={i === active}
              data-index={i}
              onMouseMove={() => setActive(i)}
              onClick={() => open(post)}
              className={cx('flex cursor-pointer items-center gap-4 rounded-[10px] px-3 py-2.5 transition-colors', i === active && 'bg-surface')}
            >
              <Cover cover={post.cover} rounded="rounded-[8px]" className="h-12 w-16 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[15px] font-semibold text-ink">{post.title}</div>
                <div className="mt-0.5 truncate text-[13px] text-muted">
                  {categoryLabel(post.category)} · {authorById(post.author)?.name} · {shortDate(post.date)}
                </div>
              </div>
              <ArrowRight className={cx('size-4 shrink-0 text-accent transition-[opacity,transform] duration-200', i === active ? 'opacity-100' : '-translate-x-1 opacity-0')} />
            </li>
          ))}
          {!results.length && <li className="px-3 py-10 text-center text-[15px] text-muted">No posts match "{query}". Try Swimming, Islam or Books.</li>}
        </ul>
        <div className="hidden items-center gap-4 border-t border-line bg-surface px-5 py-2.5 text-[12.5px] text-muted sm:flex">
          <span className="inline-flex items-center gap-1.5">
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd> to navigate
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Kbd>
              <CornerDownLeft className="size-3" />
            </Kbd>{' '}
            to open
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Kbd>esc</Kbd> to close
          </span>
        </div>
    </div>
  )
}

