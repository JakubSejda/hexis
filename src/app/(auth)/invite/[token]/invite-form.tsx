'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { signIn } from 'next-auth/react'
import { Button, Heading, Input } from '@/components/ui'

type Field = 'name' | 'email' | 'password'
type Issue = { path: (string | number)[]; message: string }

/** Expired, used and unknown links look the same, so a guess learns nothing. */
export function InvalidInvite() {
  return (
    <>
      <Heading level={1} variant="display" className="text-3xl">
        Odkaz neplatí
      </Heading>
      <p className="text-muted mt-3 text-sm">
        Pozvánka vypršela, nebo už ji někdo použil. Napiš si o&nbsp;novou tomu, kdo ti ji poslal.
      </p>
      <Button as="a" href="/login" variant="secondary" className="mt-6 w-full">
        Mám účet, přihlásit
      </Button>
    </>
  )
}

export function InviteForm({ token }: { token: string }) {
  const router = useRouter()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({})
  const [failure, setFailure] = useState<string | null>(null)
  const [invalid, setInvalid] = useState(false)
  const [pending, setPending] = useState(false)

  const field = (name: Field) => ({
    id: name,
    name,
    required: true,
    value: form[name],
    error: errors[name],
    disabled: pending,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [name]: e.target.value })),
  })

  async function submit(): Promise<boolean> {
    const res = await fetch('/api/invites/accept', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token, ...form }),
    })
    if (res.ok) return true
    if (res.status === 404) setInvalid(true)
    else if (res.status === 409) setErrors({ email: 'S\u00a0tímto e-mailem účet založit nejde' })
    else if (res.status === 429) setFailure('Příliš mnoho pokusů. Zkus to za čtvrt hodiny.')
    else if (res.status === 400) {
      const { issues } = (await res.json()) as { issues: Issue[] }
      setErrors(Object.fromEntries([...issues].reverse().map((i) => [i.path[0], i.message])))
    } else throw new Error()
    return false
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErrors({})
    setFailure(null)
    setPending(true)
    try {
      if (!(await submit())) return setPending(false)
    } catch {
      setFailure('Účet se nepodařilo založit. Zkus to znovu.')
      return setPending(false)
    }
    const { email, password } = form
    const res = await signIn('credentials', { email, password, redirect: false }).catch(() => null)
    router.push(res && !res.error ? '/onboarding' : '/login')
    router.refresh()
  }

  if (invalid) return <InvalidInvite />

  return (
    <>
      <div className="mb-6">
        <Heading level={1} variant="display" className="text-accent text-4xl">
          Vítej v&nbsp;Hexisu
        </Heading>
        <p className="text-muted mt-2 text-sm">Založ si účet a&nbsp;začni na levelu 1.</p>
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <Input {...field('name')} label="Jméno" autoComplete="name" maxLength={100} />
        <Input
          {...field('email')}
          label="E-mail"
          type="email"
          autoComplete="email"
          spellCheck={false}
        />
        <Input
          {...field('password')}
          label="Heslo"
          type="password"
          autoComplete="new-password"
          hint={'Alespoň 8 znaků, velké písmeno a\u00a0číslo'}
        />

        {failure && (
          <p
            role="alert"
            className="border-danger/40 bg-danger/10 text-danger border px-3 py-2 text-sm"
          >
            {failure}
          </p>
        )}

        <Button type="submit" loading={pending} className="w-full">
          Založit účet
        </Button>
      </form>
    </>
  )
}
