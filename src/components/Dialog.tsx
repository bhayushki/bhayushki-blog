import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

import { cx } from '../lib/cx'
import { EASE_OUT } from '../lib/motion'
import { useScrollLock } from '../lib/ui'

/*
  The one overlay primitive: newsletter modal, search palette, resource
  download gate, mobile menu drawer and confirmations all use it.

  - Esc and a click on the scrim close it.
  - Focus moves in (to [data-autofocus] or the first control), Tab and
    Shift+Tab are trapped inside, and focus returns to the opener on close.
  - Page scroll is locked while it is open.

  Placements: `center` (modal; a bottom sheet on phones), `top` (command
  palette) and `right` (drawer).
*/
type Placement = 'center' | 'top' | 'right'

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'

export function useFocusTrap(ref: React.RefObject<HTMLElement | null>, active: boolean, onEscape?: () => void) {
  useEffect(() => {
    if (!active) return
    const opener = document.activeElement as HTMLElement | null
    const root = ref.current
    const focusables = () => [...(root?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])].filter((el) => el.offsetParent !== null || el === document.activeElement)
    const first = root?.querySelector<HTMLElement>('[data-autofocus]') ?? focusables()[0]
    // Wait a frame so the entrance animation has mounted the content.
    const raf = requestAnimationFrame(() => (first ?? root)?.focus({ preventScroll: true }))

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onEscape?.()
        return
      }
      if (e.key !== 'Tab' || !root) return
      const els = focusables()
      if (!els.length) {
        e.preventDefault()
        return
      }
      const firstEl = els[0]
      const lastEl = els[els.length - 1]
      if (e.shiftKey && (document.activeElement === firstEl || !root.contains(document.activeElement))) {
        e.preventDefault()
        lastEl.focus()
      } else if (!e.shiftKey && (document.activeElement === lastEl || !root.contains(document.activeElement))) {
        e.preventDefault()
        firstEl.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('keydown', onKey)
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active])
}

const panelMotion: Record<Placement, object> = {
  center: { initial: { opacity: 0, y: 40, scale: 0.98 }, animate: { opacity: 1, y: 0, scale: 1 }, exit: { opacity: 0, y: 24, scale: 0.98 }, transition: { duration: 0.32, ease: EASE_OUT } },
  top: { initial: { opacity: 0, y: -12, scale: 0.98 }, animate: { opacity: 1, y: 0, scale: 1 }, exit: { opacity: 0, y: -8, scale: 0.98 }, transition: { duration: 0.24, ease: EASE_OUT } },
  right: { initial: { x: '100%' }, animate: { x: 0 }, exit: { x: '100%' }, transition: { type: 'spring', damping: 32, stiffness: 320 } },
}

const wrap: Record<Placement, string> = {
  center: 'flex items-end justify-center sm:items-center sm:p-6',
  top: 'flex items-start justify-center px-3 pt-[9vh] sm:px-6',
  right: 'flex justify-end',
}
const panel: Record<Placement, string> = {
  center: 'max-h-[92vh] w-full overflow-y-auto rounded-t-dialog sm:max-w-[520px] sm:rounded-dialog',
  top: 'w-full max-w-[680px] overflow-hidden rounded-media ring-1 ring-line',
  right: 'flex h-full w-[min(340px,86vw)] flex-col overflow-y-auto overscroll-contain p-5',
}

export function Dialog({
  open,
  onClose,
  label,
  labelledBy,
  placement = 'center',
  className,
  closeButton = placement === 'center',
  children,
}: {
  open: boolean
  onClose: () => void
  /** Accessible name when there is no visible heading to point at. */
  label?: string
  labelledBy?: string
  placement?: Placement
  className?: string
  closeButton?: boolean
  children: ReactNode
}) {
  useScrollLock(open)
  return <AnimatePresence>{open && <Panel {...{ onClose, label, labelledBy, placement, className, closeButton }}>{children}</Panel>}</AnimatePresence>
}

function Panel({
  onClose,
  label,
  labelledBy,
  placement,
  className,
  closeButton,
  children,
}: {
  onClose: () => void
  label?: string
  labelledBy?: string
  placement: Placement
  className?: string
  closeButton: boolean
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref, true, onClose)
  /* Portalled to <body>: a fixed overlay inside the sticky nav (which has a
     backdrop-filter) would size and clip against the 73px header instead of
     the viewport. That left the mobile menu drawer transparent. */
  if (typeof document === 'undefined') return null
  return createPortal(
    <motion.div className={cx('fixed inset-0 z-[60]', wrap[placement])} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
      <div className="absolute inset-0 bg-scrim backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <motion.div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className={cx('relative bg-elevated text-ink shadow-pop outline-none', panel[placement], className)}
        {...panelMotion[placement]}
      >
        {closeButton && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-4 right-4 z-10 grid size-10 place-items-center rounded-full text-muted transition hover:bg-surface-2 hover:text-ink active:scale-90"
          >
            <X className="size-5" />
          </button>
        )}
        {children}
      </motion.div>
    </motion.div>,
    document.body,
  )
}
