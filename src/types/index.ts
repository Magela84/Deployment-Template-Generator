export type AppType =
  | 'react'
  | 'static'
  | 'typescript'
  | 'node'
  | 'python'
  | 'docker'
  | 'frontend'
  | 'backend'

export type Environment = 'Production' | 'Staging' | 'Development'

export type CloudProvider =
  | 'AWS'
  | 'GCP'
  | 'Azure'
  | 'Vercel'
  | 'Fly.io'
  | 'Railway'
  | 'DigitalOcean'

export type DnsProvider =
  | 'Same as cloud'
  | 'Route 53'
  | 'Cloud DNS'
  | 'Azure DNS'
  | 'Cloudflare'
  | 'Namecheap'
  | 'GoDaddy'
  | 'Upperlink'

export type DnsRecordType =
  | 'A record'
  | 'CNAME'
  | 'AAAA'
  | 'A + AAAA dual-stack'

export type StaticIpMode =
  | 'None/dynamic'
  | 'Request new static IP'
  | 'Use existing IP'

export type NetworkingFeature =
  | 'SSL/TLS'
  | 'CDN'
  | 'WAF'
  | 'Private VPC'
  | 'Load balancer'
  | 'IPv6'
  | 'Geo-restriction'
  | 'DDoS protection'

export type IncludeSection =
  | 'install'
  | 'build'
  | 'env'
  | 'deploy'
  | 'rollback'
  | 'health'
  | 'cicd'
  | 'monitoring'

/** Fields that get auto-filled from the selected app type. */
export interface AppTypeDefaults {
  build: string
  output: string
  port: string
  install: string
}

export interface FormState {
  // App type
  appType: AppType

  // Project details
  projectName: string
  environment: Environment
  provider: CloudProvider
  region: string
  publicRepo: string
  privateRepo: string
  buildCommand: string
  outputDir: string
  port: string

  // Domain & networking
  customDomain: string
  subdomain: string
  dnsProvider: DnsProvider
  dnsRecordType: DnsRecordType
  staticIpMode: StaticIpMode
  existingIp: string
  networkingFeatures: NetworkingFeature[]
  allowedIpRanges: string

  // Env vars & extras
  envVars: string
  extraInstructions: string

  // Include toggles
  include: IncludeSection[]
}
