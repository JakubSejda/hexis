import { describe, it, expect, beforeEach, afterAll, vi } from 'vitest'
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { eq, getTableColumns, getTableName, inArray, is, like } from 'drizzle-orm'
import { MySqlTable, type MySqlColumn } from 'drizzle-orm/mysql-core'

const { auth, ROOT } = vi.hoisted(() => {
  const ROOT = `${process.env.TEMP ?? process.env.TMPDIR ?? '/tmp'}/hexis-deletion-${process.pid}`
  process.env.STORAGE_ROOT = ROOT
  process.env.OWNER_EMAIL = 'del-owner@hexis.local'
  return { auth: vi.fn(), ROOT }
})
vi.mock('@/lib/auth', () => ({ auth }))

import { db } from '@/db/client'
import * as schema from '@/db/schema'
import { deleteAccount } from '@/lib/account-deletion'
import { hashPassword } from '@/lib/password'
import { deleteUserPhotos } from '@/lib/photo-storage'
import { passwordChangeLimiter } from '@/lib/ratelimit'
import { POST } from '@/app/api/user/delete/route'

const A = 'del_a000000000000000001'
const B = 'del_b000000000000000001'
const PASSWORD = 'Spravne1'

/** Every table with a user_id, read from the schema so that a new one cannot be forgotten. */
const userTables = Object.values(schema).flatMap((t) => {
  if (!is(t, MySqlTable)) return []
  const column = (getTableColumns(t) as Record<string, MySqlColumn>).userId
  return column ? [{ name: getTableName(t), table: t as MySqlTable, column }] : []
})

const s = schema

/** One row in every table that can hold personal data. */
async function fill(id: string) {
  await db.insert(s.users).values({
    id,
    email: `${id}@hexis.local`,
    passwordHash: await hashPassword(PASSWORD),
  })
  const [exercise] = await db
    .insert(s.exercises)
    .values({ userId: id, name: 'Vlastní cvik', type: 'db' })
    .$returningId()
  await db
    .insert(s.exerciseMuscleGroups)
    .values({ exerciseId: exercise!.id, muscleGroupId: 1, isPrimary: true })
  const [plan] = await db
    .insert(s.plans)
    .values({ userId: id, name: 'Plán', slug: 'del', order: 1 })
    .$returningId()
  await db.insert(s.planExercises).values({
    planId: plan!.id,
    exerciseId: exercise!.id,
    order: 1,
    targetSets: 3,
    repMin: 5,
    repMax: 8,
    restSec: 90,
  })
  const [session] = await db
    .insert(s.sessions)
    .values({ userId: id, planId: plan!.id, startedAt: new Date() })
    .$returningId()
  await db
    .insert(s.sessionSets)
    .values({ sessionId: session!.id, exerciseId: exercise!.id, setIndex: 1 })
  await db.insert(s.measurements).values({ userId: id, weekStart: '2026-12-28' })
  await db.insert(s.nutritionDays).values({ userId: id, date: '2026-12-28' })
  await db
    .insert(s.bodyPhotos)
    .values({ userId: id, takenAt: '2026-12-28', pose: 'front', storageKey: `${id}/x` })
  await db.insert(s.xpEvents).values({ userId: id, eventType: 'set_logged', xpDelta: 5 })
  await db.insert(s.plateInventories).values({ userId: id, plates: [] })
  const [reward] = await db
    .insert(s.rewards)
    .values({ userId: id, name: 'Kino', costXp: 10 })
    .$returningId()
  await db.insert(s.rewardRedemptions).values({ userId: id, rewardId: reward!.id, costXp: 10 })
  const [habit] = await db
    .insert(s.habits)
    .values({ userId: id, name: 'Voda', cadence: 'daily' })
    .$returningId()
  await db
    .insert(s.habitCompletions)
    .values({ userId: id, habitId: habit!.id, completedOn: '2026-12-28' })
  const expiresAt = new Date(Date.now() + 60_000)
  await db.insert(s.passwordResets).values({ userId: id, tokenHash: id, expiresAt })
  await db
    .insert(s.invites)
    .values({ tokenHash: id, note: 'Petr', createdBy: 'del_owner', expiresAt, usedBy: id })
  await db
    .insert(s.accounts)
    .values({ userId: id, type: 'oauth', provider: 'google', providerAccountId: id })
  await mkdir(join(ROOT, id), { recursive: true })
  await writeFile(join(ROOT, id, 'x.jpg'), 'photo')
  return { exerciseId: exercise!.id, planId: plan!.id, sessionId: session!.id }
}
type Ids = Awaited<ReturnType<typeof fill>>

