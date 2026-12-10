import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { Link } from 'react-router'

import { postBySlug, readMinutes } from '../data'
import { forgetProgress, useInProgress } from '../lib/reading'
import { useSitePosts } from '../lib/sitePosts'
import { Cover } from './Cover'
import { postHref } from './PostCard'
import { Container, IconButton, ProgressBar, SectionHeading } from './ui'

/**
 * "Continue reading": articles the reader started but didn't finish, from
 * the progress the article page saves as they scroll (lib/reading.ts).
 * Renders nothing until there is something to resume.
 */
export function ContinueReading() {
  const posts = useSitePosts()
  const items = useInProgress(3)
    .map((i) => ({ ...i, post: postBySlug(i.slug, posts) }))
    .filter((i) => i.post)
  return (
    <AnimatePresence initial={false}>
      {items.length > 0 && (
        <motion.section
          aria-labelledby="continue-heading"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="overflow-hidden"
        >
          <Container className="pt-16 sm:pt-20">
            <div id="continue-heading">
              <SectionHeading title="Continue reading" />
            </div>
            <ul className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <AnimatePresence initial={false}>
                {items.map(({ slug, pct, post }) => {
                  const left = Math.max(1, Math.round(readMinutes(post!) * (1 - pct)))
                  return (
                    <motion.li
                      key={slug}
                      layout
                      exit={{ opacity: 0, scale: 0.96 }}
                      transition={{ duration: 0.25 }}
                      className="group relative flex items-center gap-4 rounded-card bg-surface p-3 pr-2 transition-shadow duration-300 hover:shadow-card"
                    >
                      <Cover cover={post!.cover} rounded="rounded-[10px]" className="size-[72px] shrink-0" />
                      <div className="min-w-0 flex-1">
                        <Link to={`${postHref(post!)}?resume=1`} className="line-clamp-2 text-[15px] leading-snug font-semibold text-ink after:absolute after:inset-0 after:content-['']">
                          <span className="title-link">{post!.title}</span>
                        </Link>
                        <div className="mt-2 flex items-center gap-2.5">
                          <ProgressBar value={pct} label={`${Math.round(pct * 100)}% read`} className="flex-1" />
                          <span className="shrink-0 text-[12.5px] text-muted tabular-nums">{left} min left</span>
                        </div>
                      </div>
                      <IconButton label={`Dismiss ${post!.title}`} onClick={() => forgetProgress(slug)} className="relative z-10 self-start text-muted">
                        <X className="size-4" />
                      </IconButton>
                    </motion.li>
                  )
                })}
              </AnimatePresence>
            </ul>
          </Container>
        </motion.section>
      )}
    </AnimatePresence>
  )
}
