import { db } from '@/db/client'
import { isResetOpen, resetPassword } from '@/lib/account-password'
import { clientIp, passwordResetLimiter, tooManyAttempts } from '@/lib/ratelimit'
import { passwordResetSchema } from '@/lib/validators/password'

const invalidLink = () => Response.json({ error: 'invalid_link' }, { status: 404 })

/** Public: the token is the only credential. */
export async function POST(req: Request) {
  const check = passwordResetLimiter.check(clientIp(req.headers))
  if (!check.allowed) return tooManyAttempts(check.retryAfterMs)

  const body = (await req.json().catch(() => null)) as { token?: unknown } | null
  const token = body?.token
  if (typeof token !== 'string' || !(await isResetOpen(db, token))) return invalidLink()

  const parsed = passwordResetSchema.safeParse(body)
  if (!parsed.success) {
    return Response.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  const email = await resetPassword(db, token, parsed.data.password)
  return email ? Response.json({ email }) : invalidLink()
}
