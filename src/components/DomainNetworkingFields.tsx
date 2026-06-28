import type {
  DnsProvider,
  DnsRecordType,
  FormState,
  NetworkingFeature,
  StaticIpMode,
} from '../types'
import {
  DNS_PROVIDERS,
  DNS_RECORD_TYPES,
  NETWORKING_FEATURES,
  STATIC_IP_MODES,
} from '../lib/appTypes'
import { Card, Field, Pill, Select, TextInput } from './ui'

export function DomainNetworkingFields({
  form,
  update,
}: {
  form: FormState
  update: <K extends keyof FormState>(key: K, value: FormState[K]) => void
}) {
  const toggleFeature = (feature: NetworkingFeature) => {
    const next = form.networkingFeatures.includes(feature)
      ? form.networkingFeatures.filter((f) => f !== feature)
      : [...form.networkingFeatures, feature]
    update('networkingFeatures', next)
  }

  const usingExistingIp = form.staticIpMode === 'Use existing IP'

  return (
    <Card title="Domain & networking">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Custom domain" htmlFor="customDomain">
          <TextInput
            id="customDomain"
            value={form.customDomain}
            placeholder="app.mycompany.com"
            onChange={(e) => update('customDomain', e.target.value)}
          />
        </Field>

        <Field label="Subdomain / path prefix" htmlFor="subdomain">
          <TextInput
            id="subdomain"
            value={form.subdomain}
            placeholder="api or /v1"
            onChange={(e) => update('subdomain', e.target.value)}
          />
        </Field>

        <Field label="DNS provider" htmlFor="dnsProvider">
          <Select
            id="dnsProvider"
            value={form.dnsProvider}
            onChange={(e) => update('dnsProvider', e.target.value as DnsProvider)}
          >
            {DNS_PROVIDERS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="DNS record type" htmlFor="dnsRecordType">
          <Select
            id="dnsRecordType"
            value={form.dnsRecordType}
            onChange={(e) => update('dnsRecordType', e.target.value as DnsRecordType)}
          >
            {DNS_RECORD_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Static / Elastic IP" htmlFor="staticIpMode">
          <Select
            id="staticIpMode"
            value={form.staticIpMode}
            onChange={(e) => update('staticIpMode', e.target.value as StaticIpMode)}
          >
            {STATIC_IP_MODES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label="Existing IP address"
          htmlFor="existingIp"
          hint={usingExistingIp ? undefined : 'Select “Use existing IP” to enable.'}
        >
          <TextInput
            id="existingIp"
            value={form.existingIp}
            placeholder="203.0.113.10"
            disabled={!usingExistingIp}
            onChange={(e) => update('existingIp', e.target.value)}
          />
        </Field>
      </div>

      <div className="mt-4">
        <span className="mb-2 block text-xs font-medium text-slate-300">Networking features</span>
        <div className="flex flex-wrap gap-2">
          {NETWORKING_FEATURES.map((feature) => (
            <Pill
              key={feature}
              active={form.networkingFeatures.includes(feature)}
              onClick={() => toggleFeature(feature)}
            >
              {feature}
            </Pill>
          ))}
        </div>
      </div>

      <div className="mt-4">
        <Field
          label="Allowed IP ranges"
          htmlFor="allowedIpRanges"
          hint="Comma-separated CIDRs. Leave blank for public access."
        >
          <TextInput
            id="allowedIpRanges"
            value={form.allowedIpRanges}
            placeholder="10.0.0.0/8, 192.168.1.0/24"
            onChange={(e) => update('allowedIpRanges', e.target.value)}
          />
        </Field>
      </div>
    </Card>
  )
}
