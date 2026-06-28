import type { FormState, IncludeSection } from '../types'
import { INCLUDE_SECTIONS } from '../lib/appTypes'
import { Card, Pill } from './ui'

export function IncludeToggles({
  form,
  update,
}: {
  form: FormState
  update: <K extends keyof FormState>(key: K, value: FormState[K]) => void
}) {
  const toggle = (id: IncludeSection) => {
    const next = form.include.includes(id)
      ? form.include.filter((s) => s !== id)
      : [...form.include, id]
    update('include', next)
  }

  return (
    <Card title="Include in template" description="Only the selected sections appear in the generated prompt.">
      <div className="flex flex-wrap gap-2">
        {INCLUDE_SECTIONS.map(({ id, label }) => (
          <Pill key={id} active={form.include.includes(id)} onClick={() => toggle(id)}>
            {label}
          </Pill>
        ))}
      </div>
    </Card>
  )
}
