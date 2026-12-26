import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import { eq, inArray, like } from 'drizzle-orm'

vi.hoisted(() => {
  process.env.OWNER_EMAIL = 'Inv-Owner@hexis.local'
})
const { auth } = vi.hoisted(() => ({ auth: vi.fn() }))
vi.mock('@/lib/auth', () => ({ auth }))

import { db } from '@/db/client'
import { invites, plans, planExercises, plateInventories, users } from '@/db/schema'
import { verifyPassword } from '@/lib/password'
import { inviteAcceptLimiter } from '@/lib/ratelimit'
import { GET, POST } from '@/app/api/invites/route'
import { DELETE } from '@/app/api/invites/[id]/route'
import { POST as ACCEPT } from '@/app/api/invites/accept/route'

const OWNER = 'inv_owner0000000000000001'
const TAKEN = 'inv-taken@hexis.local'
const PASSWORD = 'Testovaci1'

const signIn = (email: string | null) =>
  auth.mockResolvedValue(email ? { user: { id: OWNER, email } } : null)

const json = (body: unknown) =>
  new Request('http://x', { method: 'POST', body: JSON.stringify(body) })

async function create(note?: string) {
  const res = await POST(json({ note }))
  expect(res.status).toBe(201)
  return (await res.json()) as { invite: { id: number; note: string | null }; token: string }
}

const accept = (token: unknown, over: Record<string, unknown> = {}) =>
  ACCEPT(json({ token, name: 'Tester', email: 'inv-new@hexis.local', password: PASSWORD, ...over }))

const revoke = (id: number | string) =>
  DELETE(new Request('http://x', { method: 'DELETE' }), {
    params: Promise.resolve({ id: String(id) }),
  })

const byEmail = (email: string) => db.query.users.findFirst({ where: eq(users.email, email) })

async function cleanUp() {
  const made = await db.select({ id: users.id }).from(users).where(like(users.email, 'inv-%'))
  const ids = made.map((u) => u.id)
  if (ids.length) {
    const owned = await db.select({ id: plans.id }).from(plans).where(inArray(plans.userId, ids))
    if (owned.length) {
      await db.delete(planExercises).where(
        inArray(
          planExercises.planId,
          owned.map((p) => p.id)
        )
      )
    }
    await db.delete(plans).where(inArray(plans.userId, ids))
    await db.delete(plateInventories).where(inArray(plateInventories.userId, ids))
    await db.delete(users).where(inArray(users.id, ids))
  }
  await db.delete(invites).where(eq(invites.createdBy, OWNER))
}

beforeAll(async () => {
  await cleanUp()
  await db.insert(users).values({ id: 'inv_taken0000000000000001', email: TAKEN, name: 'Taken' })
})
afterAll(cleanUp)
beforeEach(() => {
  inviteAcceptLimiter.reset('unknown')
  signIn('inv-owner@hexis.local')
})

describe('owner endpoints', () => {
  it.each([null, 'inv-other@hexis.local'])('answer 404 to anyone else (%s)', async (email) => {
    const { invite } = await create()
    signIn(email)
    expect((await GET()).status).toBe(404)
    expect((await POST(json({}))).status).toBe(404)
    expect((await revoke(invite.id)).status).toBe(404)
    expect(await db.query.invites.findFirst({ where: eq(invites.id, invite.id) })).toBeDefined()
  })

  it('returns the token once and stores only its hash', async () => {
    const { invite, token } = await create('  Petr  ')
    expect(invite.note).toBe('Petr')
    const row = await db.query.invites.findFirst({ where: eq(invites.id, invite.id) })
    expect(JSON.stringify(row)).not.toContain(token)
    const days = (row!.expiresAt.getTime() - Date.now()) / 86_400_000
    expect(days).toBeGreaterThan(6.99)
    expect(days).toBeLessThan(7.01)
    const list = await (await GET()).json()
    expect(list.invites.map((i: { id: number }) => i.id)).toContain(invite.id)
    expect(JSON.stringify(list)).not.toContain(token)
  })

  it('revokes an open invite, once', async () => {
    const { invite, token } = await create()
    expect((await revoke(invite.id)).status).toBe(204)
    expect((await revoke(invite.id)).status).toBe(404)
    expect((await revoke('x')).status).toBe(404)
    expect((await accept(token)).status).toBe(404)
  })
})

describe('accepting an invite', () => {
  it('creates a seeded account that starts in onboarding, and works once', async () => {
    const { invite, token } = await create()
    const email = 'inv-first@hexis.local'
    signIn(null)
    expect((await accept(token, { email: 'INV-first@hexis.local' })).status).toBe(201)

    const user = await byEmail(email)
    expect(user).toMatchObject({ name: 'Tester', level: 1, onboardedAt: null })
    expect(await verifyPassword(user!.passwordHash!, PASSWORD)).toBe(true)
    expect(await db.select().from(plans).where(eq(plans.userId, user!.id))).toHaveLength(4)
    expect(
      await db.query.plateInventories.findFirst({ where: eq(plateInventories.userId, user!.id) })
    ).toBeDefined()

    const row = await db.query.invites.findFirst({ where: eq(invites.id, invite.id) })
    expect(row).toMatchObject({ usedBy: user!.id })
    expect(row!.usedAt).not.toBeNull()

    expect((await accept(token, { email: 'inv-second@hexis.local' })).status).toBe(404)
    expect(await byEmail('inv-second@hexis.local')).toBeUndefined()

    signIn('inv-owner@hexis.local')
    expect((await revoke(invite.id)).status).toBe(404)
  })

  it('lets only one of two simultaneous claims through', async () => {
    const { token } = await create()
    const emails = ['inv-race1@hexis.local', 'inv-race2@hexis.local']
    const statuses = await Promise.all(
      emails.map(async (email) => (await accept(token, { email })).status)
    )
    expect(statuses.sort()).toEqual([201, 404])
    expect((await Promise.all(emails.map(byEmail))).filter(Boolean)).toHaveLength(1)
  })

  it('answers expired, unknown and malformed tokens identically', async () => {
    const { invite, token } = await create()
    await db
      .update(invites)
      .set({ expiresAt: new Date(Date.now() - 60_000) })
      .where(eq(invites.id, invite.id))
    const answers = await Promise.all(
      [token, 'f'.repeat(48), '', 42, undefined].map(async (t) => {
        const res = await accept(t)
        return [res.status, await res.text()]
      })
    )
    expect(new Set(answers.map(String)).size).toBe(1)
    expect(answers[0]![0]).toBe(404)
  })

  it('keeps the invite usable after a taken e-mail or a weak password', async () => {
    const { token } = await create()
    expect((await accept(token, { email: TAKEN })).status).toBe(409)
    const weak = await accept(token, { password: 'slabe' })
    expect(weak.status).toBe(400)
    expect((await weak.json()).issues[0].path).toEqual(['password'])
    expect((await accept(token, { email: 'inv-third@hexis.local' })).status).toBe(201)
  })

  it('stops after ten attempts from one address', async () => {
    for (let i = 0; i < 10; i++) expect((await accept('x')).status).toBe(404)
    const res = await accept('x')
    expect(res.status).toBe(429)
    expect(Number(res.headers.get('retry-after'))).toBeGreaterThan(0)
  })
})
