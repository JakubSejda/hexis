'use client'

import { useState } from 'react'
import { signOut } from 'next-auth/react'
import { Button, ConfirmSheet, Input, useToast } from '@/components/ui'

/** The service worker keeps API answers and photos; the precached app shell holds nothing personal. */
async function clearDevice() {
  localStorage.clear()
  if (!('caches' in window)) return
  const names = await caches.keys()
  await Promise.all(names.filter((n) => !n.includes('precache')).map((n) => caches.delete(n)))
}

export function DeleteAccountForm({ email }: { email: string }) {
  const toast = useToast()
  const [currentPassword, setCurrentPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [pending, setPending] = useState(false)

  async function onConfirm() {
    setPending(true)
    let status: number
    try {
      const res = await fetch('/api/user/delete', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ currentPassword }),
      })
      status = res.status
    } catch {
      status = 0
    }
    if (status === 200) {
      await clearDevice().catch(() => {})
      await signOut({ redirect: false }).catch(() => {})
      window.location.replace('/goodbye')
      return
    }
    setPending(false)
    setConfirming(false)
    if (status === 403) setError('Heslo nesouhlasí')
    else if (status === 429) toast.show('Příliš mnoho pokusů. Zkus to za čtvrt hodiny.', 'error')
    else toast.show('Účet se nepodařilo smazat', 'error')
  }

  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          setError(null)
          setConfirming(true)
        }}
        className="flex flex-col gap-6"
      >
        <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
        <Input
          id="currentPassword"
          name="currentPassword"
          type="password"
          label="Heslo"
          autoComplete="current-password"
          required
          maxLength={200}
          value={currentPassword}
          error={error ?? undefined}
          onChange={(e) => setCurrentPassword(e.target.value)}
        />
        <Button type="submit" variant="danger">
          Smazat účet
        </Button>
      </form>
      <ConfirmSheet
        open={confirming}
        onOpenChange={setConfirming}
        title="Opravdu smazat účet?"
        description={`Účet ${email} a\u00a0všechna jeho data zmizí natrvalo.`}
        confirmLabel="Smazat natrvalo"
        onConfirm={onConfirm}
        pending={pending}
      />
    </>
  )
}
