import type { AppType, CloudProvider, FormState } from '../types'
import { APP_TYPE_LABELS } from './appTypes'

/** Human-readable noun for the app type, used in prose. */
function appTypeNoun(type: AppType): string {
  switch (type) {
    case 'react':
      return 'React'
    case 'static':
      return 'static site'
    case 'typescript':
      return 'TypeScript API'
    case 'node':
      return 'Node.js API'
    case 'python':
      return 'Python'
    case 'docker':
      return 'Docker'
    case 'frontend':
      return 'frontend'
    case 'backend':
      return 'backend'
  }
}

/** Frontend-style apps are deployed as static assets; everything else runs a server. */
export function isStaticApp(type: AppType): boolean {
  return type === 'static' || type === 'react' || type === 'frontend'
}

/** Default git branch we assume per environment for CI/CD. */
function branchForEnv(env: FormState['environment']): string {
  switch (env) {
    case 'Production':
      return 'main'
    case 'Staging':
      return 'staging'
    case 'Development':
      return 'develop'
  }
}

/** Provider-specific deploy guidance, tuned to the app type. */
function deployGuidance(provider: CloudProvider, type: AppType): string[] {
  const lines: string[] = []
  const isContainer = type === 'docker'
  const isStatic = isStaticApp(type)

  switch (provider) {
    case 'AWS':
      if (isStatic) {
        lines.push(
          'Provision an S3 bucket configured for static website hosting and sync the build output to it.',
          'Put a CloudFront distribution in front of the bucket and invalidate the cache after each deploy.',
        )
      } else if (isContainer) {
        lines.push(
          'Push the image to Amazon ECR and deploy it as an ECS Fargate service (or App Runner) behind the configured networking.',
        )
      } else {
        lines.push(
          'Deploy to AWS (ECS Fargate, Elastic Beanstalk, or Lambda as best fits the workload) and wire up the listener on the configured port.',
        )
      }
      break
    case 'GCP':
      if (isStatic) {
        lines.push(
          'Upload the build output to a Cloud Storage bucket and serve it through an external HTTPS load balancer / Cloud CDN.',
        )
      } else {
        lines.push(
          'Build the container and deploy to Cloud Run, exposing the configured port and allowing managed autoscaling.',
        )
      }
      break
    case 'Azure':
      if (isStatic) {
        lines.push('Deploy to Azure Static Web Apps (or Blob Storage + Azure CDN).')
      } else if (isContainer) {
        lines.push('Push to Azure Container Registry and deploy to Azure Container Apps.')
      } else {
        lines.push('Deploy to Azure App Service targeting the configured runtime and port.')
      }
      break
    case 'Vercel':
      lines.push(
        'Deploy with the Vercel CLI (`vercel --prod` for production) and confirm the build settings match the project.',
      )
      break
    case 'Fly.io':
      lines.push(
        'Generate or update `fly.toml`, then run `fly deploy`. Ensure the internal port matches the configured port.',
      )
      break
    case 'Railway':
      lines.push(
        'Deploy via the Railway CLI or GitHub integration, setting the start command and exposed port.',
      )
      break
    case 'DigitalOcean':
      if (isContainer) {
        lines.push('Deploy to DigitalOcean App Platform from the container image, or to a Droplet running Docker.')
      } else {
        lines.push('Deploy to DigitalOcean App Platform (or a Droplet) targeting the configured port.')
      }
      break
  }

  return lines
}

function bullet(label: string, value: string | undefined): string | null {
  const v = (value ?? '').trim()
  if (!v) return null
  return `- **${label}:** ${v}`
}

