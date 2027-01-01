import Link from 'next/link'
import { Container, Stack, Card } from '@/components/ui'
import { AccentSwitch } from '@/components/settings/AccentSwitch'
import { getSessionUser, isOwner } from '@/lib/auth-helpers'
import { Scale, Utensils, Download, KeyRound, Trash2, UserCircle2, UserPlus } from 'lucide-react'

const ITEMS = [
  {
    href: '/settings/profile',
    label: 'Profil',
    hint: 'Výška, cíl, datum startu',
    icon: UserCircle2,
  },
  {
    href: '/settings/password',
    label: 'Heslo',
    hint: 'Změna hesla k\u00a0účtu',
    icon: KeyRound,
  },
  {
    href: '/settings/plates',
    label: 'Kotouče',
    hint: 'Co máš k\u00a0dispozici pro kalkulačku',
    icon: Scale,
  },
  { href: '/settings/macros', label: 'Makra', hint: 'Co sledovat u\u00a0jídla', icon: Utensils },
  {
    href: '/settings/export',
    label: 'Export',
    hint: 'Tvoje data v\u00a0jednom ZIPu',
    icon: Download,
  },
] as const

const OWNER_ITEM = {
  href: '/settings/invites',
  label: 'Pozvánky a\u00a0účty',
  hint: 'Noví testeři a\u00a0zapomenutá hesla',
  icon: UserPlus,
}

const DELETE_ITEM = {
  href: '/settings/delete',
  label: 'Smazání účtu',
  hint: 'Včetně všech dat a\u00a0fotek',
  icon: Trash2,
}

export default async function SettingsIndexPage() {
  const user = await getSessionUser()
  const items = [...ITEMS, user && isOwner(user) ? OWNER_ITEM : DELETE_ITEM]
  return (
    <Container>
      <Stack gap={4} className="py-6">
        <Card padding="md">
          <div className="mb-3">
            <div className="font-semibold">Vzhled</div>
            <div className="text-muted text-sm">Barva tlačítek, XP a aktivní navigace</div>
          </div>
          <AccentSwitch />
        </Card>
        <Stack gap={3}>
          {items.map(({ href, label, hint, icon: Icon }) => (
            <Link key={href} href={href} className="block">
              <Card padding="md" variant="interactive">
                <div className="flex items-center gap-4">
                  <Icon className="text-accent h-6 w-6" aria-hidden />
                  <div className="flex-1">
                    <div className="font-semibold">{label}</div>
                    <div className="text-muted text-sm">{hint}</div>
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </Stack>
      </Stack>
    </Container>
  )
}
