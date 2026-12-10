import { motion } from 'motion/react'
import { useState } from 'react'
import { Link } from 'react-router'

import { ContinueReading } from '../components/ContinueReading'
import { Cover } from '../components/Cover'
import { Byline, PostCard, PostListItem, PostRow, postHref } from '../components/PostCard'
import { Reveal } from '../components/Reveal'
import { ArrowLink, Chip, Container, SectionHeading } from '../components/ui'
import { byDateDesc, CATEGORIES, heroPost, latestPosts, topicHref, type CategoryId } from '../data'
import { useMeta } from '../lib/meta'
import { useSitePosts } from '../lib/sitePosts'

const rise = (i: number) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.6, delay: 0.06 * i, ease: [0.22, 1, 0.36, 1] as const },
})

export function Home() {
  useMeta({})
  const posts = useSitePosts()
  const hero = heroPost(posts)
  const recent = latestPosts(5, posts).filter((p) => p.slug !== hero.slug).slice(0, 4)
  const latest = posts.filter((p) => p.slug !== hero.slug).sort(byDateDesc).slice(0, 6)
  const [cat, setCat] = useState<CategoryId>('blog')
  const inCat = posts.filter((p) => p.category === cat).sort(byDateDesc).slice(0, 4)

  return (
    <>
      {/* Hero: the newest post left, recent posts right. */}
      <Container className="pt-6 sm:pt-[55px]">
        <div className="grid gap-y-12 lg:grid-cols-[minmax(0,897fr)_minmax(0,433fr)] lg:gap-x-[37px]">
          <article className="group relative">
            <motion.div {...rise(0)} className="hero-frame">
              <Cover cover={hero.cover} eager className="aspect-[4/3] sm:aspect-[897/505]" />
            </motion.div>
            <motion.h1 {...rise(1)} className="text-lift mt-6 text-[32px] leading-[1.08] font-bold tracking-[-0.025em] sm:mt-[27px] sm:text-[45px] sm:leading-[1.04] sm:tracking-[-0.012em]">
              <Link to={postHref(hero)} className="title-link after:absolute after:inset-0 after:content-[''] [--ul:3px]">
                {hero.title}
              </Link>
            </motion.h1>
            <motion.p {...rise(2)} className="mt-4 max-w-[790px] text-[16.5px] leading-[1.6] text-muted sm:mt-[19px] sm:text-[18.5px] sm:leading-[1.5]">
              {hero.dek}
            </motion.p>
            <motion.div {...rise(3)}>
              <Byline post={hero} readTime className="mt-4 text-[16px] sm:mt-[18px] [&_a]:text-ink-2" />
            </motion.div>
          </article>

          <motion.aside {...rise(2)} aria-labelledby="featured-heading" className="lg:pt-[6px]">
            <h2 id="featured-heading" className="rule-gradient border-b border-line pb-[18px] text-[24px] leading-tight font-semibold tracking-[-0.012em] text-ink">
              Recent posts
            </h2>
            <div>
              {recent.map((post, i) => (
                <motion.div key={post.slug} {...rise(3 + i)}>
                  <PostRow post={post} className={i === recent.length - 1 ? 'border-b-0' : undefined} />
                </motion.div>
              ))}
            </div>
          </motion.aside>
        </div>
      </Container>

      <ContinueReading />

      {/* Latest */}
      <Container className="mt-20 sm:mt-28">
        <Reveal>
          <SectionHeading title="Latest" action={<ArrowLink to="/blog">View all</ArrowLink>} />
        </Reveal>
        <div className="mt-8 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {latest.map((post, i) => (
            <Reveal key={post.slug} delay={(i % 3) * 0.06}>
              <PostCard post={post} />
            </Reveal>
          ))}
        </div>
      </Container>

      {/* Browse by topic */}
      <Container className="mt-24 pb-4">
        <Reveal>
          <SectionHeading title="Browse by topic" action={<ArrowLink to={topicHref(cat)}>{CATEGORIES.find((c) => c.id === cat)?.label} hub</ArrowLink>} />
          <div className="no-scrollbar -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
            {CATEGORIES.map((c) => (
              <Chip key={c.id} active={cat === c.id} onClick={() => setCat(c.id)}>
                {c.label}
              </Chip>
            ))}
          </div>
        </Reveal>
        <motion.div key={cat} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          {inCat[0] && <PostCard post={inCat[0]} size="lg" />}
          <div className="flex flex-col gap-7">
            <p className="text-[15.5px] leading-relaxed text-muted">
              {CATEGORIES.find((c) => c.id === cat)?.blurb}{' '}
              <Link to={topicHref(cat)} className="font-semibold text-accent hover:underline">
                See all
              </Link>
            </p>
            {inCat.slice(1).map((post) => (
              <PostListItem key={post.slug} post={post} />
            ))}
          </div>
        </motion.div>
      </Container>
    </>
  )
}
