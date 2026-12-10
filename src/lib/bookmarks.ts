import { createStore, useStore } from './storage'

/** Saved posts: slug -> ISO time saved. */
export const bookmarkStore = createStore<Record<string, string>>('bookmarks', {})

export function useBookmarks() {
  const map = useStore(bookmarkStore)
  const slugs = Object.keys(map).sort((a, b) => map[b].localeCompare(map[a]))
  return {
    slugs,
    has: (slug: string) => slug in map,
    toggle: (slug: string) => {
      const on = slug in bookmarkStore.get()
      bookmarkStore.set((m) => {
        const next = { ...m }
        if (on) delete next[slug]
        else next[slug] = new Date().toISOString()
        return next
      })
      return !on
    },
    clear: () => bookmarkStore.set({}),
  }
}
