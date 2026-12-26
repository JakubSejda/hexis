import type { Metadata } from 'next'
import { db } from '@/db/client'
import { isInviteOpen } from '@/lib/invites'
import { InvalidInvite, InviteForm } from './invite-form'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Hexis — pozvánka',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  return (await isInviteOpen(db, token)) ? <InviteForm token={token} /> : <InvalidInvite />
}
