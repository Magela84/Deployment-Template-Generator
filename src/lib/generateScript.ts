import type { CloudProvider, FormState } from '../types'
import { isStaticApp } from './generateTemplate'

export type ScriptShell = 'bash' | 'powershell'

export function scriptFilename(shell: ScriptShell): string {
  return shell === 'bash' ? 'deploy.sh' : 'deploy.ps1'
}

function comment(text: string): string {
  return `# ${text}`
}

/**
 * Quote a user-supplied value so spaces / parentheses / other shell metacharacters
 * can't break the command. Single quotes are literal in both bash and PowerShell.
 */
function quote(value: string, isBash: boolean): string {
  if (isBash) {
    // Close-quote, escaped literal quote, reopen: 'it'\''s'
    return `'${value.replace(/'/g, `'\\''`)}'`
  }
  // PowerShell escapes an embedded single quote by doubling it.
  return `'${value.replace(/'/g, "''")}'`
}

/** The CLI a provider's deploy needs, with install + login hints. Null = none (uses npx). */
function cliRequirement(
  provider: CloudProvider,
): { cmd: string; install: string; login: string } | null {
  switch (provider) {
    case 'AWS':
      return { cmd: 'aws', install: 'https://aws.amazon.com/cli/ (winget install Amazon.AWSCLI)', login: 'aws configure' }
    case 'GCP':
      return { cmd: 'gcloud', install: 'https://cloud.google.com/sdk/docs/install', login: 'gcloud auth login' }
    case 'Azure':
      return { cmd: 'az', install: 'winget install Microsoft.AzureCLI (https://aka.ms/installazurecliwindows)', login: 'az login' }
    case 'Fly.io':
      return { cmd: 'fly', install: 'https://fly.io/docs/flyctl/install/', login: 'fly auth login' }
    case 'Railway':
      return { cmd: 'railway', install: 'npm i -g @railway/cli', login: 'railway login' }
    case 'DigitalOcean':
      return { cmd: 'doctl', install: 'https://docs.digitalocean.com/reference/doctl/how-to/install/', login: 'doctl auth init' }
    case 'Vercel':
      return null // run via `npx vercel`, no separate install needed
  }
}

/** A guard that fails early with a clear message if the required CLI is missing. */
function cliGuard(cmd: string, install: string, isBash: boolean): string {
  return isBash
    ? `command -v ${cmd} >/dev/null 2>&1 || { echo "Error: '${cmd}' is not installed. Install it: ${install}"; exit 1; }`
    : `if (-not (Get-Command ${cmd} -ErrorAction SilentlyContinue)) { Write-Error "'${cmd}' is not installed. Install it: ${install}"; exit 1 }`
}

/** Full HTTP target for a health check, derived from domain or local port. */
function healthUrl(form: FormState): string {
  if (form.customDomain.trim()) {
    const fqdn = form.subdomain.trim()
      ? `${form.subdomain.trim()}.${form.customDomain.trim()}`
      : form.customDomain.trim()
    return `https://${fqdn}/`
  }
  const port = form.port.trim()
  if (isStaticApp(form.appType)) return port ? `http://localhost:${port}/` : 'http://localhost/'
  return port ? `http://localhost:${port}/health` : 'http://localhost:8080/health'
}

/** Provider-specific deploy commands. Real CLI invocations are identical across
 *  shells; placeholders that need account values are emitted as comments. */
