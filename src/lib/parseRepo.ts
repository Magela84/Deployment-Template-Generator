export interface ParsedRepo {
  host: string // e.g. 'github.com' ('' for local paths)
  owner: string
  repo: string // repository name, without a trailing .git
  isGithub: boolean
  isLocal: boolean
  ssh: boolean
}

function stripGit(s: string): string {
  return s.replace(/\.git$/i, '')
}

/**
 * Parse a repo reference into its parts. Handles:
 *   - HTTPS URLs:  https://github.com/owner/repo(.git)(/tree/...)
 *   - bare host:   github.com/owner/repo
 *   - SSH:         git@github.com:owner/repo.git
 *   - local paths: ./app, ../app, /srv/app, ~/app, C:\code\app
 * Returns null when nothing usable can be extracted.
 */
export function parseRepoUrl(raw: string): ParsedRepo | null {
  const input = raw.trim()
  if (!input) return null

  // Local filesystem paths
  const looksLocal =
    /^\.{1,2}[\\/]/.test(input) ||
    /^[\\/]/.test(input) ||
    /^~[\\/]/.test(input) ||
    /^[a-zA-Z]:[\\/]/.test(input)
  if (looksLocal) {
    const name = input.replace(/[\\/]+$/, '').split(/[\\/]/).pop() ?? ''
    return name
      ? { host: '', owner: '', repo: stripGit(name), isGithub: false, isLocal: true, ssh: false }
      : null
  }

  // SSH form: git@github.com:owner/repo.git
  const sshMatch = input.match(/^[\w.-]+@([\w.-]+):(.+?)\/(.+?)(?:\.git)?\/?$/)
  if (sshMatch) {
    const host = sshMatch[1]
    return {
      host,
      owner: sshMatch[2],
      repo: stripGit(sshMatch[3]),
      isGithub: /(^|\.)github\.com$/i.test(host),
      isLocal: false,
      ssh: true,
    }
  }

  // URL form (with or without protocol)
  try {
    const url = new URL(input.includes('://') ? input : `https://${input}`)
    const segs = url.pathname.split('/').filter(Boolean)
    if (segs.length >= 2) {
      return {
        host: url.hostname,
        owner: segs[0],
        repo: stripGit(segs[1]),
        isGithub: /(^|\.)github\.com$/i.test(url.hostname),
        isLocal: false,
        ssh: false,
      }
    }
  } catch {
    // not a URL
  }

  return null
}
