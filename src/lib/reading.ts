import { createStore, useStore } from './storage'

/** How far into each article the reader got: slug -> { pct 0..1, at ISO }. */
export type Progress = Record<string, { pct: number; at: string }>
export const progressStore = createStore<Progress>('reading', {})

export const saveProgress = (slug: string, pct: number) =>
  progressStore.set((m) => {
    const prev = m[slug]?.pct ?? 0
    // Only rewrite when it moved a noticeable amount, so scroll stays cheap.
    if (Math.abs(prev - pct) < 0.02) return m
    return { ...m, [slug]: { pct: Math.round(pct * 1000) / 1000, at: new Date().toISOString() } }
  })

export const forgetProgress = (slug: string) =>
  progressStore.set((m) => {
    const next = { ...m }
    delete next[slug]
    return next
  })

/** Articles started but not finished, most recent first. */
export function useInProgress(limit = 3) {
  const map = useStore(progressStore)
  return Object.entries(map)
    .filter(([, v]) => v.pct >= 0.04 && v.pct < 0.95)
    .sort((a, b) => b[1].at.localeCompare(a[1].at))
    .slice(0, limit)
    .map(([slug, v]) => ({ slug, ...v }))
}

export const useProgress = (slug: string) => useStore(progressStore)[slug]
