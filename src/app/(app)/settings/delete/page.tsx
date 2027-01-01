import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { isOwner, requireSessionUser } from '@/lib/auth-helpers'
import { Container, Heading, Stack } from '@/components/ui'
import { DeleteAccountForm } from '@/components/settings/DeleteAccountForm'

export default async function DeleteAccountPage() {
  const user = await requireSessionUser()
  if (user instanceof Response) redirect('/login')
  if (isOwner(user)) notFound()
  return (
    <Container>
      <Stack gap={4} className="py-6">
        <Heading level={2}>Smazání účtu</Heading>
        <p className="text-muted text-sm">
          Smaže se celý účet: tréninky, měření, jídlo, návyky, odměny, XP i&nbsp;fotky. Vrátit to
          nejde. Ze&nbsp;záloh serveru data zmizí samy během několika týdnů.
        </p>
        <p className="text-muted text-sm">
          Chceš si něco nechat? Nejdřív si stáhni{' '}
          <Link href="/settings/export" className="text-accent underline">
            export dat
          </Link>
          . Fotky v&nbsp;něm nejsou, ty si ulož zvlášť.
        </p>
        <DeleteAccountForm email={user.email as string} />
      </Stack>
    </Container>
  )
}
