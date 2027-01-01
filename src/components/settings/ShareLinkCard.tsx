'use client'

import { Copy } from 'lucide-react'
import { Button, Card, Heading, Input, useToast } from '@/components/ui'

const CS_DATE = new Intl.DateTimeFormat('cs-CZ', {
  day: 'numeric',
  month: 'numeric',
  timeZone: 'Europe/Prague',
})
export const until = (iso: string) => CS_DATE.format(new Date(iso))

/** A single-use link that the server can never show again. */
export function ShareLinkCard({
  url,
  label,
  expiresAt,
}: {
  url: string
  label: string
  expiresAt: string
}) {
  const toast = useToast()

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(url)
      toast.show('Odkaz zkopírován', 'success')
    } catch {
      toast.show('Kopírování nejde, označ odkaz ručně', 'error')
    }
  }

  return (
    <Card padding="md" className="flex flex-col gap-4">
      <Heading level={2}>Odkaz je hotový</Heading>
      <p className="text-muted text-sm">
        Zkopíruj ho hned, podruhé už se nezobrazí. Platí do&nbsp;{until(expiresAt)} a&nbsp;jde
        použít jednou.
      </p>
      <Input label={label} readOnly value={url} onFocus={(e) => e.target.select()} />
      <Button variant="secondary" onClick={onCopy} iconLeft={<Copy size={16} aria-hidden />}>
        Kopírovat odkaz
      </Button>
    </Card>
  )
}
