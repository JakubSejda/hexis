import { z } from 'zod'
import { db } from '@/db/client'
import { createPasswordReset } from '@/lib/account-password'
import { requireOwner } from '@/lib/auth-helpers'

const bodySchema = z.object({ userId: z.string().min(1).max(26) })

export async function POST(req: Request) {
  const owner = await requireOwner()
  if (owner instanceof Response) return owner
  const parsed = bodySchema.safeParse(await req.json().catch(() => null))
  const reset = parsed.success && (await createPasswordReset(db, parsed.data.userId))
  if (!reset) return Response.json({ error: 'Not found' }, { status: 404 })
  return Response.json(reset, { status: 201, headers: { 'cache-control': 'no-store' } })
}
