import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef } from 'react'

import type { Post } from '../data'
import { PostCard } from './PostCard'

/**
 * The 3-column card grid used by every listing. Cards animate in and out
 * when filters change. Scrolls back to its top when `page` changes.
 */
export function PostGrid({ posts, page }: { posts: Post[]; page?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const top = ref.current?.getBoundingClientRect().top ?? 0
    if (top < 0) window.scrollTo({ top: window.scrollY + top - 120, behavior: 'smooth' })
  }, [page])
  return (
    <motion.div ref={ref} layout className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
      <AnimatePresence mode="popLayout" initial={false}>
        {posts.map((post) => (
          <motion.div
            key={post.slug}
            layout
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <PostCard post={post} />
          </motion.div>
        ))}
      </AnimatePresence>
    </motion.div>
  )
}
