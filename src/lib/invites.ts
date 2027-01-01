import { and, desc, eq, gt, isNull } from 'drizzle-orm'
import type { DB } from '@/db/client'
import { invites, users } from '@/db/schema'
import { seedPlans } from '@/db/seed/plans'
import { seedPlateInventory } from '@/db/seed/plate-inventory'
import { hashLinkToken, newLinkToken } from '@/lib/link-token'
import { hashPassword } from '@/lib/password'
import { newUlid } from '@/lib/ulid'
import type { InviteAccount } from '@/lib/validators/invites'

const INVITE_TTL_MS = 7 * 24 * 60 * 60_000

export type OpenInvite = { id: number; note: string | null; expiresAt: string }

const isOpen = () => and(isNull(invites.usedAt), gt(invites.expiresAt, new Date()))

/** The only moment the token exists in plain text; it cannot be recovered later. */
export async function createInvite(
  db: DB,
  ownerId: string,
  note: string | null
): Promise<{ invite: OpenInvite; token: string }> {
  const token = newLinkToken()
  const expiresAt = new Date(Date.now() + INVITE_TTL_MS)
  const [res] = await db
    .insert(invites)
    .values({ tokenHash: hashLinkToken(token), note, createdBy: ownerId, expiresAt })
  return { invite: { id: res.insertId, note, expiresAt: expiresAt.toISOString() }, token }
}

export async function listOpenInvites(db: DB): Promise<OpenInvite[]> {
  const rows = await db
    .select({ id: invites.id, note: invites.note, expiresAt: invites.expiresAt })
    .from(invites)
    .where(isOpen())
    .orderBy(desc(invites.id))
  return rows.map((r) => ({ ...r, expiresAt: r.expiresAt.toISOString() }))
}

/** Deletes an unused invite; false when it does not exist or was already used. */
export async function revokeInvite(db: DB, id: number): Promise<boolean> {
  const [res] = await db.delete(invites).where(and(eq(invites.id, id), isNull(invites.usedAt)))
  return res.affectedRows === 1
}

export async function isInviteOpen(db: DB, token: string): Promise<boolean> {
  const [row] = await db
    .select({ id: invites.id })
    .from(invites)
    .where(and(eq(invites.tokenHash, hashLinkToken(token)), isOpen()))
    .limit(1)
  return Boolean(row)
}

function isDuplicateEntry(err: unknown): boolean {
  const cause = err instanceof Error ? (err.cause ?? err) : err
  return (cause as { code?: string } | null)?.code === 'ER_DUP_ENTRY'
}

/** Claims the invite and creates the account in one transaction, so a failure leaves the invite usable. */
export async function acceptInvite(
  db: DB,
  token: string,
  account: InviteAccount
): Promise<'created' | 'invalid' | 'email_taken'> {
  if (!(await isInviteOpen(db, token))) return 'invalid'
  const id = newUlid()
  const passwordHash = await hashPassword(account.password)
  try {
    return await db.transaction(async (tx) => {
      const [claim] = await tx
        .update(invites)
        .set({ usedAt: new Date(), usedBy: id })
        .where(and(eq(invites.tokenHash, hashLinkToken(token)), isOpen()))
      if (claim.affectedRows !== 1) return 'invalid'
      await tx
        .insert(users)
        .values({ id, email: account.email, passwordHash, name: account.name, level: 1 })
      await seedPlans(tx, id)
      await seedPlateInventory(tx, id)
      return 'created'
    })
  } catch (err) {
    if (isDuplicateEntry(err)) return 'email_taken'
    throw err
  }
}
