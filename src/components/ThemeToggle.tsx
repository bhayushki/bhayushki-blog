import { AnimatePresence, motion } from 'motion/react'
import { Moon, Sun } from 'lucide-react'

import { useTheme } from '../lib/theme'
import { IconButton } from './ui'

/** Sun/moon switch. Remembers the choice; until then it follows the OS. */
export function ThemeToggle({ className }: { className?: string }) {
  const [theme, setTheme] = useTheme()
  const dark = theme === 'dark'
  return (
    <IconButton label={dark ? 'Switch to light theme' : 'Switch to dark theme'} pressed={dark} onClick={() => setTheme(dark ? 'light' : 'dark')} className={className}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={theme}
          initial={{ opacity: 0, rotate: -60, scale: 0.6 }}
          animate={{ opacity: 1, rotate: 0, scale: 1 }}
          exit={{ opacity: 0, rotate: 60, scale: 0.6 }}
          transition={{ duration: 0.22 }}
          className="grid"
        >
          {dark ? <Moon className="size-[21px]" strokeWidth={1.9} /> : <Sun className="size-[21px]" strokeWidth={1.9} />}
        </motion.span>
      </AnimatePresence>
    </IconButton>
  )
}
