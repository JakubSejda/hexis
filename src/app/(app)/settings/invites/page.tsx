import { notFound } from 'next/navigation'
import { db } from '@/db/client'
import { requireOwner } from '@/lib/auth-helpers'
import { listOpenInvites } from '@/lib/invites'
import { Container } from '@/components/ui'
import { InvitesClient } from '@/components/settings/InvitesClient'

export const dynamic = 'force-dynamic'

export default async function InvitesPage() {
  const owner = await requireOwner()
  if (owner instanceof Response) notFound()
  return (
    <Container className="py-6">
      <InvitesClient initial={await listOpenInvites(db)} />
    </Container>
  )
}
