'use client'
import { useState } from 'react'
import { Button, Card, Heading, NumberInput, useToast } from '@/components/ui'

type Plate = { weightKg: number; pairs: number }

export function PlateInventoryForm({ initial }: { initial: { barKg: number; plates: Plate[] } }) {
  const [barKg, setBarKg] = useState<number | null>(initial.barKg)
  const [plates, setPlates] = useState<Plate[]>(initial.plates)
  const toast = useToast()

  const save = async () => {
    const res = await fetch('/api/plates', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ barKg, plates }),
    })
    if (!res.ok) toast.show('Uložení selhalo', 'error')
    else toast.show('Inventář uložen', 'success')
  }

  const updatePlate = (idx: number, patch: Partial<Plate>) => {
    setPlates((p) => p.map((x, i) => (i === idx ? { ...x, ...patch } : x)))
  }

  return (
    <div className="flex flex-col gap-4">
      <Heading level={2}>Inventář kotoučů</Heading>
      <NumberInput
        label="Osa"
        value={barKg}
        onChange={setBarKg}
        step={2.5}
        min={5}
        max={50}
        suffix="kg"
      />
      <div className="flex flex-col gap-2">
        <p className="text-muted text-xs">Kotouče (v&nbsp;párech)</p>
        {plates.map((p, i) => (
          <Card key={i} padding="sm" className="flex flex-wrap items-center justify-between gap-2">
            <NumberInput
              value={p.weightKg}
              onChange={(v) => updatePlate(i, { weightKg: v ?? 0 })}
              step={0.25}
              suffix="kg"
            />
            <Button
              variant="ghost"
              size="sm"
              className="text-danger"
              onClick={() => setPlates((prev) => prev.filter((_, j) => j !== i))}
              aria-label={`Smazat kotouč ${p.weightKg} kg`}
            >
              Smazat
            </Button>
            <NumberInput
              value={p.pairs}
              onChange={(v) => updatePlate(i, { pairs: v ?? 0 })}
              step={1}
              suffix="párů"
            />
          </Card>
        ))}
        <Button
          variant="ghost"
          size="sm"
          className="text-system self-start"
          onClick={() => setPlates((prev) => [...prev, { weightKg: 10, pairs: 1 }])}
        >
          + Přidat kotouč
        </Button>
      </div>
      <Button variant="success" size="lg" onClick={save}>
        Uložit
      </Button>
    </div>
  )
}
