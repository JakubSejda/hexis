import { describe, it, expect, beforeEach, afterAll, vi } from 'vitest'
import { eq, like } from 'drizzle-orm'

vi.hoisted(() => {
  process.env.OWNER_EMAIL = 'pwd-owner@hexis.local'
})
const { auth } = vi.hoisted(() => ({ auth: vi.fn() }))
vi.mock('@/lib/auth', () => ({ auth }))

import { db } from '@/db/client'
import { passwordResets, users } from '@/db/schema'
import { fetchSessionVersion, listOtherAccounts } from '@/lib/account-password'
import { hashPassword, verifyPassword } from '@/lib/password'
import { passwordChangeLimiter, passwordResetLimiter } from '@/lib/ratelimit'
import { PUT } from '@/app/api/user/password/route'
import { POST as CREATE } from '@/app/api/password-resets/route'
import { POST as ACCEPT } from '@/app/api/password-resets/accept/route'

const OWNER = 'pwd_owner0000000000000001'
const USER = 'pwd_user00000000000000001'
const OTHER = 'pwd_other0000000000000001'
const OLD = 'StareHeslo1'
const NEW = 'NoveHeslo2'

const signIn = (id: string | null, email = 'pwd-user@hexis.local') =>
  auth.mockResolvedValue(id ? { user: { id, email } } : null)
const asOwner = () => signIn(OWNER, 'pwd-owner@hexis.local')

const req = (body: unknown) =>
  new Request('http://x', { method: 'POST', body: JSON.stringify(body) })
const change = (currentPassword: string, password: string) =>
  PUT(req({ currentPassword, password }))
const accept = (token: unknown, password = NEW) => ACCEPT(req({ token, password }))

async function createLink(userId = USER) {
  asOwner()
  const res = await CREATE(req({ userId }))
  expect(res.status).toBe(201)
  return (await res.json()) as { token: string; expiresAt: string }
}

async function hasPassword(id: string, plain: string) {
  const row = await db.query.users.findFirst({ where: eq(users.id, id) })
  return verifyPassword(row!.passwordHash!, plain)
}

async function cleanUp() {
  await db.delete(passwordResets).where(like(passwordResets.userId, 'pwd\\_%'))
  await db.delete(users).where(like(users.id, 'pwd\\_%'))
}

beforeEach(async () => {
  await cleanUp()
  const passwordHash = await hashPassword(OLD)
  await db.insert(users).values(
    [OWNER, USER, OTHER].map((id) => ({
      id,
      email: `${id.replace(/_([a-z]+).*/, '-$1')}@hexis.local`,
      passwordHash,
    }))
  )
  passwordResetLimiter.reset('unknown')
  passwordChangeLimiter.reset(USER)
  signIn(USER)
})
afterAll(cleanUp)

describe('PUT /api/user/password', () => {
  it('changes the password, ends older sessions and touches nobody else', async () => {
    const { token } = await createLink()
    signIn(USER)
    expect((await change(OLD, NEW)).status).toBe(200)
    expect(await hasPassword(USER, NEW)).toBe(true)
    expect(await fetchSessionVersion(db, USER)).toBe(1)
    expect(await hasPassword(OTHER, OLD)).toBe(true)
    expect(await fetchSessionVersion(db, OTHER)).toBe(0)
    expect((await accept(token)).status).toBe(404)
  })

  it('needs a session, the current password and a strong new one', async () => {
    expect((await change('spatne', NEW)).status).toBe(403)
    expect((await change(OLD, 'slabe')).status).toBe(400)
    signIn(null)
    expect((await change(OLD, NEW)).status).toBe(401)
    expect(await hasPassword(USER, OLD)).toBe(true)
    expect(await fetchSessionVersion(db, USER)).toBe(0)
  })

  it('stops guessing after five attempts', async () => {
    for (let i = 0; i < 5; i++) expect((await change('spatne', NEW)).status).toBe(403)
    expect((await change(OLD, NEW)).status).toBe(429)
  })
})

describe('reset links', () => {
  it('can be made only by the owner, for an existing account', async () => {
    expect((await CREATE(req({ userId: OTHER }))).status).toBe(404)
    signIn(null)
    expect((await CREATE(req({ userId: OTHER }))).status).toBe(404)
    asOwner()
    expect((await CREATE(req({ userId: 'nobody' }))).status).toBe(404)
    expect((await CREATE(req({}))).status).toBe(404)
  })

  it('stores only a hash, for 24 hours', async () => {
    const { token, expiresAt } = await createLink()
    const row = await db.query.passwordResets.findFirst({ where: eq(passwordResets.userId, USER) })
    expect(JSON.stringify(row)).not.toContain(token)
    const hours = (new Date(expiresAt).getTime() - Date.now()) / 3_600_000
    expect(hours).toBeGreaterThan(23.9)
    expect(hours).toBeLessThanOrEqual(24)
  })

  it('sets a new password once and ends older sessions', async () => {
    const { token } = await createLink()
    signIn(null)
    expect((await accept(token, 'slabe')).status).toBe(400)
    const res = await accept(token)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ email: 'pwd-user@hexis.local' })
    expect(await hasPassword(USER, NEW)).toBe(true)
    expect(await hasPassword(OTHER, OLD)).toBe(true)
    expect(await fetchSessionVersion(db, USER)).toBe(1)
    expect((await accept(token, 'JineHeslo3')).status).toBe(404)
    expect(await hasPassword(USER, NEW)).toBe(true)
  })

  it('lets only one of two simultaneous uses through', async () => {
    const { token } = await createLink()
    const statuses = await Promise.all(
      [NEW, 'JineHeslo3'].map(async (p) => (await accept(token, p)).status)
    )
    expect(statuses.sort()).toEqual([200, 404])
    expect(await fetchSessionVersion(db, USER)).toBe(1)
  })

  it('replaces the previous link and refuses expired or made-up ones', async () => {
    const first = await createLink()
    const second = await createLink()
    expect((await accept(first.token)).status).toBe(404)
    await db
      .update(passwordResets)
      .set({ expiresAt: new Date(Date.now() - 60_000) })
      .where(eq(passwordResets.userId, USER))
    for (const t of [second.token, 'f'.repeat(48), '', 42]) {
      expect((await accept(t)).status).toBe(404)
    }
    expect(await hasPassword(USER, OLD)).toBe(true)
  })

  it('stops after ten attempts from one address', async () => {
    for (let i = 0; i < 10; i++) expect((await accept('x')).status).toBe(404)
    expect((await accept('x')).status).toBe(429)
  })
})

describe('accounts', () => {
  it('lists everyone but the owner, and reports a missing account', async () => {
    const ids = (await listOtherAccounts(db, OWNER)).map((a) => a.id)
    expect(ids).toEqual(expect.arrayContaining([USER, OTHER]))
    expect(ids).not.toContain(OWNER)
    expect(await fetchSessionVersion(db, 'nobody')).toBeNull()
  })
})
