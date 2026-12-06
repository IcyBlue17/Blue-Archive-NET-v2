import { useRef, useState, type ChangeEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { ArrowDownToLine, ArrowUpFromLine, CheckCircle2, Download, Upload } from 'lucide-react'
import { apiStreamNDJSON, apiV2, ApiError } from '@/api/client'
import type { AllNetClient, TrCheckGood, TrStreamMessage } from '@/api/types'
import { GAMES, type GameId } from '@/lib/config'
import { useI18n } from '@/lib/i18n'
import { Button, Field, Input, SectionHeader, Select, toast } from '@/components/ui'

export function DataTab() {
  const { bi } = useI18n()
  const importFileRef = useRef<HTMLInputElement>(null)

  const [exportGame, setExportGame] = useState<GameId>('mai2')
  const [client, setClient] = useState<AllNetClient>({
    dns: '',
    card: '',
    keychip: '',
    game: 'SDEZ',
    version: '1.45',
  })
  const [checkResult, setCheckResult] = useState<TrCheckGood | null>(null)
  const [pullLogs, setPullLogs] = useState<TrStreamMessage[]>([])
  const [pulling, setPulling] = useState(false)
  const [pushData, setPushData] = useState('')

  const exportMutation = useMutation({
    mutationFn: () => apiV2<Record<string, unknown>>(`/api/v2/game/${exportGame}/export`),
    onSuccess: (data) => {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${exportGame}-export.json`
      a.click()
      URL.revokeObjectURL(url)
      toast.success(bi('导出完成', 'Exported'))
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('导出失败', 'Export failed'))
    },
  })

  const importMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiV2(`/api/v2/game/${exportGame}/import`, { body: payload }),
    onSuccess: () => {
      toast.success(bi('导入成功', 'Imported'))
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('导入失败', 'Import failed'))
    },
  })

  const checkMutation = useMutation({
    mutationFn: () => apiV2<TrCheckGood>('/api/v2/transfer/check', { body: client }),
    onSuccess: (res) => {
      setCheckResult(res)
      toast.success(bi('连接测试通过', 'Connection OK'))
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('连接失败', 'Check failed'))
    },
  })

  const pushMutation = useMutation({
    mutationFn: () =>
      apiV2('/api/v2/transfer/push', {
        body: { client, data: pushData },
      }),
    onSuccess: () => {
      toast.success(bi('推送完成', 'Push complete'))
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('推送失败', 'Push failed'))
    },
  })

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const parsed = JSON.parse(await file.text()) as Record<string, unknown>
      importMutation.mutate(parsed)
    } catch {
      toast.error(bi('JSON 格式无效', 'Invalid JSON file'))
    }
  }

  const handlePull = async () => {
    setPullLogs([])
    setPulling(true)
    try {
      await apiStreamNDJSON<TrStreamMessage>('/api/v2/transfer/pull', client, (msg) => {
        setPullLogs((prev) => [...prev, msg])
      })
      toast.success(bi('拉取完成', 'Pull complete'))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : bi('拉取失败', 'Pull failed'))
    } finally {
      setPulling(false)
    }
  }

  return (
    <div className="space-y-8 max-w-2xl">
      {/* Export / Import */}
      <section className="space-y-3.5 pb-6 border-b border-border">
        <SectionHeader title={bi('存档导出 / 导入', 'Save Export & Import')} />
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-48">
            <Field label={bi('游戏', 'Game')} htmlFor="data-game">
              <Select
                id="data-game"
                value={exportGame}
                onChange={(e) => setExportGame(e.target.value as GameId)}
                options={GAMES.map((g) => ({ value: g.id, label: g.name }))}
              />
            </Field>
          </div>
          <Button
            variant="outline"
            size="md"
            loading={exportMutation.isPending}
            onClick={() => exportMutation.mutate()}
          >
            <Download className="h-3.5 w-3.5" />
            {bi('导出 JSON', 'Export JSON')}
          </Button>
          <input
            ref={importFileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => void handleImportFile(e)}
          />
          <Button
            variant="outline"
            size="md"
            loading={importMutation.isPending}
            onClick={() => importFileRef.current?.click()}
          >
            <Upload className="h-3.5 w-3.5" />
            {bi('导入 JSON', 'Import JSON')}
          </Button>
        </div>
      </section>

      {/* ALL.Net Transfer */}
      <section className="space-y-4">
        <SectionHeader title={bi('ALL.Net 跨服迁移', 'ALL.Net Transfer')} />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="DNS / Host" htmlFor="tr-dns">
            <Input
              id="tr-dns"
              className="font-mono text-xs"
              value={client.dns}
              onChange={(e) => setClient((c) => ({ ...c, dns: e.target.value }))}
              placeholder="allnet.example.com"
            />
          </Field>
          <Field label="Keychip" htmlFor="tr-kc">
            <Input
              id="tr-kc"
              className="font-mono text-xs"
              value={client.keychip}
              onChange={(e) => setClient((c) => ({ ...c, keychip: e.target.value }))}
              placeholder="A63E-01A88888888"
            />
          </Field>
          <Field label={bi('卡号', 'Access Code')} htmlFor="tr-card">
            <Input
              id="tr-card"
              className="font-mono text-xs"
              value={client.card}
              onChange={(e) => setClient((c) => ({ ...c, card: e.target.value }))}
              placeholder="00000000000000000000"
            />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Game" htmlFor="tr-game">
              <Select
                id="tr-game"
                value={client.game}
                onChange={(e) => setClient((c) => ({ ...c, game: e.target.value }))}
                options={GAMES.map((g) => ({ value: g.code, label: g.code }))}
              />
            </Field>
            <Field label="Ver" htmlFor="tr-ver">
              <Input
                id="tr-ver"
                className="font-mono text-xs"
                value={client.version}
                onChange={(e) => setClient((c) => ({ ...c, version: e.target.value }))}
              />
            </Field>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            loading={checkMutation.isPending}
            onClick={() => checkMutation.mutate()}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {bi('测试连接', 'Check')}
          </Button>
          <Button
            variant="primary"
            size="sm"
            loading={pulling}
            onClick={() => void handlePull()}
          >
            <ArrowDownToLine className="h-3.5 w-3.5" />
            {bi('拉取数据', 'Pull')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!pushData.trim()}
            loading={pushMutation.isPending}
            onClick={() => pushMutation.mutate()}
          >
            <ArrowUpFromLine className="h-3.5 w-3.5" />
            {bi('推送数据', 'Push')}
          </Button>
        </div>

        <Field label={bi('推送载荷 (可选)', 'Push Payload (optional)')} htmlFor="tr-push">
          <Input
            id="tr-push"
            className="font-mono text-xs"
            value={pushData}
            onChange={(e) => setPushData(e.target.value)}
            placeholder="{...}"
          />
        </Field>

        {checkResult ? (
          <div className="rounded-md border border-success/20 bg-success-subtle px-3 py-2 text-xs font-mono text-success">
            {JSON.stringify(checkResult)}
          </div>
        ) : null}

        {pullLogs.length > 0 ? (
          <div className="rounded-lg border border-border bg-surface-subtle p-3 font-mono text-xs space-y-1 max-h-48 overflow-y-auto">
            {pullLogs.map((log, i) => (
              <div key={i} className="text-fg-muted">
                <span className="text-fg-subtle mr-2">[{log.type ?? 'log'}]</span>
                <span>{log.message ?? JSON.stringify(log)}</span>
              </div>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  )
}
