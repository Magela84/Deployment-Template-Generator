import { useEffect, useMemo, useRef, useState } from 'react'
import type { AppType, FormState } from './types'
import { APP_TYPE_DEFAULTS, APP_TYPE_LABELS } from './lib/appTypes'
import { generateTemplate } from './lib/generateTemplate'
import { generateScript, scriptFilename } from './lib/generateScript'
import { generateGuide } from './lib/generateGuide'
import { validateTemplate } from './lib/validateTemplate'
import { detectFromRepo } from './lib/detectRepo'
import type { OutputFormat } from './components/TemplateOutput'
import { AppTypeSelector } from './components/AppTypeSelector'
import { ProjectFields, type RepoStatus } from './components/ProjectFields'
import { DomainNetworkingFields } from './components/DomainNetworkingFields'
import { EnvVarsField } from './components/EnvVarsField'
import { IncludeToggles } from './components/IncludeToggles'
import { TemplateOutput } from './components/TemplateOutput'

/** Fields auto-filled from the app type / repo that must not be clobbered after manual edits. */
type AutoField = 'buildCommand' | 'outputDir' | 'port' | 'projectName' | 'appType'

/** Join labels into prose: ['name'] → "name"; ['name','type'] → "name and type"; 3+ uses Oxford comma. */
function joinList(items: string[]): string {
  if (items.length <= 1) return items.join('')
  if (items.length === 2) return `${items[0]} and ${items[1]}`
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`
}

/** Apply an app type and its smart defaults, leaving any user-edited fields untouched. */
function withAppType(prev: FormState, type: AppType, dirty: Set<AutoField>): FormState {
  const defaults = APP_TYPE_DEFAULTS[type]
  return {
    ...prev,
    appType: type,
    buildCommand: dirty.has('buildCommand') ? prev.buildCommand : defaults.build,
    outputDir: dirty.has('outputDir') ? prev.outputDir : defaults.output,
    port: dirty.has('port') ? prev.port : defaults.port,
  }
}

const initialAppType: AppType = 'react'
const d = APP_TYPE_DEFAULTS[initialAppType]

const initialForm: FormState = {
  appType: initialAppType,
  projectName: '',
  environment: 'Production',
  provider: 'AWS',
  region: '',
  publicRepo: '',
  privateRepo: '',
  buildCommand: d.build,
  outputDir: d.output,
  port: d.port,
  customDomain: '',
  subdomain: '',
  dnsProvider: 'Same as cloud',
  dnsRecordType: 'A record',
  staticIpMode: 'None/dynamic',
  existingIp: '',
  networkingFeatures: ['SSL/TLS'],
  allowedIpRanges: '',
  envVars: '',
  extraInstructions: '',
  include: ['install', 'build', 'env', 'deploy', 'health'],
}

export default function App() {
  const [form, setForm] = useState<FormState>(initialForm)
  const [repoStatus, setRepoStatus] = useState<RepoStatus>({ kind: 'idle', text: '' })
  // Tracks which auto-fillable fields the user has manually edited.
  const dirty = useRef<Set<AutoField>>(new Set())

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    if (key === 'buildCommand' || key === 'outputDir' || key === 'port' || key === 'projectName') {
      dirty.current.add(key)
    }
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const selectAppType = (type: AppType) => {
    dirty.current.add('appType') // an explicit pick wins over repo auto-detection
    setForm((prev) => withAppType(prev, type, dirty.current))
  }

  // The active repo reference — prefer the public link, fall back to the private one.
  const repoRef = form.publicRepo.trim() || form.privateRepo.trim()

  // Recognize a pasted repo link and auto-fill the rest (debounced, cancellable).
  useEffect(() => {
    if (!repoRef) {
      setRepoStatus({ kind: 'idle', text: '' })
      return
    }
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setRepoStatus({ kind: 'loading', text: 'Inspecting repo…' })
      try {
        const result = await detectFromRepo(repoRef, controller.signal)
        if (!result) {
          setRepoStatus({ kind: 'idle', text: '' })
          return
        }
        setForm((prev) => {
          let next = prev
          if (result.projectName && !dirty.current.has('projectName')) {
            next = { ...next, projectName: result.projectName }
          }
          if (result.appType && !dirty.current.has('appType')) {
            next = withAppType(next, result.appType, dirty.current)
          }
          if (result.buildCommand && !dirty.current.has('buildCommand')) {
            next = { ...next, buildCommand: result.buildCommand }
          }
          return next
        })

        if (result.note) {
          setRepoStatus({ kind: 'info', text: result.note })
          return
        }

        // Report only the fields we actually changed (skip ones you've edited).
        const applied: string[] = []
        if (result.projectName && !dirty.current.has('projectName')) applied.push('name')
        if (result.appType && !dirty.current.has('appType')) applied.push('type')
        if (result.buildCommand && !dirty.current.has('buildCommand')) applied.push('build command')

        let text: string
        if (result.appType) {
          const label = APP_TYPE_LABELS[result.appType]
          text = applied.length
            ? `Detected ${label} — auto-filled ${joinList(applied)}.`
            : `Detected ${label} — kept your existing values.`
        } else {
          text = applied.length
            ? `Auto-filled ${joinList(applied)} from the repo link.`
            : 'Recognized the repo — kept your existing values.'
        }
        setRepoStatus({ kind: 'ok', text })
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setRepoStatus({ kind: 'error', text: 'Could not inspect that repo link.' })
      }
    }, 600)

    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [repoRef])

  const [format, setFormat] = useState<OutputFormat>('prompt')

  const output = useMemo(() => {
    if (format === 'bash') return generateScript(form, 'bash')
    if (format === 'powershell') return generateScript(form, 'powershell')
    if (format === 'guide') return generateGuide(form)
    return generateTemplate(form)
  }, [form, format])

  const filename =
    format === 'bash' ? scriptFilename('bash') : format === 'powershell' ? scriptFilename('powershell') : ''

  const validation = useMemo(() => validateTemplate(form), [form])

  return (
    <div className="min-h-full bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-950/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-4 sm:px-6">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-500/20 text-brand-300">
            <RocketIcon />
          </div>
          <div>
            <h1 className="text-base font-semibold text-slate-100">Deployment Template Generator</h1>
            <p className="text-xs text-slate-400">
              Fill out the form → copy a ready-to-paste deployment prompt for any AI assistant.
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-2">
        {/* Left: form */}
        <div className="flex flex-col gap-6">
          <AppTypeSelector value={form.appType} onSelect={selectAppType} />
          <ProjectFields form={form} update={update} repoStatus={repoStatus} />
          <DomainNetworkingFields form={form} update={update} />
          <EnvVarsField form={form} update={update} />
          <IncludeToggles form={form} update={update} />
        </div>

        {/* Right: output (sticky on desktop) */}
        <div className="lg:sticky lg:top-6 lg:h-[calc(100vh-3rem)]">
          <TemplateOutput
            content={output}
            validation={validation}
            format={format}
            onFormatChange={setFormat}
            filename={filename}
          />
        </div>
      </main>

      <footer className="mx-auto max-w-7xl px-4 pb-8 pt-2 text-center text-[11px] text-slate-600 sm:px-6">
        Runs in your browser · paste a public GitHub repo and it auto-detects the stack via GitHub’s API.
      </footer>
    </div>
  )
}

function RocketIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
      <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
      <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0" />
      <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" />
    </svg>
  )
}
