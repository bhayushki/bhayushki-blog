import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { useEffect } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router'

import { Footer } from './components/Footer'
import { Nav } from './components/Nav'
import { SearchOverlay } from './components/SearchOverlay'
import { Toaster } from './components/Toaster'
import { PostsProvider } from './lib/sitePosts'
import { UiProvider } from './lib/ui'
import { Admin } from './pages/Admin'
import { Article } from './pages/Article'
import { Author } from './pages/Author'
import { Home } from './pages/Home'
import { Listing } from './pages/Listing'
import { NotFound } from './pages/NotFound'
import { Saved } from './pages/Saved'
import { Topic } from './pages/Topic'

function ScrollToTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (!hash) window.scrollTo({ top: 0 })
  }, [pathname, hash])
  return null
}

// Page transitions: the outgoing page fades up and out, the next fades in.
// Keyed by pathname only, so filter and page changes (?page=) don't re-animate.
function Pages() {
  const location = useLocation()
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.main
        id="main"
        tabIndex={-1}
        key={location.pathname}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
        className="min-h-[70vh] outline-none"
      >
        <Routes location={location}>
          <Route index element={<Home />} />
          <Route path="blog" element={<Listing />} />
          <Route path="blog/:slug" element={<Article />} />
          <Route path="topics/:id" element={<Topic kind="topic" />} />
          <Route path="tags/:id" element={<Topic kind="tag" />} />
          <Route path="authors/:id" element={<Author />} />
          <Route path="saved" element={<Saved />} />
          <Route path="admin" element={<Admin />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </motion.main>
    </AnimatePresence>
  )
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <PostsProvider>
          <UiProvider>
            <ScrollToTop />
            <Nav />
            <Pages />
            <Footer />
            <SearchOverlay />
            <Toaster />
          </UiProvider>
        </PostsProvider>
      </BrowserRouter>
    </MotionConfig>
  )
}
