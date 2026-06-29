import type { CloudProvider, Environment, FormState } from '../types'
import {
  BUILD_COMMAND_SUGGESTIONS,
  CLOUD_PROVIDERS,
  ENVIRONMENTS,
  PORT_SUGGESTIONS,
  REGIONS_BY_PROVIDER,
} from '../lib/appTypes'
import { Card, Combo, Field, Select, TextInput } from './ui'

export interface RepoStatus {
  kind: 'idle' | 'loading' | 'ok' | 'info' | 'error'
  text: string
}

export function ProjectFields({
  form,
  update,
  repoStatus,
}: {
  form: FormState
  update: <K extends keyof FormState>(key: K, value: FormState[K]) => void
  repoStatus: RepoStatus
}) {
  return (
    <Card title="Project details">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Project name" htmlFor="projectName">
          <TextInput
            id="projectName"
            value={form.projectName}
            placeholder="my-awesome-app"
            onChange={(e) => update('projectName', e.target.value)}
          />
        </Field>

        <Field label="Environment" htmlFor="environment">
          <Select
            id="environment"
            value={form.environment}
            onChange={(e) => update('environment', e.target.value as Environment)}
          >
            {ENVIRONMENTS.map((env) => (
              <option key={env} value={env}>
                {env}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Cloud provider" htmlFor="provider">
          <Select
            id="provider"
            value={form.provider}
            onChange={(e) => update('provider', e.target.value as CloudProvider)}
          >
            {CLOUD_PROVIDERS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Region" htmlFor="region" hint={`${form.provider} regions — pick one or type your own.`}>
          <Combo
            id="region"
            options={REGIONS_BY_PROVIDER[form.provider]}
            value={form.region}
            placeholder={REGIONS_BY_PROVIDER[form.provider][0]}
            onChange={(e) => update('region', e.target.value)}
          />
        </Field>

        <Field label="Public repo link" htmlFor="publicRepo" hint="Clone-able without credentials.">
          <TextInput
            id="publicRepo"
            value={form.publicRepo}
            placeholder="https://github.com/org/app or ./local-path"
            onChange={(e) => update('publicRepo', e.target.value)}
          />
        </Field>

        <Field label="Private repo link" htmlFor="privateRepo" hint="Requires a deploy key or access token.">
          <TextInput
            id="privateRepo"
            value={form.privateRepo}
            placeholder="git@github.com:org/private-app.git"
            onChange={(e) => update('privateRepo', e.target.value)}
          />
        </Field>

        {repoStatus.kind !== 'idle' && (
          <div className="sm:col-span-2" role="status" aria-live="polite">
            <RepoStatusLine status={repoStatus} />
          </div>
        )}

        <Field label="Build command" htmlFor="buildCommand" hint="Auto-filled from app type — pick or type to override.">
          <Combo
            id="buildCommand"
            options={BUILD_COMMAND_SUGGESTIONS}
            value={form.buildCommand}
            placeholder="npm run build"
            onChange={(e) => update('buildCommand', e.target.value)}
          />
        </Field>

        <Field label="Output / dist folder" htmlFor="outputDir">
          <TextInput
            id="outputDir"
            value={form.outputDir}
            placeholder="dist"
            onChange={(e) => update('outputDir', e.target.value)}
          />
        </Field>

        <Field label="Port" htmlFor="port" hint="Pick a common port or type your own.">
          <Combo
            id="port"
            options={PORT_SUGGESTIONS}
            value={form.port}
            placeholder="3000"
            inputMode="numeric"
            onChange={(e) => update('port', e.target.value)}
          />
        </Field>
      </div>
    </Card>
  )
}

function RepoStatusLine({ status }: { status: RepoStatus }) {
  const color =
    status.kind === 'ok'
      ? 'text-emerald-400'
      : status.kind === 'error'
        ? 'text-rose-400'
        : status.kind === 'info'
          ? 'text-amber-400'
          : 'text-slate-400'

  return (
    <div className={`flex items-center gap-2 text-xs ${color}`}>
      {status.kind === 'loading' && (
        <svg className="h-3.5 w-3.5 animate-spin" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 0 1 8-8V0C5.4 0 0 5.4 0 12h4z" />
        </svg>
      )}
      <span>{status.text}</span>
    </div>
  )
}
