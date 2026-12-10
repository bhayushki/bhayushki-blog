import { Bookmark, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'

import { Dialog } from '../components/Dialog'
import { PostGrid } from '../components/PostGrid'
import { Button, buttonClass, Container, EmptyState, PageHeader, Pagination } from '../components/ui'
import { paginate, postBySlug, type Post } from '../data'
import { useBookmarks } from '../lib/bookmarks'
import { useMeta } from '../lib/meta'
import { useListParams } from '../lib/params'
import { useSitePosts } from '../lib/sitePosts'
import { useUi } from '../lib/ui'

/** Posts the reader saved with the bookmark button. Stored in this browser only. */
export function Saved() {
  useMeta({ title: 'Saved posts' })
  const { slugs, clear } = useBookmarks()
  const { toast } = useUi()
  const { page, hrefFor } = useListParams()
  const [confirm, setConfirm] = useState(false)
  const all = useSitePosts()
  const posts = slugs.map((s) => postBySlug(s, all)).filter((p): p is Post => !!p)
  const view = paginate(posts, page)

  return (
    <Container className="pt-10 sm:pt-14">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader title="Saved posts" intro="Your reading list. Saved in this browser, newest first." />
        {posts.length > 0 && (
          <Button variant="secondary" onClick={() => setConfirm(true)}>
            <Trash2 className="size-4" /> Clear all
          </Button>
        )}
      </div>
      <div className="mt-10">
        {posts.length ? (
          <PostGrid posts={view.items} page={view.page} />
        ) : (
          <EmptyState
            icon={<Bookmark className="size-5" />}
            title="Nothing saved yet"
            action={
              <Link to="/blog" className={buttonClass('primary')}>
                Browse the blog
              </Link>
            }
          >
            Tap the bookmark on any article to keep it here for later.
          </EmptyState>
        )}
      </div>
      <Pagination page={view.page} pageCount={view.pageCount} hrefFor={hrefFor} className="mt-14" />

      <Dialog open={confirm} onClose={() => setConfirm(false)} labelledBy="clear-title">
        <div className="px-6 pt-8 pb-7 sm:px-9">
          <h2 id="clear-title" className="pr-10 text-[22px] font-bold tracking-[-0.015em]">
            Clear your reading list?
          </h2>
          <p className="mt-2 text-[15.5px] leading-relaxed text-muted">
            This removes all {posts.length} saved {posts.length === 1 ? 'post' : 'posts'} from this browser. You can't undo it.
          </p>
          <div className="mt-7 flex justify-end gap-2.5">
            <Button variant="secondary" onClick={() => setConfirm(false)} data-autofocus>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                clear()
                setConfirm(false)
                toast('Reading list cleared')
              }}
            >
              Clear all
            </Button>
          </div>
        </div>
      </Dialog>
    </Container>
  )
}
