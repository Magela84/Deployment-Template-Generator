import type {
  AppType,
  AppTypeDefaults,
  CloudProvider,
  DnsProvider,
  DnsRecordType,
  Environment,
  IncludeSection,
  NetworkingFeature,
  StaticIpMode,
} from '../types'

export const APP_TYPE_LABELS: Record<AppType, string> = {
  react: 'React app',
  static: 'Static site',
  typescript: 'TypeScript API',
  node: 'Node.js API',
  python: 'Python app',
  docker: 'Docker app',
  frontend: 'Frontend only',
  backend: 'Backend only',
}

export const APP_TYPE_ORDER: AppType[] = [
  'react',
  'static',
  'typescript',
  'node',
  'python',
  'docker',
  'frontend',
  'backend',
]

export const APP_TYPE_DEFAULTS: Record<AppType, AppTypeDefaults> = {
  react: { build: 'npm run build', output: 'dist', port: '', install: 'npm install' },
  static: { build: '', output: '.', port: '80', install: '' },
  typescript: { build: 'npm run build', output: 'dist', port: '3000', install: 'npm install' },
  node: { build: 'npm run build', output: '', port: '3000', install: 'npm install' },
  python: {
    build: 'pip install -r requirements.txt',
    output: '',
    port: '8000',
    install: 'pip install -r requirements.txt',
  },
  docker: { build: 'docker build -t $APP_NAME .', output: '', port: '8080', install: '' },
  frontend: { build: 'npm run build', output: 'dist', port: '', install: 'npm install' },
  backend: { build: 'npm run build', output: '', port: '3000', install: 'npm install' },
}

/** Common suggestions for combobox fields — users can still type any custom value. */
export const REGION_SUGGESTIONS: string[] = [
  'us-east-1',
  'us-east-2',
  'us-west-1',
  'us-west-2',
  'us-central1',
  'eu-west-1',
  'eu-central-1',
  'eu-north-1',
  'ap-south-1',
  'ap-southeast-1',
  'ap-southeast-2',
  'ap-northeast-1',
  'sa-east-1',
]

export const BUILD_COMMAND_SUGGESTIONS: string[] = [
  'npm install',
  'npm run build',
  'npm ci && npm run build',
  'yarn build',
  'pnpm build',
  'pip install -r requirements.txt',
  'docker build -t $APP_NAME .',
  'make release',
]

/** Common ports with their service / framework names. Selecting one inserts just the number. */
export const PORT_SUGGESTIONS: { value: string; label: string }[] = [
  { value: '80', label: 'HTTP' },
  { value: '443', label: 'HTTPS' },
  { value: '8080', label: 'HTTP (alt) / proxy' },
  { value: '8443', label: 'HTTPS (alt)' },
  { value: '3000', label: 'Node / React dev' },
  { value: '3001', label: 'Node (alt)' },
  { value: '4000', label: 'Dev server' },
  { value: '5000', label: 'Flask / .NET' },
  { value: '5173', label: 'Vite dev' },
  { value: '8000', label: 'Django / dev' },
  { value: '9090', label: 'Prometheus' },
  { value: '22', label: 'SSH' },
  { value: '21', label: 'FTP' },
  { value: '25', label: 'SMTP' },
  { value: '53', label: 'DNS' },
  { value: '5432', label: 'PostgreSQL' },
  { value: '3306', label: 'MySQL / MariaDB' },
  { value: '6379', label: 'Redis' },
  { value: '27017', label: 'MongoDB' },
  { value: '1433', label: 'SQL Server' },
  { value: '9200', label: 'Elasticsearch' },
]

export const ENVIRONMENTS: Environment[] = ['Production', 'Staging', 'Development']

export const CLOUD_PROVIDERS: CloudProvider[] = [
  'AWS',
  'GCP',
  'Azure',
  'Vercel',
  'Fly.io',
  'Railway',
  'DigitalOcean',
]

export const DNS_PROVIDERS: DnsProvider[] = [
  'Same as cloud',
  'Route 53',
  'Cloud DNS',
  'Azure DNS',
  'Cloudflare',
  'Namecheap',
  'GoDaddy',
]

export const DNS_RECORD_TYPES: DnsRecordType[] = [
  'A record',
  'CNAME',
  'AAAA',
  'A + AAAA dual-stack',
]

export const STATIC_IP_MODES: StaticIpMode[] = [
  'None/dynamic',
  'Request new static IP',
  'Use existing IP',
]

export const NETWORKING_FEATURES: NetworkingFeature[] = [
  'SSL/TLS',
  'CDN',
  'WAF',
  'Private VPC',
  'Load balancer',
  'IPv6',
  'Geo-restriction',
  'DDoS protection',
]

export const INCLUDE_SECTIONS: { id: IncludeSection; label: string }[] = [
  { id: 'install', label: 'Install deps' },
  { id: 'build', label: 'Build steps' },
  { id: 'env', label: 'Env var setup' },
  { id: 'deploy', label: 'Deploy command' },
  { id: 'rollback', label: 'Rollback plan' },
  { id: 'health', label: 'Health check' },
  { id: 'cicd', label: 'CI/CD snippet' },
  { id: 'monitoring', label: 'Monitoring setup' },
]
