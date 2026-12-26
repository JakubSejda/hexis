import { db } from '@/db/client'
import { requireOwner } from '@/lib/auth-helpers'
import { createInvite, listOpenInvites } from '@/lib/invites'
import { inviteCreateSchema } from '@/lib/validators/invites'

export async function GET() {
  const owner = await requireOwner()
  if (owner instanceof Response) return owner
  return Response.json({ invites: await listOpenInvites(db) })
}

export async function POST(req: Request) {
  const owner = await requireOwner()
  if (owner instanceof Response) return owner
  const parsed = inviteCreateSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return Response.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }
  return Response.json(await createInvite(db, owner.id as string, parsed.data.note), {
    status: 201,
    headers: { 'cache-control': 'no-store' },
  })
}