function deployCommands(form: FormState, isBash: boolean): string[] {
  const q = (v: string) => quote(v, isBash)
  const out = form.outputDir.trim() || (isStaticApp(form.appType) ? 'dist' : '.')
  const name = form.projectName.trim() || 'my-app'
  const region = form.region.trim() || '<REGION>'
  const port = form.port.trim() || '8080'
  const lines: string[] = []

  // Fail early with a friendly message if the provider's CLI isn't installed.
  const req = cliRequirement(form.provider)
  if (req) {
    lines.push(comment(`Needs the '${req.cmd}' CLI — install: ${req.install}; sign in first: ${req.login}`))
    lines.push(cliGuard(req.cmd, req.install, isBash))
  }

  switch (form.provider) {
    case 'Vercel':
      lines.push('npx vercel --prod')
      break
    case 'Fly.io':
      lines.push(comment('Ensure fly.toml exists (run `fly launch` once), then:'))
      lines.push('fly deploy')
      break
    case 'Railway':
      lines.push('railway up')
      break
    case 'AWS':
      if (isStaticApp(form.appType)) {
        lines.push(comment('Sync the build to S3 (replace the bucket name):'))
        lines.push(`aws s3 sync ${q(out)} ${q(`s3://${name}-bucket`)} --delete`)
        lines.push(comment('Invalidate the CloudFront cache (replace the distribution id):'))
        lines.push('aws cloudfront create-invalidation --distribution-id <DIST_ID> --paths "/*"')
      } else if (form.appType === 'docker') {
        lines.push(`docker build -t ${q(name)} .`)
        lines.push(comment('Push to ECR and update the ECS service (replace placeholders):'))
        lines.push('# aws ecr get-login-password | docker login --username AWS --password-stdin <ECR_URL>')
        lines.push(`# docker tag ${name} <ECR_URL>/${name}:latest && docker push <ECR_URL>/${name}:latest`)
        lines.push('# aws ecs update-service --cluster <CLUSTER> --service <SERVICE> --force-new-deployment')
      } else {
        lines.push(comment('Deploy to ECS / Elastic Beanstalk / Lambda — needs account setup.'))
        lines.push('# eb deploy   # (if using Elastic Beanstalk)')
      }
      break
    case 'GCP':
      if (isStaticApp(form.appType)) {
        lines.push(comment('Sync the build to a Cloud Storage bucket (replace the name):'))
        lines.push(`gsutil -m rsync -r ${q(out)} ${q(`gs://${name}-bucket`)}`)
      } else {
        lines.push(
          `gcloud run deploy ${q(name)} --source . --region ${q(region)} --port ${port} --allow-unauthenticated`,
        )
      }
      break
    case 'Azure':
      if (isStaticApp(form.appType)) {
        lines.push(`az staticwebapp create --name ${q(name)} --source . --location ${q(region)}`)
      } else {
        lines.push(`az webapp up --name ${q(name)} --location ${q(region)}`)
      }
      break
    case 'DigitalOcean':
      lines.push(comment('Deploy via App Platform spec, or run the image on a Droplet:'))
      lines.push('doctl apps create --spec .do/app.yaml')
      break
  }

  // Docker apps not on a managed platform: offer a local container run.
  if (form.appType === 'docker' && !['Vercel', 'Fly.io', 'Railway', 'AWS'].includes(form.provider)) {
    lines.push(comment('Or run the container directly:'))
    lines.push(`docker build -t ${q(name)} .`)
    lines.push(`docker run -d -p ${port}:${port} ${q(name)}`)
  }

  if (form.customDomain.trim()) {
    const fqdn = form.subdomain.trim()
      ? `${form.subdomain.trim()}.${form.customDomain.trim()}`
      : form.customDomain.trim()
    lines.push(comment(`Point DNS for ${fqdn} at the deployment and provision a TLS certificate.`))
  }

  return lines
}

/**
 * Build a runnable deployment script for the chosen shell. Scriptable steps
 * (clone, install, build, env, deploy, health) are real commands; steps that
 * can't be safely scripted are emitted as comments.
 */
export function generateScript(form: FormState, shell: ScriptShell): string {
  const isBash = shell === 'bash'
  const has = (id: FormState['include'][number]) => form.include.includes(id)
  const name = form.projectName.trim() || 'my-app'
  const repo = form.publicRepo.trim() || form.privateRepo.trim()
  const lines: string[] = []

  // Header
  if (isBash) lines.push('#!/usr/bin/env bash')
  lines.push(comment(`Deployment script for ${name} (${form.environment} · ${form.provider})`))
  lines.push(comment('Generated by Deployment Template Generator.'))
  lines.push(comment(''))
  lines.push(comment('HOW TO RUN — save this to a file and run the file.'))
  lines.push(comment('Do NOT paste the whole script into the terminal line-by-line: while a'))
  lines.push(comment('long step runs, its output can collide with the pasted lines and break.'))
  if (isBash) {
    lines.push(comment(`  1) Save as ${scriptFilename('bash')}`))
    lines.push(comment(`  2) If copied on Windows, fix line endings:  sed -i 's/\\r$//' ${scriptFilename('bash')}`))
    lines.push(comment(`  3) Run it:  bash ${scriptFilename('bash')}`))
  } else {
    lines.push(comment(`  1) Save as ${scriptFilename('powershell')}`))
    lines.push(comment(`  2) Run it:  ./${scriptFilename('powershell')}`))
    lines.push(comment('     (if blocked:  Set-ExecutionPolicy -Scope Process Bypass)'))
  }
  lines.push(comment(''))
  lines.push(comment('Review every line before running — some steps need cloud credentials.'))
  lines.push('')
  lines.push(isBash ? 'set -euo pipefail' : "$ErrorActionPreference = 'Stop'")
  lines.push('')

  const q = (v: string) => quote(v, isBash)

  // 1. Source
  if (repo) {
    lines.push(comment('1. Get the source code'))
    if (/^(https?:\/\/|git@)/.test(repo)) {
      lines.push(`git clone ${q(repo)} ${q(name)}`)
      lines.push(`cd ${q(name)}`)
    } else {
      lines.push(`cd ${q(repo)}`)
    }
    lines.push('')
  }

  // 2. Install
  if (has('install')) {
    lines.push(comment('2. Install dependencies'))
    if (form.appType === 'docker') lines.push(comment('Dependencies install during the Docker build.'))
    else if (form.appType === 'python') lines.push('pip install -r requirements.txt')
    else if (form.appType === 'static') lines.push(comment('No dependencies for a static site.'))
    else lines.push('npm install')
    lines.push('')
  }

  // 3. Build
  if (has('build')) {
    lines.push(comment('3. Build'))
    if (form.buildCommand.trim()) lines.push(form.buildCommand.trim())
    else lines.push(comment('No build step for this app type.'))
    lines.push('')
  }

  // 4. Environment variables
  if (has('env')) {
    lines.push(comment('4. Environment variables'))
    const vars = form.envVars
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && l.includes('='))
    if (vars.length) {
      for (const v of vars) {
        const idx = v.indexOf('=')
        const key = v.slice(0, idx).trim()
        const val = v.slice(idx + 1).trim()
        lines.push(isBash ? `export ${key}=${q(val)}` : `$env:${key} = ${q(val)}`)
      }
    } else {
      lines.push(comment('Set required env vars here, or load them from your secret store.'))
    }
    lines.push('')
  }

  // 5. Deploy
  if (has('deploy')) {
    lines.push(comment('5. Deploy'))
    for (const c of deployCommands(form, isBash)) lines.push(c)
    lines.push('')
  }

  // 6. Health check
  if (has('health')) {
    lines.push(comment('6. Health check'))
    const url = healthUrl(form)
    if (isBash) {
      lines.push(`curl -fsS "${url}" && echo "Health check passed"`)
    } else {
      lines.push(`Invoke-WebRequest -UseBasicParsing "${url}" | Out-Null; Write-Host "Health check passed"`)
    }
    lines.push('')
  }

  // Steps that don't translate to runnable commands — noted as comments.
  if (has('rollback')) {
    lines.push(comment('Rollback: keep the previous release available; redeploy it if this run fails.'))
  }
  if (has('cicd')) {
    lines.push(comment('CI/CD: switch to the AI Prompt format for a ready-to-use GitHub Actions workflow.'))
  }
  if (has('monitoring')) {
    lines.push(comment('Monitoring: enable the platform’s logging/metrics and configure alerts.'))
  }

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n'
}
