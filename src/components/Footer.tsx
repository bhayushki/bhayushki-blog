import { Rss } from 'lucide-react'
import { Link } from 'react-router'

import { CATEGORIES, SITE, topicHref } from '../data'
import { useUi } from '../lib/ui'
import { Logo } from './Nav'
import { Button, Container } from './ui'

export function Footer() {
  const { openSearch } = useUi()
  const cols = [
    { title: 'Topics', links: CATEGORIES.map((c) => ({ to: topicHref(c.id), label: c.label })) },
    { title: 'Explore', links: [{ to: '/blog', label: 'All posts' }, { to: '/saved', label: 'Saved posts' }, { to: '/authors/bhayushki', label: 'About the writer' }] },
    { title: 'Site', links: [{ to: '/blog?sort=oldest', label: 'From the start' }] },
  ]
  return (
    <footer className="site-footer mt-24 border-t border-line bg-surface">
      <Container className="grid gap-10 py-14 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <Logo />
          <p className="mt-4 max-w-[320px] text-[15px] leading-relaxed text-muted">{SITE.tagline}</p>
          <div className="mt-5 flex gap-2">
            <Button size="sm" variant="secondary" onClick={openSearch} className="h-10">
              Search
            </Button>
          </div>
        </div>
        {cols.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <p className="text-[13px] font-bold tracking-[0.06em] text-ink uppercase">{c.title}</p>
            <ul className="mt-3 space-y-0.5">
              {c.links.map((l) => (
                <li key={l.to + l.label}>
                  <Link to={l.to} className="inline-flex min-h-10 items-center text-[15px] text-muted transition-colors hover:text-ink">
                    <span className="title-link">{l.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </Container>
      <Container className="flex flex-col gap-3 border-t border-line py-6 text-[13.5px] text-muted sm:flex-row sm:items-center sm:justify-between">
        <span>
          © {new Date().getFullYear()} {SITE.name}. All rights reserved.
        </span>
        <span className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <a href="/certificates/domain-certificate.pdf" target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center hover:text-ink">
            Domain certificate
          </a>
          <a href="/rss.xml" className="inline-flex min-h-10 items-center gap-1.5 hover:text-ink">
            <Rss className="size-3.5" /> RSS
          </a>
          <a href="/sitemap.xml" className="inline-flex min-h-10 items-center hover:text-ink">
            Sitemap
          </a>
        </span>
      </Container>
    </footer>
  )
}
