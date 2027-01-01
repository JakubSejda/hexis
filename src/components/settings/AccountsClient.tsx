'use client'

import { useState } from 'react'
import { Button, Card, Heading, Stack, useToast } from '@/components/ui'
import type { Account } from '@/lib/account-password'
import { ShareLinkCard } from './ShareLinkCard'

type Created = { userId: string; url: string; expiresAt: string }

export function AccountsClient({ accounts }: { accounts: Account[] }) {
  const toast = useToast()
  const [created, setCreated] = useState<Created | null>(null)
  const [pendingId, setPendingId] = useState<string | null>(null)

  async function onCreate(userId: string) {
    setPendingId(userId)
    try {
      const res = await fetch('/api/password-resets', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ userId }),
      })
      if (!res.ok) throw new Error()
      const { token, expiresAt } = (await res.json()) as { token: string; expiresAt: string }
      setCreated({ userId, url: `${window.location.origin}/reset/${token}`, expiresAt })
    } catch {
      toast.show('Odkaz se nepodařilo vytvořit', 'error')
    } finally {
      setPendingId(null)
    }
  }

  return (
    <Stack gap={3}>
      <Heading level={2}>Účty</Heading>
      {accounts.length === 0 ? (
        <p className="text-muted text-sm">Zatím tu není nikdo kromě tebe.</p>
      ) : (
        <>
          <p className="text-muted text-sm">
            Když někdo zapomene heslo, pošli mu odkaz, na kterém si nastaví nové.
          </p>
          <ul className="flex flex-col gap-3">
            {accounts.map(({ id, name, email }) => (
              <li key={id} className="flex flex-col gap-3">
                <Card padding="md" className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="font-semibold break-words">{name ?? 'Beze jména'}</div>
                    <div className="text-muted text-sm break-words">{email}</div>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="shrink-0"
                    loading={pendingId === id}
                    aria-label={`Nové heslo pro ${email}`}
                    onClick={() => onCreate(id)}
                  >
                    Nové heslo
                  </Button>
                </Card>
                <div role="status" className="empty:hidden">
                  {created?.userId === id && (
                    <ShareLinkCard
                      url={created.url}
                      label="Odkaz na nové heslo"
                      expiresAt={created.expiresAt}
                    />
                  )}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </Stack>
  )
}
