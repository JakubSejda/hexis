import { db } from '@/db/client'
import { changePassword } from '@/lib/account-password'
import { requireSessionUser } from '@/lib/auth-helpers'
import { passwordChangeLimiter, tooManyAttempts } from '@/lib/ratelimit'
import { passwordChangeSchema } from '@/lib/validators/password'

export async function PUT(req: Request) {
  const user = await requireSessionUser()
  if (user instanceof Response) return user
  const userId = user.id as string

  const parsed = passwordChangeSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return Response.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  const check = passwordChangeLimiter.check(userId)
  if (!check.allowed) return tooManyAttempts(check.retryAfterMs)

  const { currentPassword, password } = parsed.data
  if (!(await changePassword(db, userId, currentPassword, password))) {
    return Response.json({ error: 'wrong_password' }, { status: 403 })
  }
  passwordChangeLimiter.reset(userId)
  return Response.json({ ok: true })
}
