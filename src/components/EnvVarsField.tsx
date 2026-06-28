import type { FormState } from '../types'
import { Card, Field, TextArea } from './ui'

export function EnvVarsField({
  form,
  update,
}: {
  form: FormState
  update: <K extends keyof FormState>(key: K, value: FormState[K]) => void
}) {
  const count = form.envVars
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && l.includes('=')).length

  return (
    <Card title="Environment variables & extras">
      <div className="grid grid-cols-1 gap-4">
        <Field
          label="Environment variables"
          htmlFor="envVars"
          hint={count ? `${count} variable${count === 1 ? '' : 's'} detected.` : 'One KEY=VALUE per line.'}
        >
          <TextArea
            id="envVars"
            rows={5}
            value={form.envVars}
            placeholder={'DATABASE_URL=postgres://...\nNODE_ENV=production'}
            onChange={(e) => update('envVars', e.target.value)}
          />
        </Field>

        <Field label="Extra instructions" htmlFor="extraInstructions" hint="Any freeform requirements.">
          <TextArea
            id="extraInstructions"
            rows={4}
            value={form.extraInstructions}
            placeholder="e.g. run database migrations before switching traffic"
            onChange={(e) => update('extraInstructions', e.target.value)}
          />
        </Field>
      </div>
    </Card>
  )
}
