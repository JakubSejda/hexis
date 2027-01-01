import { db } from '@/db/client'
import { deleteAccount } from '@/lib/account-deletion'
import { isOwner, requireSessionUser } from '@/lib/auth-helpers'
import { passwordChangeLimiter, tooManyAttempts } from '@/lib/ratelimit'
import { accountDeleteSchema } from '@/lib/validators/password'

export async function POST(req: Request) {
  const user = await requireSessionUser()
  if (user instanceof Response) return user
  // Without the owner nobody could invite testers or reset their passwords.
  if (isOwner(user)) return Response.json({ error: 'owner_account' }, { status: 409 })

  const parsed = accountDeleteSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return Response.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  const userId = user.id as string
  const check = passwordChangeLimiter.check(userId)
  if (!check.allowed) return tooManyAttempts(check.retryAfterMs)

  if (!(await deleteAccount(db, userId, parsed.data.currentPassword))) {
    return Response.json({ error: 'wrong_password' }, { status: 403 })
  }
  passwordChangeLimiter.reset(userId)
  // Photos are served with a day-long cache lifetime, so the browser must forget them too.
  return Response.json({ ok: true }, { headers: { 'clear-site-data': '"cache"' } })
}
