import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ArrowsClockwise, MagnifyingGlass } from '@phosphor-icons/react'
import { Alert, Badge, Button, DataTable, Input, Text } from '@/components/ui'
import type { ColumnDef } from '@/components/ui'
import * as sdxAdmin from '@/features/admin/api/sdxAdmin'
import type { SdxAuditItem } from '@/features/admin/api/sdxAdmin'
import { useAppTexts } from '@/content/texts'
import { formatDateTime } from '@/lib/datetime'
import { useI18n } from '@/lib/i18n'
import { qk } from '@/lib/query'

const PAGE_SIZE = 25

function formatJsonBlock(val: unknown): string {
  if (val == null || val === '') return '—'
  if (typeof val === 'string') return val
  try {
    return JSON.stringify(val, null, 2)
  } catch {
    return String(val)
  }
}

export function AdminAuditLogPage() {
  const texts = useAppTexts()
  const { locale } = useI18n()
  const loc = locale === 'en' ? 'en' : 'zh'
  const aT = texts.sdx.adminOps.audit

  const [actorInput, setActorInput] = useState('')
  const [actionInput, setActionInput] = useState('')
  const [targetTypeInput, setTargetTypeInput] = useState('')
  const [targetIdInput, setTargetIdInput] = useState('')

  const [filters, setFilters] = useState<{
    actor?: string
    action?: string
    targetType?: string
    targetId?: string
  }>({})
  const [page, setPage] = useState(0)

  const queryParams = {
    ...filters,
    page,
    size: PAGE_SIZE,
  }

  const auditQuery = useQuery({
    queryKey: qk.sdxAudit(queryParams),
    queryFn: () => sdxAdmin.listAudit(queryParams),
  })

  function submitFilters(e: React.FormEvent) {
    e.preventDefault()
    setPage(0)
    setFilters({
      actor: actorInput.trim() || undefined,
      action: actionInput.trim() || undefined,
      targetType: targetTypeInput.trim() || undefined,
      targetId: targetIdInput.trim() || undefined,
    })
  }

  function clearFilters() {
    setActorInput('')
    setActionInput('')
    setTargetTypeInput('')
    setTargetIdInput('')
    setFilters({})
    setPage(0)
  }

  const columns: ColumnDef<SdxAuditItem>[] = [
    {
      title: texts.common.id,
      dataIndex: 'id',
      key: 'id',
      width: 72,
      fixed: 'left',
    },
    {
      title: texts.common.time,
      key: 'createdAt',
      render: (_, r) => <span className="whitespace-nowrap text-xs text-app-subtle tabular-nums">{formatDateTime(r.createdAt, loc)}</span>,
    },
    {
      title: aT.actor,
      key: 'actor',
      render: (_, r) => (
        <Link to={`/admin/users/${r.actorAuId}`} className="text-xs font-medium text-app-brand hover:underline">
          {r.actorName || `#${r.actorAuId}`}
        </Link>
      ),
    },
    {
      title: aT.action,
      key: 'action',
      render: (_, r) => <Badge tone="accent">{r.action}</Badge>,
    },
    {
      title: aT.targetType,
      key: 'target',
      render: (_, r) => (
        <span className="font-mono text-xs text-app-strong">
          {r.targetType}#{r.targetId}
        </span>
      ),
    },
    {
      title: aT.reason,
      key: 'reason',
      render: (_, r) => <span className="text-xs text-app-default">{r.reason || '—'}</span>,
    },
    {
      title: aT.ip,
      key: 'ip',
      align: 'end',
      render: (_, r) => <span className="font-mono text-xs text-app-subtle">{r.ip || '—'}</span>,
    },
  ]

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={submitFilters} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <Input value={actorInput} onChange={(e) => setActorInput(e.target.value)} placeholder={aT.actor} />
        <Input value={actionInput} onChange={(e) => setActionInput(e.target.value)} placeholder={aT.action} />
        <Input value={targetTypeInput} onChange={(e) => setTargetTypeInput(e.target.value)} placeholder={aT.targetType} />
        <Input value={targetIdInput} onChange={(e) => setTargetIdInput(e.target.value)} placeholder={aT.targetId} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="primary" icon={<MagnifyingGlass className="size-4" />}>
            {texts.common.search}
          </Button>
          {(filters.actor || filters.action || filters.targetType || filters.targetId) ? (
            <Button type="button" variant="outline" onClick={clearFilters}>
              {texts.common.clear}
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            loading={auditQuery.isFetching}
            icon={<ArrowsClockwise className="size-4" />}
            onClick={() => void auditQuery.refetch()}
          />
        </div>
      </form>

      {auditQuery.error ? (
        <Alert
          tone="danger"
          description={auditQuery.error instanceof Error ? auditQuery.error.message : texts.common.error}
        />
      ) : null}

      <DataTable<SdxAuditItem>
        rowKey={(r) => r.id}
        dataSource={auditQuery.data?.items ?? []}
        columns={columns}
        loading={auditQuery.isLoading}
        emptyText={texts.common.empty}
        serverPagination={
          auditQuery.data
            ? {
                page,
                pageSize: PAGE_SIZE,
                total: auditQuery.data.total,
                onPageChange: setPage,
              }
            : undefined
        }
        expandable={{
          expandedRowRender: (r) => (
            <div className="grid gap-3 py-1 md:grid-cols-2">
              <div className="flex flex-col gap-1">
                <Text tone="strong" className="text-xs font-medium">{aT.before}</Text>
                <pre className="border-app-line bg-app-base max-h-56 overflow-auto rounded-lg border p-2.5 font-mono text-xs">
                  {formatJsonBlock(r.before)}
                </pre>
              </div>
              <div className="flex flex-col gap-1">
                <Text tone="strong" className="text-xs font-medium">{aT.after}</Text>
                <pre className="border-app-line bg-app-base max-h-56 overflow-auto rounded-lg border p-2.5 font-mono text-xs">
                  {formatJsonBlock(r.after)}
                </pre>
              </div>
            </div>
          ),
        }}
      />
    </div>
  )
}