/** Names of the tables that still hold something of this account. */
async function leftovers(id: string, ids: Ids) {
  const checks: [string, MySqlTable, MySqlColumn, string | number][] = [
    ...userTables.map(({ name, table, column }) => [name, table, column, id] as never),
    ['users', s.users, s.users.id, id],
    ['invites', s.invites, s.invites.usedBy, id],
    ['session_sets', s.sessionSets, s.sessionSets.sessionId, ids.sessionId],
    ['plan_exercises', s.planExercises, s.planExercises.planId, ids.planId],
    [
      'exercise_muscle_groups',
      s.exerciseMuscleGroups,
      s.exerciseMuscleGroups.exerciseId,
      ids.exerciseId,
    ],
  ]
  const found: string[] = []
  for (const [name, table, column, value] of checks) {
    if (await db.$count(table, eq(column, value))) found.push(name)
  }
  return found.sort()
}

async function cleanUp() {
  const ids = (t: typeof s.sessions | typeof s.plans | typeof s.exercises) =>
    db.select({ id: t.id }).from(t).where(like(t.userId, 'del\\_%'))
  const pick = (rows: { id: number }[]) => [0, ...rows.map((r) => r.id)]
  await db
    .delete(s.sessionSets)
    .where(inArray(s.sessionSets.sessionId, pick(await ids(s.sessions))))
  await db.delete(s.planExercises).where(inArray(s.planExercises.planId, pick(await ids(s.plans))))
  await db
    .delete(s.exerciseMuscleGroups)
    .where(inArray(s.exerciseMuscleGroups.exerciseId, pick(await ids(s.exercises))))
  for (const { table, column } of userTables) await db.delete(table).where(like(column, 'del\\_%'))
  await db.delete(s.invites).where(like(s.invites.tokenHash, 'del\\_%'))
  await db.delete(s.users).where(like(s.users.id, 'del\\_%'))
  await rm(ROOT, { recursive: true, force: true })
}

const signIn = (id: string | null, email = `${id}@hexis.local`) =>
  auth.mockResolvedValue(id ? { user: { id, email } } : null)
const remove = (currentPassword: unknown) =>
  POST(new Request('http://x', { method: 'POST', body: JSON.stringify({ currentPassword }) }))

beforeEach(async () => {
  await cleanUp()
  passwordChangeLimiter.reset(A)
  signIn(A)
})
afterAll(cleanUp)

describe('POST /api/user/delete', () => {
  it('removes every trace of the account and nothing of anyone else', async () => {
    const a = await fill(A)
    const b = await fill(B)
    const before = await leftovers(B, b)
    // Guards the fixture: a new table with a user_id must be filled above and deleted in the code.
    expect(before).toEqual(expect.arrayContaining(userTables.map((t) => t.name)))
    expect(await leftovers(A, a)).toEqual(before)
    const shared = await db.$count(s.exercises)

    expect((await remove(PASSWORD)).status).toBe(200)

    expect(await leftovers(A, a)).toEqual([])
    expect(await leftovers(B, b)).toEqual(before)
    expect(await db.$count(s.exercises)).toBe(shared - 1)
    expect(await readdir(ROOT)).toEqual([B])
  })

  it('needs a session and the right password, and keeps the data otherwise', async () => {
    const ids = await fill(A)
    const before = await leftovers(A, ids)
    expect((await remove('spatne')).status).toBe(403)
    expect((await remove('')).status).toBe(400)
    signIn(null)
    expect((await remove(PASSWORD)).status).toBe(401)
    expect(await leftovers(A, ids)).toEqual(before)
    expect(await readdir(join(ROOT, A))).toEqual(['x.jpg'])
  })

  it('refuses the owner', async () => {
    const ids = await fill(A)
    const before = await leftovers(A, ids)
    signIn(A, 'del-owner@hexis.local')
    expect((await remove(PASSWORD)).status).toBe(409)
    expect(await leftovers(A, ids)).toEqual(before)
  })

  it('stops guessing after five attempts', async () => {
    await fill(A)
    for (let i = 0; i < 5; i++) expect((await remove('spatne')).status).toBe(403)
    expect((await remove(PASSWORD)).status).toBe(429)
  })

  it('works without any photos', async () => {
    await fill(A)
    await rm(ROOT, { recursive: true })
    expect(await deleteAccount(db, A, PASSWORD)).toBe(true)
  })
})

describe('deleteUserPhotos', () => {
  it.each(['', '.', '..', 'a/b', '../x'])('refuses the id %j', async (id) => {
    await mkdir(join(ROOT, B), { recursive: true })
    await expect(deleteUserPhotos(id)).rejects.toThrow('Invalid user id')
    expect(await readdir(ROOT)).toEqual([B])
  })
})
