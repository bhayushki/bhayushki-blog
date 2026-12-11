import { motion } from 'motion/react'
import { Bookmark, Menu, Search, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router'

import { SITE } from '../data'
import { useBookmarks } from '../lib/bookmarks'
import { cx } from '../lib/cx'
import { useUi } from '../lib/ui'
import { Dialog } from './Dialog'
import { ThemeToggle } from './ThemeToggle'
import { Container, IconButton } from './ui'

/** Two-tone wordmark: "Content" in ink, "Hub" in the accent. */
export function Logo({ className }: { className?: string }) {
  return (
    <Link to="/" aria-label={`${SITE.name} home`} className={cx('hit-y text-[22px] leading-[18px] font-bold tracking-[-0.035em] min-[380px]:text-[25px]', className)}>
      <span className="text-ink">{SITE.wordmark[0]}</span>
      <span className="ml-[0.16em] text-aurora">{SITE.wordmark[1]}</span>
    </Link>
  )
}

function SavedLink({ className }: { className?: string }) {
  const { slugs } = useBookmarks()
  return (
    <Link
      to="/saved"
      aria-label={`Saved posts${slugs.length ? ` (${slugs.length})` : ''}`}
      title="Saved posts"
      className={cx('relative grid size-10 place-items-center rounded-full text-ink transition-[background-color,transform] duration-200 hover:bg-surface-2 active:scale-90', className)}
    >
      <Bookmark className="size-[21px]" strokeWidth={1.9} />
      {slugs.length > 0 && (
        <motion.span
          key={slugs.length}
          initial={{ scale: 0.4 }}
          animate={{ scale: 1 }}
          className="absolute top-1 right-0.5 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-brand px-1 text-[10.5px] font-bold text-on-brand tabular-nums"
        >
          {slugs.length}
        </motion.span>
      )}
    </Link>
  )
}

export function Nav() {
  const { openSearch } = useUi()
  const [menu, setMenu] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const location = useLocation()

  useEffect(() => setMenu(false), [location.pathname])
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header className={cx('site-nav sticky top-0 z-40 border-b border-line bg-[var(--nav-bg)] backdrop-blur-xl transition-[box-shadow] duration-300', scrolled && 'shadow-nav')}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-control focus:bg-elevated focus:px-4 focus:py-2 focus:font-semibold focus:shadow-pop">
        Skip to content
      </a>
      <Container className="flex h-[73px] items-center">
        <Logo />
        <nav aria-label="Primary" className="ml-[37px] hidden items-center gap-[35px] lg:flex">
          {SITE.nav.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) => cx('group relative py-2 text-[16px] transition-colors duration-200', isActive ? 'text-ink' : 'text-ink-3 hover:text-ink')}
            >
              {({ isActive }) => (
                <>
                  {l.label}
                  <span
                    className={cx(
                      'absolute inset-x-0 -bottom-[1px] h-[2px] origin-left rounded-full bg-accent transition-transform duration-300 ease-out-soft',
                      isActive ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100',
                    )}
                  />
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-0.5 sm:gap-1.5">
          <ThemeToggle className="max-sm:hidden" />
          <SavedLink className="max-sm:hidden" />
          <IconButton label="Search (Ctrl K)" onClick={openSearch} className="sm:mr-[14px]">
            <Search className="size-[23px]" strokeWidth={1.9} />
          </IconButton>
          <IconButton label="Menu" aria-expanded={menu} onClick={() => setMenu(true)} className="lg:hidden">
            <Menu className="size-[22px]" />
          </IconButton>
        </div>
      </Container>

      <Dialog open={menu} onClose={() => setMenu(false)} placement="right" label="Menu" className="lg:hidden">
        <div className="flex items-center justify-between">
          <Logo className="text-[22px]" />
          <IconButton label="Close menu" onClick={() => setMenu(false)}>
            <X className="size-5" />
          </IconButton>
        </div>
        <nav aria-label="Mobile" className="mt-8 flex flex-col">
          {[...SITE.nav, { to: '/saved', label: 'Saved' }].map((l, i) => (
            <motion.div key={l.to} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 + i * 0.04 }}>
              <NavLink to={l.to} className={({ isActive }) => cx('block border-b border-line py-4 text-[20px] font-semibold', isActive ? 'text-accent' : 'text-ink')}>
                {l.label}
              </NavLink>
            </motion.div>
          ))}
        </nav>
        <div className="mt-6 flex items-center justify-between rounded-card bg-surface py-1 pr-1 pl-4 text-[15px] font-semibold">
          Appearance
          <ThemeToggle />
        </div>
      </Dialog>
    </header>
  )
}
