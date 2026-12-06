import { useState } from 'react'
import { Alert, Button, Input, PageHeader, SectionCard, Text, Textarea } from '@/components/ui'
import { useAppTexts } from '@/content/texts'
import * as transferApi from '@/api/transfer'
import type { AllNetClient, TrStreamMessage } from '@/lib/types'

export function TransferPage() {
  const copy = useAppTexts()
  const [dns, setDns] = useState('')
  const [card, setCard] = useState('')
  const [keychip, setKeychip] = useState('')
  const [game, setGame] = useState('SDHD')
  const [version, setVersion] = useState('2.30')
  const [log, setLog] = useState<string[]>([])
  const [exported, setExported] = useState('')
  const [pushJson, setPushJson] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  function client(): AllNetClient {
    return { dns, card, keychip, game, version }
  }

  async function test() {
    setErr(null)
    setPending(true)
    try {
      await transferApi.check(client())
      setLog((l) => [...l, copy.transfer.connectionSuccess])
    } catch (e) {
      setErr(e instanceof Error ? e.message : copy.common.failed)
    } finally {
      setPending(false)
    }
  }

  async function pull() {
    setErr(null)
    setPending(true)
    setLog([])
    try {
      await transferApi.pull(client(), (msg: TrStreamMessage) => {
        const m = msg as { message?: string; error?: string; data?: string }
        if (m.message) setLog((l) => [...l, m.message!])
        if (m.error) setErr(m.error)
        if (m.data) setExported(m.data)
      })
    } catch (e) {
      setErr(e instanceof Error ? e.message : copy.common.failed)
    } finally {
      setPending(false)
    }
  }

  async function push() {
    setErr(null)
    setPending(true)
    try {
      await transferApi.push(client(), pushJson || exported)
      setLog((l) => [...l, copy.transfer.pushDone])
    } catch (e) {
      setErr(e instanceof Error ? e.message : copy.common.failed)
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title={copy.nav.transfer} crumbs={[{ label: copy.nav.home, href: '/home' }]} />

      <SectionCard title={copy.transfer.serverParams} subtitle={copy.transfer.serverParamsHint}>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="flex flex-col gap-1">
            <Text tone="subtle" className="text-xs font-medium">
              {copy.transfer.dns}
            </Text>
            <Input value={dns} onChange={(e) => setDns(e.target.value)} placeholder="https://..." />
          </label>
          <label className="flex flex-col gap-1">
            <Text tone="subtle" className="text-xs font-medium">
              {copy.transfer.card}
            </Text>
            <Input value={card} onChange={(e) => setCard(e.target.value)} className="font-mono" />
          </label>
          <label className="flex flex-col gap-1">
            <Text tone="subtle" className="text-xs font-medium">
              {copy.transfer.keychip}
            </Text>
            <Input value={keychip} onChange={(e) => setKeychip(e.target.value)} className="font-mono" />
          </label>
          <label className="flex flex-col gap-1">
            <Text tone="subtle" className="text-xs font-medium">
              {copy.transfer.gameCode}
            </Text>
            <Input value={game} onChange={(e) => setGame(e.target.value)} className="font-mono" />
          </label>
          <label className="flex flex-col gap-1 md:col-span-2">
            <Text tone="subtle" className="text-xs font-medium">
              {copy.transfer.version}
            </Text>
            <Input value={version} onChange={(e) => setVersion(e.target.value)} className="font-mono" />
          </label>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => void test()} disabled={pending}>
            {copy.transfer.testConnection}
          </Button>
          <Button onClick={() => void pull()} disabled={pending}>
            {copy.transfer.pullExport}
          </Button>
          <Button variant="primary" loading={pending} onClick={() => void push()} disabled={pending}>
            {copy.transfer.pushJson}
          </Button>
        </div>
        {err ? <Alert tone="danger" description={err} className="mt-3" /> : null}
      </SectionCard>

      <SectionCard title={copy.transfer.logs}>
        <pre className="bg-app-recessed border-app-line text-app-subtle max-h-44 overflow-auto rounded-lg border p-3 font-mono text-xs">
          {log.join('\n') || copy.common.empty}
        </pre>
      </SectionCard>

      <SectionCard title={copy.transfer.exportData}>
        <Textarea
          rows={8}
          className="font-mono text-xs"
          value={pushJson || exported}
          onChange={(e) => setPushJson(e.target.value)}
          placeholder={copy.transfer.exportPlaceholder}
        />
      </SectionCard>
    </div>
  )
}
