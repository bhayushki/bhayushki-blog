import { createStore, useStore } from './storage'

export type Theme = 'light' | 'dark'

/** null = no saved choice: start dark, as index.html does before first paint. */
export const themeStore = createStore<Theme | null>('theme', null)

export function resolvedTheme(): Theme {
  return themeStore.get() ?? 'dark'
}

export function applyTheme() {
  const t = resolvedTheme()
  document.documentElement.dataset.theme = t
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#05070d' : '#f8faff')
}

if (typeof window !== 'undefined') {
  themeStore.subscribe(applyTheme)
}

export function useTheme(): [Theme, (t: Theme) => void] {
  const stored = useStore(themeStore)
  return [stored ?? 'dark', (t) => themeStore.set(t)]
}
