import { afterAll, beforeAll, expect, test } from 'bun:test'
import { Database } from 'bun:sqlite'

import app from '../src/worker/index'

/*
  API tests for the admin team: the owner-only rules, the self-edit path and
  the session cleanup after a password change.

  They run against an in-memory SQLite database behind a small D1-shaped
  adapter. No network, no Cloudflare account.
*/

const sqlite = new Database(':memory:')

// Each bind() makes a new statement, like D1. The seed rebinds one prepared
// insert five times, so a shared binding would keep only the last row.
function prepare(sql: string) {
  const make = (values: unknown[]) => ({
    bind(...next: unknown[]) {
      return make(next)
    },
    async first() {
      return sqlite.prepare(sql).get(...(values as never[])) ?? null
    },
    async all() {
      return { results: sqlite.prepare(sql).all(...(values as never[])), success: true, meta: {} }
    },
    async run() {
      sqlite.prepare(sql).run(...(values as never[]))
      return { success: true, meta: {} }
    },
  })
  return make([])
}

const db = {
  prepare,
  async batch(statements: { run: () => Promise<unknown> }[]) {
    const out = []
    for (const statement of statements) out.push(await statement.run())
    return out
  },
  async exec(sql: string) {
    sqlite.exec(sql)
    return { count: 0, duration: 0 }
  },
}

const env = { ASSETS: undefined, DB: db }

const call = (path: string, options: { method?: string; body?: unknown; cookie?: string } = {}) => {
  const method = options.method ?? 'GET'
  return app.request(
    `https://example.test${path}`,
    {
      method,
      headers: {
        ...(options.body ? { 'content-type': 'application/json' } : {}),
        ...(method !== 'GET' ? { 'x-requested-with': 'fetch' } : {}),
        ...(options.cookie ? { cookie: options.cookie } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    },
    env,
  )
}

const cookieOf = (response: Response) => (response.headers.get('set-cookie') ?? '').split(';')[0]
const me = async (cookie: string) => (await (await call('/api/me', { cookie })).json()) as { admin: { id: string; role: string } | null }

let ownerCookie = ''
let adminCookie = ''

beforeAll(async () => {
  const setup = await call('/api/setup', { method: 'POST', body: { password: 'OwnerPass123' } })
  expect(setup.status).toBe(200)
  ownerCookie = cookieOf(setup)

  const created = await call('/api/team/admin-2', {
    method: 'PATCH',
    cookie: ownerCookie,
    body: { username: 'Second Admin', email: 'second@example.invalid', password: 'SecondPass123' },
  })
  expect(created.status).toBe(200)

  const signIn = await call('/api/sign-in', { method: 'POST', body: { identifier: 'second@example.invalid', password: 'SecondPass123' } })
  expect(signIn.status).toBe(200)
  adminCookie = cookieOf(signIn)
})

afterAll(() => {
  sqlite.close()
})

test('the owner can read the team', async () => {
  const response = await call('/api/team', { cookie: ownerCookie })
  expect(response.status).toBe(200)
  const data = (await response.json()) as { admins: unknown[] }
  expect(data.admins.length).toBe(5)
})

test('an admin cannot read the team', async () => {
  const response = await call('/api/team', { cookie: adminCookie })
  expect(response.status).toBe(403)
  expect(((await response.json()) as { error: string }).error).toBe('Only the owner can see the team.')
})

test('an admin cannot edit another account', async () => {
  const response = await call('/api/team/admin-1', { method: 'PATCH', cookie: adminCookie, body: { password: 'Changed12345' } })
  expect(response.status).toBe(403)
  expect(((await response.json()) as { error: string }).error).toBe('Only the owner can edit another account.')

  // The owner password did not change.
  const ownerSignIn = await call('/api/sign-in', { method: 'POST', body: { identifier: 'owner@example.invalid', password: 'OwnerPass123' } })
  expect(ownerSignIn.status).toBe(200)
})

test('an admin can edit their own account, and gets only that account back', async () => {
  const response = await call('/api/team/admin-2', { method: 'PATCH', cookie: adminCookie, body: { username: 'Second Admin Renamed' } })
  expect(response.status).toBe(200)
  const data = (await response.json()) as { admin: { id: string; username: string }; admins?: unknown }
  expect(data.admin.id).toBe('admin-2')
  expect(data.admin.username).toBe('Second Admin Renamed')
  expect(data.admins).toBeUndefined()
})

test('a self password change ends the other sessions and keeps the current one', async () => {
  const other = await call('/api/sign-in', { method: 'POST', body: { identifier: 'second@example.invalid', password: 'SecondPass123' } })
  expect(other.status).toBe(200)
  const otherCookie = cookieOf(other)

  const changed = await call('/api/team/admin-2', { method: 'PATCH', cookie: adminCookie, body: { password: 'NewPass12345' } })
  expect(changed.status).toBe(200)

  expect((await me(otherCookie)).admin).toBeNull()
  expect((await me(adminCookie)).admin?.id).toBe('admin-2')

  const oldPassword = await call('/api/sign-in', { method: 'POST', body: { identifier: 'second@example.invalid', password: 'SecondPass123' } })
  expect(oldPassword.status).toBe(401)
  const newPassword = await call('/api/sign-in', { method: 'POST', body: { identifier: 'second@example.invalid', password: 'NewPass12345' } })
  expect(newPassword.status).toBe(200)
})

test('the owner changing another password ends all sessions for that account', async () => {
  const session = await call('/api/sign-in', { method: 'POST', body: { identifier: 'second@example.invalid', password: 'NewPass12345' } })
  expect(session.status).toBe(200)
  const sessionCookie = cookieOf(session)

  const changed = await call('/api/team/admin-2', { method: 'PATCH', cookie: ownerCookie, body: { password: 'OwnerSet456' } })
  expect(changed.status).toBe(200)

  expect((await me(sessionCookie)).admin).toBeNull()
  expect((await me(ownerCookie)).admin?.role).toBe('owner')
})
