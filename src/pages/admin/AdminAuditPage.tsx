import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Eye, RefreshCw, Search } from 'lucide-react'
import { apiSdx } from '@/api/client'
import type { PaginatedResp, SdxAuditItem } from '@/api/types'
import { useI18n } from '@/lib/i18n'
import { fmtDateTime } from '@/lib/format'
import {
  Badge,
  Button,
  Dialog,
  EmptyState,
  Input,
  PageHeader,
  Pagination,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
} from '@/components/ui'

export function AdminAuditPage() {
  const { bi, t } = useI18n()
  const [actor, setActor] = useState('')
  const [action, setAction] = useState('')
  const [targetType, setTargetType] = useState('')
  const [targetId, setTargetId] = useState('')
  const [page, setPage] = useState(0)
  const [inspect, setInspect] = useState<SdxAuditItem | null>(null)

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['admin', 'audit', actor, action, targetType, targetId, page],
    queryFn: () =>
      apiSdx<PaginatedResp<SdxAuditItem>>('/api/sdx/admin/audit', {
        query: {
          actor: actor.trim() || undefined,
          action: action.trim() || undefined,
          targetType: targetType.trim() || undefined,
          targetId: targetId.trim() || undefined,
          page,
          size: 20,
        },
      }),
  })

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('admin.audit')}
        badge={data ? <Badge mono>{data.total}</Badge> : undefined}
        actions={
          <Button size="sm" variant="outline" loading={isFetching} onClick={() => void refetch()}>
            <RefreshCw className="h-3.5 w-3.5" />
            {t('common.refresh')}
          </Button>
        }
      />

      {/* Compact Filter Bar */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Input
          leadingIcon={<Search className="h-3.5 w-3.5" />}
          placeholder={bi('操作者', 'Actor')}
          value={actor}
          onChange={(e) => {
            setActor(e.target.value)
            setPage(0)
          }}
        />
        <Input
          placeholder={bi('动作 (如 user.ban)', 'Action (e.g. user.ban)')}
          value={action}
          onChange={(e) => {
            setAction(e.target.value)
            setPage(0)
          }}
        />
        <Input
          placeholder={bi('目标类型', 'Target type')}
          value={targetType}
          onChange={(e) => {
            setTargetType(e.target.value)
            setPage(0)
          }}
        />
        <Input
          placeholder={bi('目标 ID', 'Target ID')}
          value={targetId}
          onChange={(e) => {
            setTargetId(e.target.value)
            setPage(0)
          }}
        />
      </div>

      {isLoading ? (
        <TableSkeleton rows={8} cols={6} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState title={t('common.empty')} />
      ) : (
        <>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeader>ID</TableHeader>
                <TableHeader>{bi('时间', 'Time')}</TableHeader>
                <TableHeader>{bi('操作者', 'Actor')}</TableHeader>
                <TableHeader>{bi('动作', 'Action')}</TableHeader>
                <TableHeader>{bi('目标', 'Target')}</TableHeader>
                <TableHeader>{t('common.reason')}</TableHeader>
                <TableHeader>IP</TableHeader>
                <TableHeader className="text-right">{t('common.actions')}</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-mono text-xs text-fg-subtle">#{item.id}</TableCell>
                  <TableCell className="font-mono text-xs text-fg-muted whitespace-nowrap">
                    {fmtDateTime(item.createdAt)}
                  </TableCell>
                  <TableCell className="text-xs font-medium">{item.actorName}</TableCell>
                  <TableCell>
                    <Badge tone="neutral" mono>
                      {item.action}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-fg-muted">
                    {item.targetType}:{item.targetId}
                  </TableCell>
                  <TableCell className="text-xs text-fg-muted max-w-[220px] truncate">
                    {item.reason || '—'}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-fg-subtle">{item.ip || '—'}</TableCell>
                  <TableCell className="text-right">
                    <Button size="xs" variant="ghost" onClick={() => setInspect(item)}>
                      <Eye className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPageChange={setPage} />
        </>
      )}

      <Dialog
        open={Boolean(inspect)}
        onClose={() => setInspect(null)}
        title={inspect ? `Audit #${inspect.id} · ${inspect.action}` : ''}
        size="lg"
      >
        {inspect ? (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2 rounded-md bg-surface-subtle/60 p-3">
              <div>
                <span className="text-fg-subtle">{bi('操作者', 'Actor')}: </span>
                <span className="font-medium">
                  {inspect.actorName} (#{inspect.actorAuId})
                </span>
              </div>
              <div>
                <span className="text-fg-subtle">{bi('时间', 'Time')}: </span>
                <span className="font-mono">{fmtDateTime(inspect.createdAt)}</span>
              </div>
              <div>
                <span className="text-fg-subtle">{bi('目标', 'Target')}: </span>
                <span className="font-mono">
                  {inspect.targetType}:{inspect.targetId}
                </span>
              </div>
              <div>
                <span className="text-fg-subtle">IP: </span>
                <span className="font-mono">{inspect.ip || '—'}</span>
              </div>
            </div>
            {inspect.reason ? (
              <div>
                <div className="text-fg-subtle mb-1">{t('common.reason')}</div>
                <div className="rounded-md border border-border bg-surface-subtle/40 px-3 py-2">{inspect.reason}</div>
              </div>
            ) : null}
            {inspect.before !== undefined ? (
              <div>
                <div className="text-fg-subtle mb-1">Before</div>
                <pre className="rounded-md border border-border bg-surface-subtle/40 p-2.5 font-mono text-[11px] overflow-x-auto">
                  {JSON.stringify(inspect.before, null, 2)}
                </pre>
              </div>
            ) : null}
            {inspect.after !== undefined ? (
              <div>
                <div className="text-fg-subtle mb-1">After</div>
                <pre className="rounded-md border border-border bg-surface-subtle/40 p-2.5 font-mono text-[11px] overflow-x-auto">
                  {JSON.stringify(inspect.after, null, 2)}
                </pre>
              </div>
            ) : null}
          </div>
        ) : null}
      </Dialog>
    </div>
  )
}
