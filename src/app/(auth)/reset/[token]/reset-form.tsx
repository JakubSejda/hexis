'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { signIn } from 'next-auth/react'
import { Button, Heading, Input } from '@/components/ui'

export function InvalidReset() {
  return (
    <>
      <Heading level={1} variant="display" className="text-3xl">
        Odkaz neplatí
      </Heading>
      <p className="text-muted mt-3 text-sm">
        Odkaz vypršel, nebo už ho někdo použil. Napiš si o&nbsp;nový tomu, kdo ti ho poslal.
      </p>
      <Button as="a" href="/login" variant="secondary" className="mt-6 w-full">
        Na přihlášení
      </Button>
    </>
  )
}

export function ResetForm({ token }: { token: string }) {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [invalid, setInvalid] = useState(false)
  const [pending, setPending] = useState(false)

  async function reset(): Promise<string | null> {
    const res = await fetch('/api/password-resets/accept', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token, password }),
    })
    if (res.ok) return ((await res.json()) as { email: string }).email
    if (res.status === 404) setInvalid(true)
    else if (res.status === 429) setError('Příliš mnoho pokusů. Zkus to za čtvrt hodiny.')
    else if (res.status === 400) setError((await res.json()).issues[0].message)
    else throw new Error()
    return null
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setPending(true)
    let email: string | null
    try {
      email = await reset()
    } catch {
      setError('Heslo se nepodařilo nastavit. Zkus to znovu.')
      return setPending(false)
    }
    if (!email) return setPending(false)
    const res = await signIn('credentials', { email, password, redirect: false }).catch(() => null)
    router.push(res && !res.error ? '/dashboard' : '/login')
    router.refresh()
  }

  if (invalid) return <InvalidReset />

  return (
    <>
      <div className="mb-6">
        <Heading level={1} variant="display" className="text-accent text-4xl">
          Nové heslo
        </Heading>
        <p className="text-muted mt-2 text-sm">Staré přestane platit na všech zařízeních.</p>
      </div>
      <form onSubmit={onSubmit} className="space-y-4">
        <Input
          id="password"
          name="password"
          label="Nové heslo"
          type="password"
          autoComplete="new-password"
          hint={'Alespoň 8 znaků, velké písmeno a\u00a0číslo'}
          required
          value={password}
          error={error ?? undefined}
          disabled={pending}
          onChange={(e) => setPassword(e.target.value)}
        />
        <Button type="submit" loading={pending} className="w-full">
          Nastavit heslo
        </Button>
      </form>
    </>
  )
}
