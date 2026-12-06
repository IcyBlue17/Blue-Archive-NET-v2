import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Check, Copy, Download, Terminal } from 'lucide-react'
import { apiV2 } from '@/api/client'
import { siteConfig } from '@/lib/config'
import { useAuth } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { Badge, Button, Field, Input, PageHeader, Select, toast } from '@/components/ui'

export function SetupPage() {
  const { bi, t } = useI18n()
  const { isAuthenticated, user } = useAuth()

  const keychipsQuery = useQuery({
    queryKey: ['settings', 'keychips'],
    queryFn: () => apiV2<{ keychips?: string[] }>('/api/v2/user/keychip'),
    enabled: isAuthenticated,
  })

  const servers = useMemo(() => {
    const list: Array<{ value: string; label: string }> = []
    if (siteConfig.connection?.primary) {
      list.push({ value: siteConfig.connection.primary, label: `Primary · ${siteConfig.connection.primary}` })
    }
    if (siteConfig.connection?.accel) {
      list.push({ value: siteConfig.connection.accel, label: `Accel · ${siteConfig.connection.accel}` })
    }
    if (list.length === 0) {
      list.push({ value: 'aqua.example.com', label: 'aqua.example.com' })
    }
    return list
  }, [])

  const keychips = keychipsQuery.data?.keychips ?? []
  const defaultKeychip = keychips[0] || user?.keychip || siteConfig.connection?.sampleKeychip || 'A63E-01A88888888'

  const [server, setServer] = useState(servers[0].value)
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
        `id=${activeKeychip}`,
        '',
        '[aime]',
        'enable=1',
      ].join('\n'),
    [server, activeKeychip],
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
    <div className="space-y-6 max-w-3xl">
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
              placeholder="A63E-01A88888888"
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
