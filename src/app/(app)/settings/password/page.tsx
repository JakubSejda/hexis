import { redirect } from 'next/navigation'
import { requireSessionUser } from '@/lib/auth-helpers'
import { Container, Heading, Stack } from '@/components/ui'
import { PasswordForm } from '@/components/settings/PasswordForm'

export default async function PasswordPage() {
  const user = await requireSessionUser()
  if (user instanceof Response) redirect('/login')
  return (
    <Container>
      <Stack gap={4} className="py-6">
        <Heading level={2}>Změna hesla</Heading>
        <p className="text-muted text-sm">
          Na&nbsp;ostatních zařízeních tě změna odhlásí, tady zůstaneš.
        </p>
        <PasswordForm email={user.email as string} />
      </Stack>
    </Container>
  )
}
