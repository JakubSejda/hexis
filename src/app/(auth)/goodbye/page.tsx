import type { Metadata } from 'next'
import { Button, Heading } from '@/components/ui'

export const metadata: Metadata = {
  title: 'Hexis — účet smazán',
  robots: { index: false, follow: false },
}

export default function GoodbyePage() {
  return (
    <>
      <Heading level={1} variant="display" className="text-3xl">
        Účet je smazaný
      </Heading>
      <p className="text-muted mt-3 text-sm">
        Tvoje data i&nbsp;fotky jsou pryč. Kdyby tě to táhlo zpátky, napiš si o&nbsp;novou pozvánku.
      </p>
      <Button as="a" href="/" variant="secondary" className="mt-6 w-full">
        Na úvodní stránku
      </Button>
    </>
  )
}
