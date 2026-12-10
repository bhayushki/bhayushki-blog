import { useSyncExternalStore } from 'react'

/*
  A tiny persisted store: one localStorage key, JSON value, subscribers.
  Used for the theme, bookmarks, reading progress, the podcast player and
  the resource-download lead. Survives reloads, syncs across tabs, and
  falls back to memory when storage is blocked (private mode).
*/
export interface Store<T> {
  get: () => T
  set: (next: T | ((prev: T) => T)) => void
  subscribe: (fn: () => void) => () => void
}

export function createStore<T>(key: string, initial: T): Store<T> {
  const storageKey = `contenthub:${key}`
  let value = read()
  const subs = new Set<() => void>()

  function read(): T {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(storageKey) : null
      return raw == null ? initial : (JSON.parse(raw) as T)
    } catch {
      return initial
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (e) => {
      if (e.key !== storageKey) return
      value = read()
      subs.forEach((fn) => fn())
    })
  }

  return {
    get: () => value,
    set(next) {
      value = typeof next === 'function' ? (next as (prev: T) => T)(value) : next
      try {
        localStorage.setItem(storageKey, JSON.stringify(value))
      } catch {
        /* storage blocked: keep the in-memory value */
      }
      subs.forEach((fn) => fn())
    },
    subscribe(fn) {
      subs.add(fn)
      return () => subs.delete(fn)
    },
  }
}

export function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.get)
}
