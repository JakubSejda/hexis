import type { Metadata } from 'next'
import { db } from '@/db/client'
import { isResetOpen } from '@/lib/account-password'
import { InvalidReset, ResetForm } from './reset-form'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Hexis — nové heslo',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

export default async function ResetPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  return (await isResetOpen(db, token)) ? <ResetForm token={token} /> : <InvalidReset />
}
