import { db } from '@/db/client'
import { requireOwner } from '@/lib/auth-helpers'
import { revokeInvite } from '@/lib/invites'

type Ctx = { params: Promise<{ id: string }> }

export async function DELETE(_req: Request, ctx: Ctx) {
  const owner = await requireOwner()
  if (owner instanceof Response) return owner
  const id = Number((await ctx.params).id)
  if (!Number.isInteger(id) || id <= 0 || !(await revokeInvite(db, id))) {
    return Response.json({ error: 'Not found' }, { status: 404 })
  }
  return new Response(null, { status: 204 })
}
