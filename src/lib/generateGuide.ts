import type { CloudProvider, FormState } from '../types'
import { APP_TYPE_LABELS } from './appTypes'
import { isStaticApp } from './generateTemplate'
import { parseRepoUrl } from './parseRepo'

/** The env-var KEYS the user listed (values are never echoed back — set them securely). */
function envKeys(form: FormState): string[] {
  return form.envVars
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && l.includes('='))
    .map((l) => l.slice(0, l.indexOf('=')).trim())
}

/** "owner/repo" string if we can parse it, else a placeholder. */
function repoSlug(form: FormState): string {
  const raw = form.publicRepo.trim() || form.privateRepo.trim()
  const parsed = parseRepoUrl(raw)
  return parsed && parsed.owner && parsed.repo ? `${parsed.owner}/${parsed.repo}` : '<your-org>/<your-repo>'
}

/** Provider-specific command/steps for setting secrets at runtime. */
function secretsSteps(provider: CloudProvider, keys: string[], appName: string): string[] {
  const list = keys.length ? keys : ['DATABASE_URL', 'API_KEY']
  const settings = list.map((k) => `${k}="<value>"`).join(' ')

  switch (provider) {
    case 'Azure':
      return [
        '**Portal:** your App Service → **Settings → Environment variables → App settings → + Add** (one row per variable), then **Apply**.',
        '',
        '**CLI:**',
        '```bash',
        `az webapp config appsettings set --name ${appName} --resource-group <RESOURCE_GROUP> \\`,
        `  --settings ${settings}`,
        '```',
        '> After changing settings, restart the app (or redeploy) so it picks them up.',
      ]
    case 'AWS':
      return [
        'Store secrets in **AWS SSM Parameter Store** or **Secrets Manager**, and reference them from your service (ECS task definition / Elastic Beanstalk env / Lambda env).',
        '```bash',
        list.map((k) => `aws ssm put-parameter --name "/${appName}/${k}" --value "<value>" --type SecureString`).join('\n'),
        '```',
      ]
    case 'GCP':
      return [
        '**Cloud Run** — set them on the service:',
        '```bash',
        `gcloud run services update ${appName} \\`,
        `  --set-env-vars ${list.map((k) => `${k}=<value>`).join(',')}`,
        '```',
        '> For real secrets, prefer **Secret Manager** + `--set-secrets`.',
      ]
    case 'Vercel':
      return [
        '**Dashboard:** Project → **Settings → Environment Variables** → add each, then redeploy.',
        '```bash',
        list.map((k) => `vercel env add ${k}`).join('\n'),
        '```',
        '> Client-exposed vars (`NEXT_PUBLIC_*`) must exist **before** the build runs.',
      ]
    case 'Fly.io':
      return [
        '```bash',
        `fly secrets set ${list.map((k) => `${k}=<value>`).join(' ')}`,
        '```',
        '> `fly secrets set` triggers a redeploy automatically.',
      ]
    case 'Railway':
      return [
        '**Dashboard:** your service → **Variables** → add each (Railway redeploys on change).',
        '```bash',
        list.map((k) => `railway variables set ${k}=<value>`).join('\n'),
        '```',
      ]
    case 'DigitalOcean':
      return [
        '**App Platform:** your app → **Settings → App-Level Environment Variables** → add each (mark secrets as *Encrypted*), then deploy.',
      ]
  }
}

