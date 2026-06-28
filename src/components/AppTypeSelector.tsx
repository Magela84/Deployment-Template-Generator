import type { AppType } from '../types'
import { APP_TYPE_LABELS, APP_TYPE_ORDER } from '../lib/appTypes'
import { Card, Pill } from './ui'

export function AppTypeSelector({
  value,
  onSelect,
}: {
  value: AppType
  onSelect: (type: AppType) => void
}) {
  return (
    <Card title="App type" description="Pick a type to auto-fill build, output, and port defaults.">
      <div className="flex flex-wrap gap-2">
        {APP_TYPE_ORDER.map((type) => (
          <Pill key={type} active={value === type} onClick={() => onSelect(type)}>
            {APP_TYPE_LABELS[type]}
          </Pill>
        ))}
      </div>
    </Card>
  )
}
