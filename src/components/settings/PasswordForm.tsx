'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { signIn } from 'next-auth/react'
import { Button, Input, useToast } from '@/components/ui'

type Field = 'currentPassword' | 'password'
type Issue = { path: (string | number)[]; message: string }

const EMPTY = { currentPassword: '', password: '' }

export function PasswordForm({ email }: { email: string }) {
  const router = useRouter()
  const toast = useToast()
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({})
  const [pending, setPending] = useState(false)

  const field = (name: Field) => ({
    id: name,
    name,
    type: 'password',
    required: true,
    value: form[name],
    error: errors[name],
    disabled: pending,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [name]: e.target.value })),
  })

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErrors({})
    setPending(true)
    try {
      const res = await fetch('/api/user/password', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(form),
      })
      if (res.status === 403) return setErrors({ currentPassword: 'Současné heslo nesouhlasí' })
      if (res.status === 429) {
        return toast.show('Příliš mnoho pokusů. Zkus to za čtvrt hodiny.', 'error')
      }
      if (res.status === 400) {
        const { issues } = (await res.json()) as { issues: Issue[] }
        return setErrors(
          Object.fromEntries([...issues].reverse().map((i) => [i.path[0], i.message]))
        )
      }
      if (!res.ok) throw new Error()

      // The change ended every session, this one included, so sign in again quietly.
      const login = await signIn('credentials', {
        email,
        password: form.password,
        redirect: false,
      }).catch(() => null)
      if (!login || login.error) return router.push('/login')
      setForm(EMPTY)
      toast.show('Heslo změněno', 'success')
    } catch {
      toast.show('Heslo se nepodařilo změnit', 'error')
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-6">
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      <Input {...field('currentPassword')} label="Současné heslo" autoComplete="current-password" />
      <Input
        {...field('password')}
        label="Nové heslo"
        autoComplete="new-password"
        hint={'Alespoň 8 znaků, velké písmeno a\u00a0číslo'}
      />
      <Button type="submit" loading={pending}>
        Změnit heslo
      </Button>
    </form>
  )
}
