import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy, Key, Plus, Trash } from '@phosphor-icons/react'
import {
  Alert,
  Badge,
  Button,
  ClipboardField,
  Input,
  LabeledSwitch,
  PageHeader,
  SectionCard,
  Text,
  useToast,
} from '@/components/ui'
import { useAppTexts } from '@/content/texts'
import { AQUA_CONNECTION, AQUA_CONNECTION_ACCEL, SAMPLE_KEYCHIP } from '@/lib/config'
import { qk } from '@/lib/query'
import * as userApi from '@/api/user'

function formatKeychip(raw: string) {
  const normalized = raw.replace(/[^0-9A-Z]/gi, '').toUpperCase()
  if (!normalized) return ''
  if (normalized.length <= 4) return normalized
  return `${normalized.slice(0, 4)}-${normalized.slice(4, 15)}`
}

function stripScheme(url: string) {
  return url.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '').replace(/\/+$/, '')
}

function buildSampleIni(dns: string, accel: string, keychipId: string, legacy: boolean) {
  const idLine = formatKeychip(keychipId) || SAMPLE_KEYCHIP
  const host = stripScheme(dns) || 'your-sorutodx-host.example'
  const accelHost = stripScheme(accel) || host
  return `[dns]
default=${host}
${legacy ? `startup=${accelHost}` : 'replaceHost=1'}

[keychip]
enable=1
id=${idLine}
`
}

export function SetupPage() {
  const copy = useAppTexts()
  const toast = useToast()
  const qc = useQueryClient()
  const [legacySegatools, setLegacySegatools] = useState(false)
  const [manualSerial, setManualSerial] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const keychipsQuery = useQuery({
    queryKey: qk.keychips,
    queryFn: () => userApi.listKeychips(),
  })
  const keychips = keychipsQuery.data ?? []
  const primaryKeychip = keychips[0] ?? null

  const iniText = useMemo(
    () =>
      buildSampleIni(
        AQUA_CONNECTION || copy.setup.dnsPlaceholder,
        AQUA_CONNECTION_ACCEL,
        primaryKeychip ?? '',
        legacySegatools,
      ),
    [copy.setup.dnsPlaceholder, primaryKeychip, legacySegatools],
  )

  async function allocate() {
    setErr(null)
    setBusy(true)
    try {
      await userApi.allocateKeychip()
      await qc.invalidateQueries({ queryKey: qk.keychips })
      toast.add({
        title: copy.setup.allocateSuccessTitle,
        description: copy.setup.allocateSuccessDesc,
        variant: 'success',
      })
    } catch (e) {
      const m = e instanceof Error ? e.message : copy.common.failed
      setErr(m)
      toast.add({ title: copy.setup.allocateFailedTitle, description: m, variant: 'error' })
    } finally {
      setBusy(false)
    }
  }

  async function addManualKeychip() {
    if (!manualSerial.trim()) return
    setErr(null)
    setBusy(true)
    try {
      await userApi.addKeychip(manualSerial.trim())
      setManualSerial('')
      await qc.invalidateQueries({ queryKey: qk.keychips })
      toast.add({ title: copy.sdx.keychips.addSuccess, variant: 'success' })
    } catch (e) {
      setErr(e instanceof Error ? e.message : copy.common.failed)
    } finally {
      setBusy(false)
    }
  }

  async function removeKeychip(kc: string) {
    setErr(null)
    setBusy(true)
    try {
      await userApi.deleteKeychip(kc)
      await qc.invalidateQueries({ queryKey: qk.keychips })
      toast.add({ title: copy.sdx.keychips.deleteSuccess, variant: 'success' })
    } catch (e) {
      setErr(e instanceof Error ? e.message : copy.common.failed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title={copy.nav.setup} crumbs={[{ label: copy.nav.home, href: '/home' }]} />

      <SectionCard title={copy.setup.connectionAddress}>
        {AQUA_CONNECTION ? (
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm text-app-strong">{AQUA_CONNECTION}</span>
              <Badge tone="accent">{copy.setup.connectionPrimary}</Badge>
            </div>
            {AQUA_CONNECTION_ACCEL ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm text-app-default">{AQUA_CONNECTION_ACCEL}</span>
                <Badge tone="neutral">{copy.setup.connectionAccel}</Badge>
              </div>
            ) : null}
          </div>
        ) : (
          <Text tone="subtle" className="text-sm">
            {copy.setup.connectionEnvHint}
          </Text>
        )}
      </SectionCard>

      <SectionCard
        title={copy.setup.iniExample}
        extra={
          <Button
            size="xs"
            icon={<Copy className="size-3.5" />}
            onClick={() => {
              void navigator.clipboard.writeText(iniText)
              toast.add({ title: copy.common.saved, variant: 'success' })
            }}
          >
            {copy.setup.copyAll}
          </Button>
        }
      >
        <div className="space-y-4">
          <p className="border-app-line text-app-subtle border-l-2 pl-3 text-xs leading-relaxed">
            {copy.setup.iniHint}
          </p>
          <LabeledSwitch
            size="sm"
            label={copy.setup.legacySegatools}
            checked={legacySegatools}
            onChange={setLegacySegatools}
          />
          <pre className="bg-app-recessed border-app-line max-h-80 overflow-auto rounded-xl border p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap">
            {iniText}
          </pre>
        </div>
      </SectionCard>

      <SectionCard
        title={
          <span className="flex items-center gap-2">
            <Key className="text-app-brand size-4" weight="duotone" />
            <span>{copy.setup.keychip}</span>
          </span>
        }
        subtitle={copy.setup.keychipHint}
        extra={
          <Button size="sm" variant="primary" loading={busy} onClick={() => void allocate()}>
            {copy.setup.allocate}
          </Button>
        }
      >
        <div className="space-y-5">
          {err ? <Alert tone="danger" description={err} /> : null}

          <div className="space-y-2">
            <Text tone="subtle" className="block text-xs font-medium">
              {copy.sdx.keychips.listTitle}
            </Text>
            {keychips.length === 0 ? (
              <Text tone="muted" className="block text-sm">
                {copy.sdx.keychips.empty}
              </Text>
            ) : (
              <div className="space-y-2">
                {keychips.map((kc) => (
                  <div key={kc} className="flex items-center gap-2">
                    <ClipboardField text={formatKeychip(kc)} className="flex-1" />
                    <Button
                      size="sm"
                      danger
                      disabled={busy}
                      icon={<Trash className="size-3.5" />}
                      onClick={() => void removeKeychip(kc)}
                    >
                      {copy.sdx.keychips.deleteButton}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border-app-line border-t pt-4">
            <Text tone="subtle" className="mb-2 block text-xs font-medium">
              {copy.sdx.keychips.addTitle}
            </Text>
            <div className="flex max-w-lg flex-wrap items-center gap-2">
              <Input
                value={manualSerial}
                onChange={(e) => setManualSerial(e.target.value)}
                placeholder={copy.sdx.keychips.addPlaceholder}
                className="flex-1 font-mono"
              />
              <Button
                variant="secondary"
                loading={busy}
                disabled={!manualSerial.trim()}
                icon={<Plus className="size-3.5" />}
                onClick={() => void addManualKeychip()}
              >
                {copy.sdx.keychips.addButton}
              </Button>
            </div>
          </div>
        </div>
      </SectionCard>
    </div>
  )
}
