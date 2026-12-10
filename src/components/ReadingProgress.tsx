import { motion, useScroll, useSpring } from 'motion/react'
import type { RefObject } from 'react'

/** Thin accent bar under the header that fills as the article is read. */
export function ReadingProgress({ target }: { target: RefObject<HTMLElement | null> }) {
  const { scrollYProgress } = useScroll({ target, offset: ['start 80px', 'end end'] })
  const scaleX = useSpring(scrollYProgress, { stiffness: 220, damping: 34, restDelta: 0.001 })
  return (
    <motion.div
      aria-hidden
      className="fixed inset-x-0 top-0 z-50 h-[3px] origin-left bg-[image:var(--grad-brand)] shadow-[0_0_16px_var(--brand)]"
      style={{ scaleX }}
    />
  )
}
