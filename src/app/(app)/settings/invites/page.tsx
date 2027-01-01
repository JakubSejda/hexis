import { notFound } from 'next/navigation'
import { db } from '@/db/client'
import { requireOwner } from '@/lib/auth-helpers'
import { listOtherAccounts } from '@/lib/account-password'
import { listOpenInvites } from '@/lib/invites'
import { Container, Stack } from '@/components/ui'
import { AccountsClient } from '@/components/settings/AccountsClient'
import { InvitesClient } from '@/components/settings/InvitesClient'

export const dynamic = 'force-dynamic'

export default async function InvitesPage() {
  const owner = await requireOwner()
  if (owner instanceof Response) notFound()
  const [invites, accounts] = await Promise.all([
    listOpenInvites(db),
    listOtherAccounts(db, owner.id as string),
  ])
  return (
    <Container className="py-6">
      <Stack gap={6}>
        <InvitesClient initial={invites} />
        <AccountsClient accounts={accounts} />
      </Stack>
    </Container>
  )
}