/** Provider-specific continuous-deployment (push = deploy) setup. */
function cicdSteps(provider: CloudProvider, slug: string): string[] {
  switch (provider) {
    case 'Azure':
      return [
        '1. Portal → your App Service → **Deployment Center**.',
        '2. **Source: GitHub** → authorize if asked.',
        `3. Pick **Organization / Repository (${slug}) / Branch (main)**.`,
        '4. **Build provider: GitHub Actions**, **Identity: (New)** → **Save**.',
        '5. Azure commits a workflow to your repo and runs the first deploy.',
        '6. If the first run fails on **"Login to Azure"**, re-run it (the new identity needs a minute to propagate).',
      ]
    case 'Vercel':
      return [
        '1. Go to **vercel.com/new** → **Import** your GitHub repo.',
        '2. Confirm the build settings → **Deploy**.',
        '3. Done — every push auto-deploys, and each PR gets a preview URL. No workflow file needed.',
      ]
    case 'Railway':
      return [
        '1. **railway.app** → **New Project → Deploy from GitHub repo** → pick your repo.',
        '2. Railway auto-deploys on every push to the connected branch.',
      ]
    case 'Fly.io':
      return [
        '1. Run `fly launch` once to create `fly.toml`.',
        '2. Add a GitHub Actions workflow that runs `flyctl deploy` on push, with `FLY_API_TOKEN` as a repo secret:',
        '```bash',
        'fly tokens create deploy   # paste this into GitHub repo → Settings → Secrets → FLY_API_TOKEN',
        '```',
      ]
    case 'AWS':
    case 'GCP':
    case 'DigitalOcean':
      return [
        `Use **GitHub Actions** with a workflow at \`.github/workflows/deploy.yml\` in **${slug}**:`,
        '1. Create a deploy credential/role for CI (e.g. an IAM user/OIDC role for AWS, a service account for GCP, an API token for DigitalOcean).',
        '2. Add it to **GitHub → repo → Settings → Secrets and variables → Actions**.',
        '3. The workflow checks out, builds, and runs the provider CLI deploy on every push to `main`.',
        '> Tip: toggle the **CI/CD** section in this app to generate a starter GitHub Actions workflow you can paste in.',
      ]
  }
}

/**
 * Generate a step-by-step setup guide for the two things a deploy script can't
 * do for you: handling secrets/env vars, and wiring up continuous deployment.
 */
export function generateGuide(form: FormState): string {
  const name = form.projectName.trim() || 'my-app'
  const keys = envKeys(form)
  const slug = repoSlug(form)
  const out: string[] = []

  out.push(`# Deployment setup guide — ${name}`)
  out.push(
    `_App type: ${APP_TYPE_LABELS[form.appType]} · Provider: ${form.provider}_`,
    '',
    'A generated script can run commands, but it **cannot** create your cloud account, know your secret keys, or set up automation. This guide covers those two parts.',
  )

  // 1. Secrets & environment variables
  out.push('', '## 1. Secrets & environment variables')
  if (keys.length) {
    out.push(`Variables to set (values stay private — never commit them):`)
    out.push('```', keys.map((k) => `${k}=<value>`).join('\n'), '```')
  } else {
    out.push('No environment variables were listed. If your app needs any (database URL, API keys), add them in the form, then set them on the platform.')
  }
  out.push('', '**Golden rules:**')
  out.push(
    '- Never commit secrets to the repo — keep them in the platform’s secret store.',
    '- Set them on the host **before** the build if your framework inlines them at build time (e.g. `NEXT_PUBLIC_*`, `VITE_*`).',
  )
  out.push('', `**On ${form.provider}:**`)
  out.push(...secretsSteps(form.provider, keys, name))

  if (!isStaticApp(form.appType)) {
    out.push(
      '',
      '**Database:** run migrations as part of deploy (e.g. `prisma migrate deploy`, `alembic upgrade head`, `rails db:migrate`) — before switching traffic to the new version.',
    )
  }

  // 2. Continuous deployment (CI/CD)
  out.push('', '## 2. Continuous deployment (push = deploy)')
  out.push(
    'Set this up **once** so every `git push` builds and deploys automatically — the real "deploy without headaches" solution.',
    '',
  )
  out.push(...cicdSteps(form.provider, slug))

  // 3. Verify
  out.push('', '## 3. Verify each deploy')
  out.push(
    `- Watch deploys at **https://github.com/${slug}/actions** — 🟡 running, ✅ live, ❌ failed.`,
    '- A green ✓ means your latest push is live. Click a red ✗ to see which step broke.',
  )

  out.push('', '---', '_Once secrets are set and CI/CD is connected, deploying is just: `git add . && git commit -m "..." && git push`._')

  return out.join('\n')
}
