import { motion } from 'motion/react'
import { Bookmark } from 'lucide-react'

import { postBySlug } from '../data'
import { useBookmarks } from '../lib/bookmarks'
import { cx } from '../lib/cx'
import { useUi } from '../lib/ui'
import { IconButton } from './ui'

/**
 * Save / unsave a post (localStorage, see lib/bookmarks). `variant="card"`
 * floats on a cover image; `plain` sits in a toolbar; `outline` matches the
 * share rail.
 */
export function BookmarkButton({ slug, variant = 'plain', className }: { slug: string; variant?: 'plain' | 'card' | 'outline'; className?: string }) {
  const { has, toggle } = useBookmarks()
  const { toast } = useUi()
  const on = has(slug)
  const title = postBySlug(slug)?.title ?? 'post'
  return (
    <IconButton
      label={on ? `Remove “${title}” from saved` : `Save “${title}”`}
      title={on ? 'Remove from saved' : 'Save for later'}
      pressed={on}
      outline={variant === 'outline'}
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        const added = toggle(slug)
        toast(added ? 'Saved to your reading list' : 'Removed from saved', added ? { label: 'View', to: '/saved' } : undefined)
      }}
      className={cx(
        'z-10',
        variant === 'card' && 'bg-white/95 text-[#111] shadow-card hover:bg-white',
        on && variant !== 'card' && 'text-accent',
        className,
      )}
    >
      <motion.span key={String(on)} initial={{ scale: on ? 0.6 : 1 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 15 }} className="grid">
        <Bookmark className="size-[18px]" strokeWidth={2} fill={on ? 'currentColor' : 'none'} />
      </motion.span>
    </IconButton>
  )
}
