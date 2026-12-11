import type { Post } from '../data'

/*
  The browser side of the Worker API. Posts, accounts and sessions live in D1
  (see src/worker/db.ts). Every call is same-origin, so the session cookie is
  sent automatically.
*/
export interface PublicAdmin {
  id: string
  username: string
  email: string
  role: 'owner' | 'admin'
  active: boolean
}

export interface Me {
  db: boolean
  setup: boolean
  admin: PublicAdmin | null
}

export interface GitHubSync {
  enabled: boolean
  synced: boolean
  commit?: string
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    credentials: 'same-origin',
    ...init,
    headers: {
      // Mutations need this header; it blocks cross-site form posts and
      // cross-origin fetches (see the Worker's CSRF check).
      'x-requested-with': 'fetch',
      // FormData sets its own multipart content type, with the boundary.
      ...(typeof init.body === 'string' ? { 'content-type': 'application/json' } : {}),
      ...(init.headers as Record<string, string> | undefined),
    },
  })
  const data = (await res.json().catch(() => ({}))) as T & { error?: string }
  if (!res.ok) throw new Error(data.error ?? 'Something went wrong.')
  return data
}

export const api = {
  posts: () => request<{ posts: Post[]; db: boolean }>('/api/posts'),
  me: () => request<Me>('/api/me'),
  setup: (password: string) => request<{ admin: PublicAdmin }>('/api/setup', { method: 'POST', body: JSON.stringify({ password }) }),
  signIn: (identifier: string, password: string) =>
    request<{ admin: PublicAdmin }>('/api/sign-in', { method: 'POST', body: JSON.stringify({ identifier, password }) }),
  signOut: () => request<{ ok: true }>('/api/sign-out', { method: 'POST' }),
  team: () => request<{ admins: PublicAdmin[] }>('/api/team'),
  updateAdmin: (id: string, patch: { username?: string; email?: string; password?: string }) =>
    request<{ admin: PublicAdmin; admins?: PublicAdmin[] }>(`/api/team/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  savePost: (post: Post) =>
    request<{ post: Post; github?: GitHubSync }>('/api/admin/posts', { method: 'POST', body: JSON.stringify({ post }) }),
  uploadImage: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return request<{ url: string }>('/api/media', { method: 'POST', body: form })
  },
  deletePost: (slug: string) =>
    request<{ ok: true; github?: GitHubSync }>(`/api/admin/posts/${encodeURIComponent(slug)}`, { method: 'DELETE' }),
}
