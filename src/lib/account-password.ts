import { and, asc, eq, gt, ne, sql } from 'drizzle-orm'
import type { DB } from '@/db/client'
import { passwordResets, users } from '@/db/schema'
import { hashLinkToken, newLinkToken } from '@/lib/link-token'
import { hashPassword, verifyPassword } from '@/lib/password'

const RESET_TTL_MS = 24 * 60 * 60_000

export type Account = { id: string; name: string | null; email: string }

const newPassword = (passwordHash: string) => ({
  passwordHash,
  sessionVersion: sql`${users.sessionVersion} + 1`,
})

/** Null when the account is gone. */
export async function fetchSessionVersion(db: DB, userId: string): Promise<number | null> {
  const [row] = await db
    .select({ version: users.sessionVersion })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1)
  return row?.version ?? null
}

/** False when the current password does not match. */
export async function changePassword(
  db: DB,
  userId: string,
  current: string,
  next: string
): Promise<boolean> {
  const [user] = await db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1)
  if (!user?.passwordHash || !(await verifyPassword(user.passwordHash, current))) return false
  const passwordHash = await hashPassword(next)
  await db.transaction(async (tx) => {
    await tx.delete(passwordResets).where(eq(passwordResets.userId, userId))
    await tx.update(users).set(newPassword(passwordHash)).where(eq(users.id, userId))
  })
  return true
}

/** Everyone the owner can make a reset link for. */
export async function listOtherAccounts(db: DB, ownerId: string): Promise<Account[]> {
  return db
    .select({ id: users.id, name: users.name, email: users.email })
    .from(users)
    .where(ne(users.id, ownerId))
    .orderBy(asc(users.createdAt), asc(users.id))
}

/** Replaces any earlier link for the account; null when the account does not exist. */
export async function createPasswordReset(
  db: DB,
  userId: string
): Promise<{ token: string; expiresAt: string } | null> {
  if ((await fetchSessionVersion(db, userId)) === null) return null
  const token = newLinkToken()
  const expiresAt = new Date(Date.now() + RESET_TTL_MS)
  await db.transaction(async (tx) => {
    await tx.delete(passwordResets).where(eq(passwordResets.userId, userId))
    await tx.insert(passwordResets).values({ tokenHash: hashLinkToken(token), userId, expiresAt })
  })
  return { token, expiresAt: expiresAt.toISOString() }
}

async function findOpenReset(db: DB, token: string) {
  const [row] = await db
    .select({ id: passwordResets.id, userId: passwordResets.userId, email: users.email })
    .from(passwordResets)
    .innerJoin(users, eq(users.id, passwordResets.userId))
    .where(
      and(
        eq(passwordResets.tokenHash, hashLinkToken(token)),
        gt(passwordResets.expiresAt, new Date())
      )
    )
    .limit(1)
  return row ?? null
}

export async function isResetOpen(db: DB, token: string): Promise<boolean> {
  return (await findOpenReset(db, token)) !== null
}

/** Returns the account's e-mail, or null when the link is no longer valid. */
export async function resetPassword(
  db: DB,
  token: string,
  password: string
): Promise<string | null> {
  const reset = await findOpenReset(db, token)
  if (!reset) return null
  const passwordHash = await hashPassword(password)
  return db.transaction(async (tx) => {
    // Deleting the row is the claim: only one request can do it.
    const [claim] = await tx.delete(passwordResets).where(eq(passwordResets.id, reset.id))
    if (claim.affectedRows !== 1) return null
    await tx.update(users).set(newPassword(passwordHash)).where(eq(users.id, reset.userId))
    return reset.email
  })
}
