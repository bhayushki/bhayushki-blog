import { useEffect, useState } from 'react'

import { slugify, type Block } from '../data'
import { cx } from '../lib/cx'

export function tocItems(blocks: Block[]) {
  return blocks
    .filter((b): b is Extract<Block, { type: 'h2' | 'h3' }> => b.type === 'h2' || b.type === 'h3')
    .map((b) => ({ id: slugify(b.text), text: b.text, level: b.type === 'h2' ? 2 : 3 }))
}

/** Sticky table of contents; highlights the heading currently in view. */
export function Toc({ blocks, className }: { blocks: Block[]; className?: string }) {
  const items = tocItems(blocks)
  const [active, setActive] = useState(items[0]?.id)

  useEffect(() => {
    const els = items.map((i) => document.getElementById(i.id)).filter((e): e is HTMLElement => !!e)
    const onScroll = () => {
      let current = els[0]?.id
      for (const el of els) if (el.getBoundingClientRect().top < 140) current = el.id
      setActive(current)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocks])

  if (!items.length) return null
  return (
    <nav aria-label="Table of contents" className={className}>
      <p className="text-[12px] font-bold tracking-[0.08em] text-faint uppercase">On this page</p>
      <ul className="relative mt-4 border-l border-line">
        {items.map((i) => (
          <li key={i.id}>
            <a
              href={`#${i.id}`}
              onClick={(e) => {
                e.preventDefault()
                document.getElementById(i.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                history.replaceState(null, '', `#${i.id}`)
              }}
              className={cx(
                '-ml-px flex min-h-10 items-center border-l-2 py-1.5 text-[14px] leading-snug transition-colors duration-200',
                i.level === 3 ? 'pl-7' : 'pl-4',
                active === i.id ? 'border-accent font-semibold text-ink' : 'border-transparent text-muted hover:text-ink',
              )}
            >
              {i.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
