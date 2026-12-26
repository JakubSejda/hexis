'use client'

import { useState } from 'react'
import { Copy, UserPlus } from 'lucide-react'
import { Button, Card, ConfirmSheet, Heading, Input, Stack, useToast } from '@/components/ui'
import type { OpenInvite } from '@/lib/invites'

const CS_DATE = new Intl.DateTimeFormat('cs-CZ', {
  day: 'numeric',
  month: 'numeric',
  timeZone: 'Europe/Prague',
})
const until = (iso: string) => CS_DATE.format(new Date(iso))

type Created = { id: number; url: string; expiresAt: string }

export function InvitesClient({ initial }: { initial: OpenInvite[] }) {
  const toast = useToast()
  const [invites, setInvites] = useState(initial)
  const [note, setNote] = useState('')
  const [created, setCreated] = useState<Created | null>(null)
  const [creating, setCreating] = useState(false)
  const [revoking, setRevoking] = useState<OpenInvite | null>(null)
  const [pending, setPending] = useState(false)

  async function onCreate(e: React.FormEvent) {
    e.preventDefault()
    setCreating(true)
    try {
      const res = await fetch('/api/invites', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ note }),
      })
      if (!res.ok) throw new Error()
      const { invite, token } = (await res.json()) as { invite: OpenInvite; token: string }
      setInvites((list) => [invite, ...list])
      setCreated({
        id: invite.id,
        url: `${window.location.origin}/invite/${token}`,
        expiresAt: invite.expiresAt,
      })
      setNote('')
    } catch {
      toast.show('Pozvánku se nepodařilo vytvořit', 'error')
    } finally {
      setCreating(false)
    }
  }

  async function onCopy(url: string) {
    try {
      await navigator.clipboard.writeText(url)
      toast.show('Odkaz zkopírován', 'success')
    } catch {
      toast.show('Kopírování nejde, označ odkaz ručně', 'error')
    }
  }

  async function onRevoke({ id }: OpenInvite) {
    setPending(true)
    try {
      const res = await fetch(`/api/invites/${id}`, { method: 'DELETE' })
      if (!res.ok && res.status !== 404) throw new Error()
      setInvites((list) => list.filter((i) => i.id !== id))
      setCreated((c) => (c?.id === id ? null : c))
      if (res.status === 404) toast.show('Pozvánku už někdo použil', 'info')
      else toast.show('Pozvánka zneplatněna', 'success')
      setRevoking(null)
    } catch {
      toast.show('Pozvánku se nepodařilo zneplatnit', 'error')
    } finally {
      setPending(false)
    }
  }

  return (
    <Stack gap={6}>
      <Card padding="md">
        <form onSubmit={onCreate} className="flex flex-col gap-4">
          <Heading level={2}>Nová pozvánka</Heading>
          <Input
            id="note"
            label="Pro koho"
            hint={'Nepovinné. Poznámku uvidíš jen ty.'}
            maxLength={120}
            autoComplete="off"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <Button type="submit" loading={creating} iconLeft={<UserPlus size={16} aria-hidden />}>
            Vytvořit odkaz
          </Button>
        </form>
      </Card>

      <div role="status">
        {created && (
          <Card padding="md" className="flex flex-col gap-4">
            <Heading level={2}>Odkaz je hotový</Heading>
            <p className="text-muted text-sm">
              Zkopíruj ho hned, podruhé už se nezobrazí. Platí do&nbsp;{until(created.expiresAt)}{' '}
              a&nbsp;jde použít jednou.
            </p>
            <Input
              id="invite-url"
              label="Odkaz pro testera"
              readOnly
              value={created.url}
              onFocus={(e) => e.target.select()}
            />
            <Button
              variant="secondary"
              onClick={() => onCopy(created.url)}
              iconLeft={<Copy size={16} aria-hidden />}
            >
              Kopírovat odkaz
            </Button>
          </Card>
        )}
      </div>

      <Stack gap={3}>
        <Heading level={2}>Otevřené pozvánky</Heading>
        {invites.length === 0 ? (
          <p className="text-muted text-sm">Žádná pozvánka teď nečeká na použití.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {invites.map((invite) => (
              <li key={invite.id}>
                <Card padding="md" className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="font-semibold break-words">{invite.note ?? 'Bez poznámky'}</div>
                    <div className="text-muted text-sm">
                      Platí do&nbsp;{until(invite.expiresAt)}
                    </div>
                  </div>
                  <Button
                    variant="danger-outline"
                    size="sm"
                    className="shrink-0"
                    onClick={() => setRevoking(invite)}
                  >
                    Zneplatnit
                  </Button>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </Stack>

      <ConfirmSheet
        open={revoking !== null}
        onOpenChange={(open) => !open && setRevoking(null)}
        title="Zneplatnit pozvánku?"
        description="Odkaz přestane fungovat. Hotové účty zůstanou."
        confirmLabel="Zneplatnit"
        onConfirm={() => revoking && onRevoke(revoking)}
        pending={pending}
      />
    </Stack>
  )
}
