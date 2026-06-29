import type { AppType } from '../types'
import { parseRepoUrl, type ParsedRepo } from './parseRepo'

export interface RepoDetection {
  /** Suggested project name (repo slug). */
  projectName?: string
  /** Detected app type, when we could read the repo. */
  appType?: AppType
  /** Build command read from package.json scripts, when present. */
  buildCommand?: string
  /** How the result was obtained. */
  source: 'github-api' | 'url'
  /** Human-readable note for the UI (errors, fallbacks). */
  note?: string
}

/** Decode GitHub's base64 file contents as UTF-8. */
function decodeBase64(b64: string): string {
  const bin = atob(b64.replace(/\s/g, ''))
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
  return new TextDecoder('utf-8').decode(bytes)
}

async function ghContents(
  p: ParsedRepo,
  path: string,
  signal?: AbortSignal,
): Promise<unknown> {
  const res = await fetch(
    `https://api.github.com/repos/${p.owner}/${p.repo}/contents/${path}`,
    { headers: { Accept: 'application/vnd.github+json' }, signal },
  )
  if (!res.ok) throw new Error(`GitHub responded ${res.status}`)
  return res.json()
}

interface PackageJson {
  name?: string
  scripts?: Record<string, string>
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
}

// Frontend frameworks must appear as *runtime* dependencies to count as a
// frontend app. Build tools (vite, webpack) and test-only deps live in
// devDependencies and must NOT force a "React" classification — otherwise a
// plain TypeScript project that merely uses vite for tooling looks like React.
const FRONTEND_FRAMEWORKS = [
  'react',
  'react-dom',
  'next',
  'gatsby',
  'vue',
  '@angular/core',
  'svelte',
  '@sveltejs/kit',
  'solid-js',
  'preact',
]
const BACKEND_FRAMEWORKS = [
  'express',
  'koa',
  'fastify',
  '@nestjs/core',
  'hapi',
  '@hapi/hapi',
  'restify',
  'hono',
]

function fromPackageJson(json: PackageJson): Partial<RepoDetection> {
  const runtime = json.dependencies ?? {}
  const all = { ...runtime, ...(json.devDependencies ?? {}) }
  const inRuntime = (k: string) => Object.prototype.hasOwnProperty.call(runtime, k)
  const inAny = (k: string) => Object.prototype.hasOwnProperty.call(all, k)

  // A frontend app ships its framework as a runtime dependency.
  const isFrontend = FRONTEND_FRAMEWORKS.some(inRuntime)
  const isBackend = BACKEND_FRAMEWORKS.some(inAny)
  const isTs = inAny('typescript')

  let appType: AppType
  if (isFrontend && !isBackend) {
    appType = 'react'
  } else if (isBackend) {
    appType = isTs ? 'typescript' : 'node'
  } else {
    // No clear framework — fall back to language: TypeScript or Node.
    appType = isTs ? 'typescript' : 'node'
  }

  const buildCommand = json.scripts?.build ? 'npm run build' : undefined
  return { appType, buildCommand }
}

async function inspectGithub(
  p: ParsedRepo,
  signal?: AbortSignal,
): Promise<Partial<RepoDetection>> {
  const root = (await ghContents(p, '', signal)) as Array<{ name: string }>
  const names = new Set(root.map((f) => f.name.toLowerCase()))

  if (names.has('package.json')) {
    try {
      const file = (await ghContents(p, 'package.json', signal)) as { content?: string }
      if (file.content) {
        return fromPackageJson(JSON.parse(decodeBase64(file.content)) as PackageJson)
      }
    } catch {
      // fall back to a generic Node guess below
    }
    return { appType: 'node' }
  }
  if (
    names.has('requirements.txt') ||
    names.has('pyproject.toml') ||
    names.has('pipfile') ||
    names.has('setup.py')
  ) {
    return { appType: 'python' }
  }
  if (names.has('dockerfile')) return { appType: 'docker' }
  if (names.has('index.html')) return { appType: 'static' }
  return {}
}

/**
 * Inspect a pasted repo reference. Always returns the parsed project name; for
 * public GitHub repos it additionally detects the app type and build command.
 */
export async function detectFromRepo(
  raw: string,
  signal?: AbortSignal,
): Promise<RepoDetection | null> {
  const parsed = parseRepoUrl(raw)
  if (!parsed) return null

  const base: RepoDetection = {
    projectName: parsed.repo || undefined,
    source: 'url',
  }

  if (!parsed.isGithub || !parsed.owner || !parsed.repo) return base

  try {
    const detail = await inspectGithub(parsed, signal)
    return { ...base, ...detail, source: 'github-api' }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err
    return {
      ...base,
      note: 'Could not read the GitHub repo (it may be private or the API rate limit was hit). Filled the project name from the link.',
    }
  }
}
