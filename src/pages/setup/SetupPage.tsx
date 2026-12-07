import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Copy, Download, KeyRound, Terminal } from 'lucide-react'
import { ApiError, apiSdx, apiV2 } from '@/api/client'
import { defaultServerHost, siteConfig } from '@/lib/config'
import { formatKeychip } from '@/lib/format'
import { useAuth } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { Badge, Button, Field, Input, PageHeader, Select, toast } from '@/components/ui'

export function SetupPage() {
  const { bi, t } = useI18n()
  const { isAuthenticated, user } = useAuth()
  const qc = useQueryClient()

  const keychipsQuery = useQuery({
    queryKey: ['settings', 'keychips'],
    queryFn: () => apiV2<{ keychips?: string[] }>('/api/v2/user/keychip'),
    enabled: isAuthenticated,
  })

  const servers = useMemo(() => {
    const list: Array<{ value: string; label: string }> = []
    if (siteConfig.connection?.primary) {
      list.push({ value: siteConfig.connection.primary, label: `${bi('主线路', 'Primary', 'メイン')} ${siteConfig.connection.primary}` })
    }
    if (siteConfig.connection?.accel) {
      list.push({ value: siteConfig.connection.accel, label: `${bi('加速线路', 'Accel', '加速')} ${siteConfig.connection.accel}` })
    }
    if (list.length === 0) {
      // No address configured: the game server is usually the same host as this site.
      const host = defaultServerHost()
      if (host) list.push({ value: host, label: host })
    }
    return list
  }, [bi])

  const keychips = useMemo(
    () => (keychipsQuery.data?.keychips ?? []).map(formatKeychip),
    [keychipsQuery.data],
  )
  // Never fill in a made-up keychip: a wrong id just fails at ALL.Net auth.
  const defaultKeychip = keychips[0] || user?.keychip || ''

  const allocateMutation = useMutation({
    // Append-only (v2 allocate deletes every existing keychip).
    mutationFn: () =>
      apiSdx<{ keychipId: string }>('/api/sdx/keychip/generate', { method: 'POST' }),
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ['settings', 'keychips'] })
      toast.success(`${bi('已生成', 'Generated')}: ${formatKeychip(res.keychipId)}`)
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : bi('分配失败', 'Allocation failed')),
  })

  const [server, setServer] = useState(servers[0]?.value ?? '')
  const [keychip, setKeychip] = useState('')
  const [copied, setCopied] = useState(false)

  const activeKeychip = keychip || defaultKeychip

  const iniContent = useMemo(
    () =>
      [
        '[dns]',
        `default=${server}`,
        '',
        '[keychip]',
        'subnet=192.168.0.0',
        activeKeychip ? `id=${formatKeychip(activeKeychip)}` : `; id=${bi('（先在上方分配 Keychip）', '(allocate a keychip above first)')}`,
        '',
        '[aime]',
        'enable=1',
      ].join('\n'),
    [server, activeKeychip, bi],
  )

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(iniContent)
      setCopied(true)
      toast.success(t('common.copied'))
      setTimeout(() => setCopied(false), 1800)
    } catch {
      toast.error(bi('复制失败', 'Copy failed'))
    }
  }

  const handleDownload = () => {
    const blob = new Blob([iniContent + '\n'], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'segatools.ini'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4 max-w-3xl">
      <PageHeader
        title="segatools.ini"
        badge={
          <Badge tone="neutral" mono>
            ALL.Net
          </Badge>
        }
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleDownload}>
              <Download className="h-3.5 w-3.5" />
              {bi('下载', 'Download')}
            </Button>
            <Button variant="primary" size="sm" onClick={() => void handleCopy()}>
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? t('common.copied') : t('common.copy')}
            </Button>
          </div>
        }
      />

      <p className="text-sm text-fg-muted">
        {bi(
          '把下面的内容合并进游戏目录里的 segatools.ini（覆盖同名的 [dns] / [keychip] 段），然后重启游戏。',
          'Merge the lines below into segatools.ini in your game folder (replacing the existing [dns] / [keychip] sections), then restart the game.',
        )}
      </p>

      {isAuthenticated && keychipsQuery.isSuccess && keychips.length === 0 && !user?.keychip ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/40 bg-warning-subtle/40 px-4 py-3">
          <div className="flex items-start gap-2.5 text-xs">
            <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            <div>
              <div className="font-medium text-fg">{bi('你还没有 Keychip', "You don't have a keychip yet")}</div>
              <div className="text-fg-muted">
                {bi('机台需要一个 Keychip ID 才能通过 ALL.Net 认证。', 'The cabinet needs a keychip ID to pass ALL.Net authentication.')}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/settings/keychips">
              <Button variant="ghost" size="sm">
                {bi('手动添加', 'Add manually')}
              </Button>
            </Link>
            <Button variant="primary" size="sm" loading={allocateMutation.isPending} onClick={() => allocateMutation.mutate()}>
              {bi('分配一个', 'Allocate one')}
            </Button>
          </div>
        </div>
      ) : null}
      {!isAuthenticated ? (
        <div className="rounded-lg border border-border bg-surface-subtle/50 px-4 py-3 text-xs text-fg-muted">
          <Link to="/login?redirect=%2Fsetup" className="text-accent hover:underline">
            {t('auth.signIn')}
          </Link>{' '}
          {bi('后可以直接使用你账号下的 Keychip。', 'to use the keychips on your account.')}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label={bi('服务器地址', 'Server')} htmlFor="setup-server">
          <Select
            id="setup-server"
            value={server}
            onChange={(e) => setServer(e.target.value)}
            options={servers}
          />
        </Field>

        <Field label="Keychip ID" htmlFor="setup-keychip">
          {keychips.length > 0 ? (
            <Select
              id="setup-keychip"
              value={activeKeychip}
              onChange={(e) => setKeychip(e.target.value)}
              options={keychips.map((k) => ({ value: k, label: k }))}
            />
          ) : (
            <Input
              id="setup-keychip"
              className="font-mono"
              value={activeKeychip}
              onChange={(e) => setKeychip(e.target.value)}
              placeholder={siteConfig.connection?.sampleKeychip || 'A63E-01A88888888'}
            />
          )}
        </Field>
      </div>

      <div className="rounded-lg border border-border bg-surface overflow-hidden">
        <div className="flex items-center justify-between px-3.5 py-2 border-b border-border bg-surface-subtle/60">
          <div className="flex items-center gap-2 text-xs font-mono text-fg-muted">
            <Terminal className="h-3.5 w-3.5 text-fg-subtle" />
            <span>segatools.ini</span>
          </div>
          <Button variant="ghost" size="xs" onClick={() => void handleCopy()}>
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            {copied ? t('common.copied') : t('common.copy')}
          </Button>
        </div>
        <pre className="p-4 text-xs font-mono leading-relaxed text-fg overflow-x-auto select-all">
          {iniContent}
        </pre>
      </div>
    </div>
  )
}
