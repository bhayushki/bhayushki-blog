import { SlidersHorizontal, X } from 'lucide-react'
import { useMemo } from 'react'

import { PostGrid } from '../components/PostGrid'
import { Button, Chip, Container, EmptyState, PageHeader, Pagination, Select, Tabs } from '../components/ui'
import { allTags, byDateDesc, CATEGORIES, paginate, SITE, type CategoryId } from '../data'
import { useMeta } from '../lib/meta'
import { useListParams } from '../lib/params'
import { useSitePosts } from '../lib/sitePosts'

/**
 * The blog: every post, filterable by category tab, tag chips and sort, all
 * kept in the URL (?category=ai&tag=Templates&sort=oldest&page=2) so any
 * filtered view can be linked to.
 */
export function Listing() {
  const { params, setParams, page, hrefFor, update } = useListParams()
  const posts = useSitePosts()
  const category = params.get('category') as CategoryId | null
  const tags = params.getAll('tag')
  const sort = params.get('sort') === 'oldest' ? 'oldest' : 'newest'
  const activeCategory = CATEGORIES.find((c) => c.id === category)

  useMeta({ title: activeCategory ? `${activeCategory.label} articles` : 'Blog', description: activeCategory?.blurb })

  const filtered = useMemo(() => {
    const list = posts.filter((p) => (!category || p.category === category) && tags.every((t) => p.tags.includes(t))).sort(byDateDesc)
    return sort === 'oldest' ? list.reverse() : list
  }, [posts, category, tags.join('|'), sort]) // eslint-disable-line react-hooks/exhaustive-deps
  const view = paginate(filtered, page)

  const toggleTag = (t: string) =>
    update((p) => {
      const cur = p.getAll('tag')
      p.delete('tag')
      ;(cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]).forEach((x) => p.append('tag', x))
    })
  const clear = () => setParams(new URLSearchParams(), { replace: true, preventScrollReset: true })

  return (
    <Container className="pt-10 sm:pt-14">
      <PageHeader
        title={activeCategory ? activeCategory.label : 'The blog'}
        intro={activeCategory ? activeCategory.blurb : `Every post on ${SITE.name}, newest first.`}
      />

      <div className="mt-9">
        <Tabs
          id="blog"
          label="Categories"
          value={category}
          onChange={(id) => update((p) => (id ? p.set('category', id) : p.delete('category')))}
          items={[{ id: null as CategoryId | null, label: 'All' }, ...CATEGORIES]}
        />
      </div>

      <div className="mt-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <SlidersHorizontal className="mt-3 size-4 shrink-0 text-muted" aria-hidden />
          {/* One swipeable row on phones so the tags do not push the posts
              down; from sm up the chips wrap as before. */}
          <div
            className="no-scrollbar -mr-4 flex min-w-0 flex-1 snap-x gap-2 overflow-x-auto pr-4 sm:mr-0 sm:flex-wrap sm:overflow-visible sm:pr-0"
            role="group"
            aria-label="Filter by tag"
          >
            {allTags(posts).map((t) => (
              <Chip key={t} active={tags.includes(t)} onClick={() => toggleTag(t)} className="h-10 shrink-0 snap-start px-3.5 text-[13.5px]">
                {t}
                {tags.includes(t) && <X className="-mr-1 size-3.5" aria-hidden />}
              </Chip>
            ))}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3 text-[14px] text-muted">
          <span aria-live="polite">
            {filtered.length} {filtered.length === 1 ? 'post' : 'posts'}
            {view.pageCount > 1 && ` · page ${view.page} of ${view.pageCount}`}
          </span>
          <span className="h-4 w-px bg-line" />
          <Select compact aria-label="Sort" value={sort} onChange={(e) => update((p) => (e.target.value === 'oldest' ? p.set('sort', 'oldest') : p.delete('sort')))}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </Select>
        </div>
      </div>

      <div className="mt-10">
        {view.items.length ? (
          <PostGrid posts={view.items} page={view.page} />
        ) : (
          <EmptyState title="Nothing matches those filters" action={<Button variant="secondary" onClick={clear}>Clear all filters</Button>}>
            Try removing a tag or picking another topic.
          </EmptyState>
        )}
      </div>
      <Pagination page={view.page} pageCount={view.pageCount} hrefFor={hrefFor} className="mt-14" />
    </Container>
  )
}