export function generateTemplate(form: FormState): string {
  const sections: string[] = []
  const has = (id: FormState['include'][number]) => form.include.includes(id)
  const typeLabel = APP_TYPE_LABELS[form.appType]
  const projectName = form.projectName.trim() || 'my-app'

  // 1. Opening instruction
  sections.push(
    `Deploy my ${appTypeNoun(form.appType)} application with the following specs. ` +
      'Execute all steps end-to-end without stopping to ask questions unless something is missing or ambiguous.',
  )

  // 2. Project
  {
    const lines: string[] = ['## Project']
    lines.push(
      ...[
        bullet('Name', projectName),
        bullet('Type', typeLabel),
        bullet('Environment', form.environment),
        bullet('Cloud provider', form.provider),
        bullet('Region', form.region),
        bullet('Source (public repo)', form.publicRepo),
        bullet('Source (private repo)', form.privateRepo),
        bullet('Port', form.port),
      ].filter((l): l is string => l !== null),
    )
    if (form.privateRepo.trim()) {
      lines.push(
        '- **Repo access:** the private repository requires authentication — configure a deploy key or access token before cloning.',
      )
    }
    sections.push(lines.join('\n'))
  }

  // 3. Domain & networking
  {
    const lines: string[] = []

    const ipConfig =
      form.staticIpMode === 'Use existing IP'
        ? `Use existing IP${form.existingIp.trim() ? ` (${form.existingIp.trim()})` : ''}`
        : form.staticIpMode

    const detail = [
      bullet('Custom domain', form.customDomain),
      bullet('Subdomain / path prefix', form.subdomain),
      bullet('DNS provider', form.dnsProvider),
      bullet('DNS record type', form.dnsRecordType),
      bullet('IP configuration', ipConfig),
      form.networkingFeatures.length
        ? bullet('Enabled features', form.networkingFeatures.join(', '))
        : null,
      bullet('Allowed IP ranges', form.allowedIpRanges),
    ].filter((l): l is string => l !== null)

    // Only emit the section if there is something meaningful beyond defaults.
    const hasContent =
      form.customDomain.trim() ||
      form.subdomain.trim() ||
      form.staticIpMode !== 'None/dynamic' ||
      form.networkingFeatures.length > 0 ||
      form.allowedIpRanges.trim() ||
      form.dnsProvider !== 'Same as cloud'

    if (hasContent) {
      lines.push('## Domain & networking')
      lines.push(...detail)
      if (form.allowedIpRanges.trim()) {
        lines.push(
          `- **Firewall:** restrict inbound traffic to the listed ranges only; deny everything else.`,
        )
      } else if (form.customDomain.trim()) {
        lines.push('- **Firewall:** allow public inbound traffic on the required ports.')
      }
      sections.push(lines.join('\n'))
    }
  }

  // 4. Install dependencies
  if (has('install')) {
    const lines = ['## Install dependencies']
    if (form.appType === 'docker') {
      lines.push('- Dependencies are installed inside the Docker image build; no separate install step.')
    } else if (form.buildCommand.trim() && form.appType === 'python') {
      lines.push('- Install Python dependencies: `pip install -r requirements.txt`')
    } else if (form.appType === 'static') {
      lines.push('- No dependencies to install for this static site.')
    } else {
      lines.push('- Install dependencies: `npm install`')
    }
    sections.push(lines.join('\n'))
  }

  // 5. Build
  if (has('build')) {
    const lines = ['## Build']
    if (form.buildCommand.trim()) {
      lines.push(`- Run the build: \`${form.buildCommand.trim()}\``)
    } else {
      lines.push('- No build step required for this app type.')
    }
    if (form.outputDir.trim()) {
      lines.push(`- Build output directory: \`${form.outputDir.trim()}\``)
    }
    sections.push(lines.join('\n'))
  }

  // 6. Environment variables
  if (has('env')) {
    const lines = ['## Environment variables']
    const parsed = form.envVars
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && l.includes('='))

    if (parsed.length) {
      lines.push('Set the following environment variables in the target environment:')
      lines.push('')
      lines.push('```env')
      lines.push(...parsed)
      lines.push('```')
      lines.push('Do not hardcode secrets in the repo; inject them through the platform secret store.')
    } else {
      lines.push(
        'Inject the required environment variables through the platform secret store. ' +
          'Do not commit secrets to the repository.',
      )
    }
    sections.push(lines.join('\n'))
  }

  // 7. Deploy
  if (has('deploy')) {
    const lines = ['## Deploy']
    const guidance = deployGuidance(form.provider, form.appType)
    for (const g of guidance) lines.push(`- ${g}`)
    if (form.port.trim()) {
      lines.push(`- Expose and route traffic to port \`${form.port.trim()}\`.`)
    }
    if (form.customDomain.trim()) {
      const fqdn = form.subdomain.trim()
        ? `${form.subdomain.trim()}.${form.customDomain.trim()}`
        : form.customDomain.trim()
      lines.push(`- Map the deployment to **${fqdn}** and provision a TLS certificate.`)
    }
    sections.push(lines.join('\n'))
  }

  // 8. Health check
  if (has('health')) {
    const lines = ['## Health check']
    if (isStaticApp(form.appType)) {
      lines.push('- After deploy, fetch the site root and confirm it returns HTTP 200 with the expected content.')
    } else {
      const portPart = form.port.trim() ? `:${form.port.trim()}` : ''
      lines.push(
        `- Hit a health endpoint (e.g. \`GET /health\`${portPart ? ` on port ${form.port.trim()}` : ''}) and confirm it returns HTTP 200.`,
      )
    }
    lines.push('- Retry for up to 60 seconds before considering the deploy healthy.')
    sections.push(lines.join('\n'))
  }

  // 9. Rollback
  if (has('rollback')) {
    const lines = ['## Rollback']
    lines.push('- Keep the previous successful release available.')
    if (form.appType === 'docker') {
      lines.push('- On failure, redeploy the last known-good image tag.')
    } else {
      lines.push('- On failure, revert to the previous deployment / release version.')
    }
    lines.push('- After rolling back, re-run the health check to confirm recovery.')
    sections.push(lines.join('\n'))
  }

  // 10. CI/CD
  if (has('cicd')) {
    const branch = branchForEnv(form.environment)
    const install = form.appType === 'python' ? 'pip install -r requirements.txt' : 'npm install'
    const buildStep = form.buildCommand.trim()
    const lines = ['## CI/CD']
    lines.push(
      `Set up a GitHub Actions workflow that deploys on push to \`${branch}\`:`,
      '',
      '```yaml',
      `name: Deploy ${projectName}`,
      'on:',
      '  push:',
      `    branches: [${branch}]`,
      'jobs:',
      '  deploy:',
      '    runs-on: ubuntu-latest',
      '    steps:',
      '      - uses: actions/checkout@v4',
    )
    if (form.appType === 'python') {
      lines.push(
        '      - uses: actions/setup-python@v5',
        "        with: { python-version: '3.12' }",
      )
    } else if (form.appType !== 'docker' && form.appType !== 'static') {
      lines.push('      - uses: actions/setup-node@v4', "        with: { node-version: '20' }")
    }
    if (form.appType !== 'docker' && form.appType !== 'static') {
      lines.push(`      - run: ${install}`)
    }
    if (buildStep) {
      lines.push(`      - run: ${buildStep}`)
    }
    lines.push(`      - name: Deploy to ${form.provider}`, '        run: # deploy command for the chosen provider')
    lines.push('```')
    sections.push(lines.join('\n'))
  }

  // 11. Monitoring
  if (has('monitoring')) {
    const lines = ['## Monitoring']
    lines.push(
      '- Enable logging and metrics on the platform’s native observability tooling.',
      '- Configure alerts for elevated error rates, latency, and resource saturation.',
    )
    if (form.customDomain.trim()) {
      lines.push('- Add an uptime check against the public domain.')
    }
    sections.push(lines.join('\n'))
  }

  // 12. Additional requirements
  if (form.extraInstructions.trim()) {
    sections.push(['## Additional requirements', form.extraInstructions.trim()].join('\n'))
  }

  // 13. Closing
  sections.push(
    'Confirm each step as you complete it. Stop and report the exact error if any step fails.',
  )

  return sections.join('\n\n')
}
