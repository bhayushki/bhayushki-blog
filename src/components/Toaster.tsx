import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { Link } from 'react-router'

import { useUi } from '../lib/ui'

/** Short confirmations ("Saved to your list"). Polite live region. */
export function Toaster() {
  const { toasts, dismissToast } = useUi()
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-[70] flex flex-col items-center gap-2 px-4">
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-auto flex min-h-12 items-center gap-3 rounded-full bg-ink py-1.5 pr-1.5 pl-5 text-[14.5px] font-medium text-bg shadow-pop"
          >
            <span role="status">{t.message}</span>
            {t.action && (
              <Link to={t.action.to} onClick={() => dismissToast(t.id)} className="flex min-h-9 items-center rounded-full px-2 font-bold underline-offset-4 hover:underline">
                {t.action.label}
              </Link>
            )}
            <button type="button" onClick={() => dismissToast(t.id)} aria-label="Dismiss" className="grid size-9 place-items-center rounded-full opacity-70 transition hover:bg-bg/15 hover:opacity-100">
              <X className="size-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
