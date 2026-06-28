import type { CloudProvider, FormState } from '../types'
import { isStaticApp } from './generateTemplate'

export type Severity = 'error' | 'warning' | 'pass'

export interface CheckItem {
  severity: Severity
  label: string
}

export interface ValidationResult {
  items: CheckItem[]
  errors: number
  warnings: number
  passes: number
  /** True when there are no errors — safe to deploy with this template. */
  ready: boolean
}

/** Providers where a region is a meaningful, usually-required input. */
const PROVIDERS_NEEDING_REGION: CloudProvider[] = ['AWS', 'GCP', 'Azure', 'DigitalOcean']

const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/
function looksLikeIp(value: string): boolean {
  const v = value.trim()
  const m = v.match(IPV4)
  if (m) return m.slice(1).every((o) => Number(o) <= 255)
  // very loose IPv6 check
  return v.includes(':') && /^[0-9a-fA-F:]+$/.test(v)
}

/**
 * Inspect the form and return a checklist of what's correct and what needs
 * attention before copying the deployment template.
 */
export function validateTemplate(form: FormState): ValidationResult {
  const items: CheckItem[] = []
  const has = (id: FormState['include'][number]) => form.include.includes(id)
  const add = (severity: Severity, label: string) => items.push({ severity, label })

  // --- Source ---
  const hasSource = form.publicRepo.trim() || form.privateRepo.trim()
  if (!hasSource) {
    add('error', 'No source provided — add a public/private repo link or local path.')
  } else {
    add('pass', 'Source repository / path is set.')
  }
  if (form.privateRepo.trim()) {
    add('warning', 'Private repo: make sure a deploy key or access token is configured.')
  }

  // --- Project name ---
  if (!form.projectName.trim()) {
    add('warning', 'Project name is blank — the template will fall back to “my-app”.')
  } else {
    add('pass', 'Project name is set.')
  }

  // --- Region ---
  if (PROVIDERS_NEEDING_REGION.includes(form.provider) && !form.region.trim()) {
    add('warning', `Region is blank for ${form.provider}.`)
  }

  // --- Build ---
  if (has('build') && !form.buildCommand.trim() && !isStaticApp(form.appType)) {
    add('warning', 'Build step is enabled but no build command is set.')
  } else if (has('build') && form.buildCommand.trim()) {
    add('pass', 'Build command is set.')
  }

  // --- Port (server-style apps) ---
  if (!isStaticApp(form.appType) && !form.port.trim()) {
    add('warning', 'No port set for a server-style app — most platforms need one.')
  }

  // --- Environment variables ---
  if (has('env')) {
    const lines = form.envVars.split('\n').map((l) => l.trim()).filter(Boolean)
    const malformed = lines.filter((l) => !l.includes('='))
    if (lines.length === 0) {
      add('warning', 'Env var setup is on but no KEY=VALUE pairs are listed (generic note will be used).')
    } else if (malformed.length) {
      add('warning', `${malformed.length} env var line(s) aren’t in KEY=VALUE form.`)
    } else {
      add('pass', `${lines.length} environment variable(s) listed.`)
    }
  }

  // --- Static / Elastic IP ---
  if (form.staticIpMode === 'Use existing IP') {
    if (!form.existingIp.trim()) {
      add('error', '“Use existing IP” is selected but no IP address was entered.')
    } else if (!looksLikeIp(form.existingIp)) {
      add('warning', 'The existing IP doesn’t look like a valid address.')
    } else {
      add('pass', 'Existing IP address is set.')
    }
  }

  // --- Domain & SSL ---
  if (form.customDomain.trim()) {
    if (!form.networkingFeatures.includes('SSL/TLS')) {
      add('warning', 'Custom domain is set but SSL/TLS is not enabled.')
    } else {
      add('pass', 'Custom domain with SSL/TLS configured.')
    }
  }

  // --- Deploy / health coverage ---
  if (!has('deploy')) {
    add('warning', 'Deploy step is not included — the template won’t say how to ship.')
  } else {
    add('pass', 'Deploy step is included.')
  }
  if (!has('health')) {
    add('warning', 'No health check included — consider adding one to verify the deploy.')
  }

  const errors = items.filter((i) => i.severity === 'error').length
  const warnings = items.filter((i) => i.severity === 'warning').length
  const passes = items.filter((i) => i.severity === 'pass').length

  // Errors first, then warnings, then passes.
  const order: Record<Severity, number> = { error: 0, warning: 1, pass: 2 }
  items.sort((a, b) => order[a.severity] - order[b.severity])

  return { items, errors, warnings, passes, ready: errors === 0 }
}
