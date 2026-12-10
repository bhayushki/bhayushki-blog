import { createContext, createElement, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'

import { POSTS, type Post } from '../data'
import { api } from './api'

/*
  Posts come from the Worker (D1) and fall back to the bundled WordPress
  archive when the database is not connected. The provider fetches once per
  visit; the admin desk calls refresh() after a publish or delete.
*/
interface PostsState {
  posts: Post[]
  /** True when the posts above came from the database. */
  db: boolean
  loading: boolean
  refresh: () => Promise<void>
}

const PostsContext = createContext<PostsState>({ posts: POSTS, db: false, loading: true, refresh: async () => {} })

export function PostsProvider({ children }: { children: ReactNode }) {
  const [posts, setPosts] = useState<Post[]>(POSTS)
  const [db, setDb] = useState(false)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const res = await api.posts()
      setDb(res.db)
      setPosts(res.db ? res.posts : POSTS)
    } catch {
      setDb(false)
      setPosts(POSTS)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  return createElement(PostsContext.Provider, { value: { posts, db, loading, refresh } }, children)
}

export const usePostsState = () => useContext(PostsContext)
export const useSitePosts = () => useContext(PostsContext).posts
