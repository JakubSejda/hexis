import { Compass } from 'lucide-react'
import { Button, Container, EmptyState } from '@/components/ui'

export default function AppNotFound() {
  return (
    <Container className="py-6">
      <EmptyState
        icon={Compass}
        title="Tady nic není"
        description={'Stránka neexistuje, nebo k\u00a0ní nemáš přístup.'}
        action={
          <Button as="a" href="/dashboard" variant="secondary">
            Zpět na přehled
          </Button>
        }
      />
    </Container>
  )
}
