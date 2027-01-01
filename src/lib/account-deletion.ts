import { eq, inArray } from 'drizzle-orm'
import type { DB } from '@/db/client'
import {
  accounts,
  bodyPhotos,
  exerciseMuscleGroups,
  exercises,
  habitCompletions,
  habits,
  invites,
  measurements,
  nutritionDays,
  passwordResets,
  planExercises,
  plans,
  plateInventories,
  rewardRedemptions,
  rewards,
  sessionSets,
  sessions,
  users,
  xpEvents,
} from '@/db/schema'
import { verifyPassword } from '@/lib/password'
import { deleteUserPhotos } from '@/lib/photo-storage'

const OWNED = [
  accounts,
  bodyPhotos,
  exercises,
  habitCompletions,
  habits,
  measurements,
  nutritionDays,
  passwordResets,
  plans,
  plateInventories,
  rewardRedemptions,
  rewards,
  sessions,
  xpEvents,
]

/** Irreversible. False when the password does not match. */
export async function deleteAccount(db: DB, userId: string, password: string): Promise<boolean> {
  const [user] = await db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1)
  if (!user?.passwordHash || !(await verifyPassword(user.passwordHash, password))) return false

  // Files first: a failure here leaves the account in place to try again, not orphaned photos.
  await deleteUserPhotos(userId)
  await db.transaction(async (tx) => {
    const ownSessions = tx
      .select({ id: sessions.id })
      .from(sessions)
      .where(eq(sessions.userId, userId))
    const ownPlans = tx.select({ id: plans.id }).from(plans).where(eq(plans.userId, userId))
    const ownExercises = tx
      .select({ id: exercises.id })
      .from(exercises)
      .where(eq(exercises.userId, userId))
    await tx.delete(sessionSets).where(inArray(sessionSets.sessionId, ownSessions))
    await tx.delete(planExercises).where(inArray(planExercises.planId, ownPlans))
    await tx
      .delete(exerciseMuscleGroups)
      .where(inArray(exerciseMuscleGroups.exerciseId, ownExercises))
    for (const table of OWNED) await tx.delete(table).where(eq(table.userId, userId))
    // The invite's note usually carries the person's name.
    await tx.delete(invites).where(eq(invites.usedBy, userId))
    await tx.delete(users).where(eq(users.id, userId))
  })
  return true
}
