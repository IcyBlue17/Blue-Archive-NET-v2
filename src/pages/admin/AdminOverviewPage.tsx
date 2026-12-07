import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Activity,
  AlertTriangle,
  Building2,
  Cpu,
  CreditCard,
  Database,
  Radio,
  Receipt,
  RefreshCw,
  RotateCw,
  ShieldAlert,
  Users,
} from 'lucide-react'
import { apiSdx } from '@/api/client'
import type { SdxDashboardResp } from '@/api/types'
import { API_HOST } from '@/lib/config'
import { useI18n } from '@/lib/i18n'
import { fmtDuration, fmtNumber, fmtRelative } from '@/lib/format'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  PageSkeleton,
  SectionHeader,
  Stat,
  StatGrid,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from '@/components/ui'
import { DangerConfirm } from './_shared'

export function AdminOverviewPage() {
  const { bi, t, locale } = useI18n()
  const qc = useQueryClient()
  const [reloadOpen, setReloadOpen] = useState(false)

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: () => apiSdx<SdxDashboardResp>('/api/sdx/admin/dashboard'),
    refetchInterval: 30_000,
  })

  if (isLoading) return <PageSkeleton />
  if (!data) {
    return <EmptyState title={t('common.error')} action={<Button onClick={() => void refetch()}>{t('common.refresh')}</Button>} />
  }

  const pool = data.database.pool
  const counts = data.counts ?? {}

  const apiRows = data.games.flatMap((g) => {
    if (g.apis && g.apis.length > 0) {
      return g.apis.map((a) => ({
        module: g.module,
        api: a.api,
        calls: a.calls,
        errors: a.errors,
        p50: a.p50_ms,
        p99: a.p99_ms,
      }))
    }
    return [
      {
        module: g.module,
        api: bi('（全部接口）', '(all endpoints)'),
        calls: g.calls ?? 0,
        errors: g.errors ?? 0,
        p50: undefined,
        p99: undefined,
      },
    ]
  })

  return (
    <div className="space-y-4">
      <PageHeader
        title={bi('管理总览', 'Admin Overview')}
        badge={
          <Badge tone={data.database.healthy ? 'success' : 'danger'}>
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            {data.service.name} {data.database.healthy ? bi('正常', 'Healthy') : bi('异常', 'Degraded')}
          </Badge>
        }
        actions={
          <>
            <Button size="sm" variant="outline" loading={isFetching} onClick={() => void refetch()}>
              <RefreshCw className="h-3.5 w-3.5" />
              {t('common.refresh')}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setReloadOpen(true)}>
              <RotateCw className="h-3.5 w-3.5" />
              {bi('重载配置', 'Reload Config')}
            </Button>
          </>
        }
      />

      {/* Key Counts */}
      <StatGrid className="sm:grid-cols-3 lg:grid-cols-6">
        <Stat label={t('admin.users')} value={fmtNumber(counts.users)} icon={<Users className="h-3.5 w-3.5" />} />
        <Stat label={t('admin.cards')} value={fmtNumber(counts.cards)} icon={<CreditCard className="h-3.5 w-3.5" />} />
        <Stat label={t('admin.sessions')} value={fmtNumber(counts.sessionsTotal ?? counts.sessions)} icon={<Radio className="h-3.5 w-3.5" />} />
        <Stat label={bi('机厅', 'Arcades')} value={fmtNumber(counts.arcades)} icon={<Building2 className="h-3.5 w-3.5" />} />
        <Stat
          label={bi('待审核', 'Pending Mod')}
          value={fmtNumber(counts.openModerationItems ?? counts.pendingModeration)}
          icon={<ShieldAlert className="h-3.5 w-3.5" />}
        />
        <Link to="/admin/billing" className="block">
          <Stat
            className="h-full transition-colors hover:border-border-strong"
            label={bi('本月计费游玩', 'Billed plays (month)')}
            value={fmtNumber(counts.billingMonthPlays)}
            meta={bi(`${fmtNumber(counts.billingTrackedCabinets)} 台机台`, `${fmtNumber(counts.billingTrackedCabinets)} cabinets`)}
            icon={<Receipt className="h-3.5 w-3.5" />}
          />
        </Link>
      </StatGrid>

      {/* Service & Database Pool */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="space-y-3">
          <SectionHeader
            title={bi('服务状态', 'Service Runtime')}
            meta={data.service.goVersion}
            action={<Cpu className="h-3.5 w-3.5 text-fg-subtle" />}
          />
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-md bg-surface-subtle/60 px-3 py-2">
              <dt className="text-fg-subtle">{bi('运行时长', 'Uptime')}</dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-fg">
                {fmtDuration(data.service.uptimeSeconds)}
              </dd>
            </div>
            <div className="rounded-md bg-surface-subtle/60 px-3 py-2">
              <dt className="text-fg-subtle">Goroutines</dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-fg">
                {fmtNumber(data.service.goroutines)}
              </dd>
            </div>
            <div className="rounded-md bg-surface-subtle/60 px-3 py-2">
              <dt className="text-fg-subtle">{bi('启动时间', 'Started')}</dt>
              <dd className="mt-0.5 font-mono text-xs text-fg-muted truncate">
                {fmtRelative(data.service.startedAt, locale)}
              </dd>
            </div>
            <div className="rounded-md bg-surface-subtle/60 px-3 py-2">
              <dt className="text-fg-subtle">Metrics</dt>
              <dd className="mt-0.5 font-mono text-xs truncate">
                {data.metricsPath ? (
                  <a
                    href={`${API_HOST}${data.metricsPath}`}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="text-accent hover:underline"
                    title={bi('Prometheus 指标（需要服务端允许访问）', 'Prometheus metrics (server must allow access)')}
                  >
                    {data.metricsPath}
                  </a>
                ) : (
                  <span className="text-fg-subtle">—</span>
                )}
              </dd>
            </div>
          </dl>
        </Card>

        <Card className="space-y-3">
          <SectionHeader
            title={bi('数据库连接池', 'Database Pool')}
            meta={pool ? `${pool.inUse}/${pool.maxOpenConnections} in-use` : undefined}
            action={<Database className="h-3.5 w-3.5 text-fg-subtle" />}
          />
          {pool ? (
            <dl className="grid grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-md bg-surface-subtle/60 px-3 py-2">
                <dt className="text-fg-subtle">{bi('已打开', 'Open')}</dt>
                <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                  {pool.openConnections} / {pool.maxOpenConnections}
                </dd>
              </div>
              <div className="rounded-md bg-surface-subtle/60 px-3 py-2">
                <dt className="text-fg-subtle">{bi('使用中 / 空闲', 'In Use / Idle')}</dt>
                <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                  {pool.inUse} / {pool.idle}
                </dd>
              </div>
              <div className="rounded-md bg-surface-subtle/60 px-3 py-2">
                <dt className="text-fg-subtle">{bi('等待次数', 'Wait')}</dt>
                <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                  {pool.waitCount} ({pool.waitDurationMs}ms)
                </dd>
              </div>
            </dl>
          ) : (
            <div className="text-xs text-fg-subtle">{t('common.empty')}</div>
          )}
        </Card>
      </div>

      {/* Game Module Latency */}
      <div className="space-y-2.5">
        <SectionHeader
          title={bi('游戏模块调用与延迟', 'Game Module Calls & Latency')}
          meta={`${data.games.length} ${bi('个模块', 'modules')}`}
          action={<Activity className="h-3.5 w-3.5 text-fg-subtle" />}
        />
        <Table>
          <TableHead>
            <TableRow>
              <TableHeader>{bi('模块', 'Module')}</TableHeader>
              <TableHeader>API</TableHeader>
              <TableHeader className="text-right">{bi('调用数', 'Calls')}</TableHeader>
              <TableHeader className="text-right">{bi('错误', 'Errors')}</TableHeader>
              <TableHeader className="text-right">p50</TableHeader>
              <TableHeader className="text-right">p99</TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {apiRows.map((row, idx) => (
              <TableRow key={`${row.module}-${row.api}-${idx}`}>
                <TableCell>
                  <Badge tone="neutral" mono>
                    {row.module}
                  </Badge>
                </TableCell>
                <TableCell className="font-mono text-xs text-fg-muted">{row.api}</TableCell>
                <TableCell className="text-right font-mono text-xs tabular-nums">{fmtNumber(row.calls)}</TableCell>
                <TableCell className="text-right font-mono text-xs tabular-nums">
                  {row.errors > 0 ? (
                    <Badge tone="danger" mono>
                      {row.errors}
                    </Badge>
                  ) : (
                    <span className="text-fg-subtle">0</span>
                  )}
                </TableCell>
                <TableCell className="text-right font-mono text-xs tabular-nums text-fg-muted">
                  {row.p50 != null ? `${row.p50}ms` : '—'}
                </TableCell>
                <TableCell className="text-right font-mono text-xs tabular-nums text-fg-muted">
                  {row.p99 != null ? `${row.p99}ms` : '—'}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Recent Errors & Recent Audit */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2.5">
          <SectionHeader
            title={bi('近期错误', 'Recent Errors')}
            meta={data.recentErrors.length}
            action={<AlertTriangle className="h-3.5 w-3.5 text-fg-subtle" />}
          />
          {data.recentErrors.length === 0 ? (
            <EmptyState title={bi('无错误记录', 'No recent errors')} />
          ) : (
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeader>{bi('模块', 'Module')}</TableHeader>
                  <TableHeader>API</TableHeader>
                  <TableHeader className="text-right">{bi('错误', 'Err')}</TableHeader>
                  <TableHeader className="text-right">p99</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.recentErrors.map((e, i) => (
                  <TableRow key={`${e.module}-${e.api}-${i}`}>
                    <TableCell>
                      <Badge tone="neutral" mono>
                        {e.module}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs">{e.api ?? '—'}</TableCell>
                    <TableCell className="text-right">
                      <Badge tone="danger" mono>
                        {e.errors}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums text-fg-muted">
                      {e.p99Ms != null ? `${e.p99Ms}ms` : '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>

        <div className="space-y-2.5">
          <SectionHeader
            title={bi('最近审计', 'Recent Audit')}
            action={
              <Link to="/admin/audit" className="text-xs font-medium text-fg-muted hover:text-fg">
                {bi('查看全部 →', 'View all →')}
              </Link>
            }
          />
          {data.recentAudit.length === 0 ? (
            <EmptyState title={t('common.empty')} />
          ) : (
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeader>{bi('操作者', 'Actor')}</TableHeader>
                  <TableHeader>{bi('动作', 'Action')}</TableHeader>
                  <TableHeader>{bi('目标', 'Target')}</TableHeader>
                  <TableHeader className="text-right">{bi('时间', 'Time')}</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.recentAudit.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="text-xs font-medium">{a.actorName}</TableCell>
                    <TableCell>
                      <Badge tone="neutral" mono>
                        {a.action}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-fg-muted">
                      {a.targetType}:{a.targetId}
                    </TableCell>
                    <TableCell className="text-right text-xs text-fg-subtle whitespace-nowrap">
                      {fmtRelative(a.createdAt, locale)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </div>

      <DangerConfirm
        open={reloadOpen}
        onClose={() => setReloadOpen(false)}
        title={bi('重载服务配置', 'Reload Server Config')}
        action="config.reload"
        target="sorutodx"
        danger={false}
        requireReason={false}
        confirmLabel={bi('重载', 'Reload')}
        onExecute={async ({ reason }) => {
          const res = await apiSdx<{ status: string; reloadedAt: string }>('/api/sdx/admin/config/reload', {
            method: 'POST',
            reason: reason || undefined,
            body: { reason: reason || undefined },
          })
          toast.success(bi(`配置已重载 (${res.status})`, `Config reloaded (${res.status})`, `設定を再読み込みしました（${res.status}）`))
          void qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] })
        }}
      />
    </div>
  )
}
