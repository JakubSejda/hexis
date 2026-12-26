import { db } from '@/db/client'
import { acceptInvite, isInviteOpen } from '@/lib/invites'
import { clientIp, inviteAcceptLimiter } from '@/lib/ratelimit'
import { inviteAccountSchema } from '@/lib/validators/invites'

const invalidInvite = () => Response.json({ error: 'invalid_invite' }, { status: 404 })

/** Public: the token is the only credential. */
export async function POST(req: Request) {
  const check = inviteAcceptLimiter.check(clientIp(req.headers))
  if (!check.allowed) {
    return Response.json(
      { error: 'Too many attempts' },
      { status: 429, headers: { 'retry-after': String(Math.ceil(check.retryAfterMs / 1000)) } }
    )
  }

  const body = (await req.json().catch(() => null)) as { token?: unknown } | null
  const token = body?.token
  if (typeof token !== 'string' || !(await isInviteOpen(db, token))) return invalidInvite()

  const parsed = inviteAccountSchema.safeParse(body)
  if (!parsed.success) {
    return Response.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  const result = await acceptInvite(db, token, parsed.data)
  if (result === 'invalid') return invalidInvite()
  if (result === 'email_taken') return Response.json({ error: 'email_taken' }, { status: 409 })
  return Response.json({ ok: true }, { status: 201 })
}
