import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ArrowsClockwise, Database, Pulse, ShieldCheck } from '@phosphor-icons/react'
import { Alert, Badge, Button, DataTable, Select, SkeletonBox, StatCard, Text } from '@/components/ui'
import type { ColumnDef } from '@/components/ui'
import { useAppTexts } from '@/content/texts'
import { useAdmin } from '@/hooks/useAdmin'
import { AdminSection } from '@/features/admin/components/AdminSection'
import * as sdxAdmin from '@/features/admin/api/sdxAdmin'
import type { SdxDashboardResp } from '@/features/admin/api/sdxAdmin'
import { formatDateTime } from '@/lib/datetime'
import { useI18n } from '@/lib/i18n'
import { qk } from '@/lib/query'

type TelemetryRow = {
  id: string
  module: string
  api: string
  calls: number
  errors: number
  p50: number | null
  p99: number | null
}

function formatUptime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  if (d > 0) return `${d}d ${h}h ${m}m`
  if (h > 0) return `${h}h ${m}m`
  return `${m}m ${s % 60}s`
}

function flattenTelemetry(games: SdxDashboardResp['games']): TelemetryRow[] {
  const rows: TelemetryRow[] = []
  for (const g of games ?? []) {
    if (g.apis && g.apis.length > 0) {
      for (const a of g.apis) {
        rows.push({
          id: `${g.module}:${a.api}`,
          module: g.module,
          api: a.api,
          calls: a.calls ?? 0,
          errors: a.errors ?? 0,
          p50: a.p50_ms ?? null,
          p99: a.p99_ms ?? null,
        })
      }
    } else {
      rows.push({
        id: `${g.module}:*`,
        module: g.module,
        api: '—',
        calls: g.calls ?? 0,
        errors: g.errors ?? 0,
        p50: null,
        p99: null,
      })
    }
  }
  rows.sort((a, b) => b.calls - a.calls || b.errors - a.errors)
  return rows
}

export function AdminOverviewPage() {
  const texts = useAppTexts()
  const { locale } = useI18n()
  const loc = locale === 'en' ? 'en' : 'zh'
  const { isSdxAdmin, hasPerm, username, role } = useAdmin()
  const d = texts.sdx.adminOps.dashboard
  const showSdxDashboard = isSdxAdmin && hasPerm('system.read')

  const [moduleFilter, setModuleFilter] = useState<string>('all')

  const dashQuery = useQuery({
    queryKey: qk.sdxDashboard,
    queryFn: () => sdxAdmin.getDashboard(),
    enabled: showSdxDashboard,
    refetchInterval: 30_000,
    retry: 1,
  })

  const telemetryRows = useMemo(
    () => flattenTelemetry(dashQuery.data?.games ?? []),
    [dashQuery.data?.games],
  )

  const moduleOptions = useMemo(() => {
    const mods = Array.from(new Set(telemetryRows.map((r) => r.module))).sort()
    return [
      { value: 'all', label: texts.sdx.adminOps.sessions.allGames },
      ...mods.map((m) => ({ value: m, label: m.toUpperCase() })),
    ]
  }, [telemetryRows, texts.sdx.adminOps.sessions.allGames])

  const filteredTelemetry = useMemo(
    () => (moduleFilter === 'all' ? telemetryRows : telemetryRows.filter((r) => r.module === moduleFilter)),
    [telemetryRows, moduleFilter],
  )

  if (!showSdxDashboard) {
    return (
      <div className="flex flex-col gap-4">
        <AdminSection title={texts.admin.overviewTitle} bodyClassName="flex flex-col gap-2">
          <Text tone="strong" className="text-sm font-medium">
            {texts.admin.loggedInAs(username ?? '')}
          </Text>
          <Text className="text-sm">{texts.admin.overviewHint}</Text>
        </AdminSection>
      </div>
    )
  }

  const data = dashQuery.data
  const pool = data?.database.pool
  const poolPct = pool && pool.maxOpenConnections > 0
    ? Math.min(100, Math.round((pool.inUse / pool.maxOpenConnections) * 100))
    : 0

  const countLabels: Record<string, string> = {
    pendingModeration: d.openItems,
    openItems: d.openItems,
    openAppeals: d.openAppeals,
    activeSanctions: d.activeSanctions,
    onlineSessions: d.onlineSessions,
    onlineMachines: d.onlineMachines,
    pendingAppeals: d.openAppeals,
  }

  const countEntries = Object.entries(data?.counts ?? {})
  const pendingCount = data?.counts.pendingModeration ?? data?.counts.openItems ?? 0
  const openAppeals = data?.counts.openAppeals ?? data?.counts.pendingAppeals ?? 0
  const activeSanctions = data?.counts.activeSanctions ?? 0
  const onlineSessions = data?.counts.onlineSessions ?? data?.counts.sessions ?? 0
  const onlineMachines = data?.counts.onlineMachines ?? data?.counts.machines ?? 0

  const metricColumns: ColumnDef<TelemetryRow>[] = [
    {
      title: d.module,
      key: 'module',
      render: (_, r) => <Badge tone="neutral">{r.module}</Badge>,
    },
    {
      title: d.api,
      key: 'api',
      render: (_, r) => <span className="font-mono text-xs text-app-strong">{r.api}</span>,
    },
    {
      title: d.calls,
      key: 'calls',
      align: 'end',
      render: (_, r) => <span className="tabular-nums">{r.calls.toLocaleString()}</span>,
    },
    {
      title: d.errors,
      key: 'errors',
      align: 'end',
      render: (_, r) => (
        <span className={r.errors > 0 ? 'tabular-nums font-semibold text-app-danger' : 'tabular-nums text-app-subtle'}>
          {r.errors.toLocaleString()}
        </span>
      ),
    },
    {
      title: d.p50,
      key: 'p50',
      align: 'end',
      render: (_, r) => <span className="tabular-nums">{r.p50 != null ? r.p50.toFixed(1) : '—'}</span>,
    },
    {
      title: d.p99,
      key: 'p99',
      align: 'end',
      render: (_, r) => <span className="tabular-nums">{r.p99 != null ? r.p99.toFixed(1) : '—'}</span>,
    },
  ]

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Text tone="strong" className="text-sm font-medium">
            {texts.admin.loggedInAs(username ?? '')}
          </Text>
          {role ? <Badge tone="accent">{texts.sdx.adminOps.roleLabel}: {role}</Badge> : null}
          {data?.service.name ? <Badge tone="neutral">{data.service.name}</Badge> : null}
        </div>
        <Button
          size="sm"
          variant="outline"
          loading={dashQuery.isFetching}
          icon={<ArrowsClockwise className="size-3.5" />}
          onClick={() => void dashQuery.refetch()}
        >
          {texts.sdx.common.refresh}
        </Button>
      </div>

      {dashQuery.error ? (
        <Alert
          tone="danger"
          title={texts.common.loadingFailed}
          description={dashQuery.error instanceof Error ? dashQuery.error.message : texts.common.error}
        />
      ) : null}

      {dashQuery.isLoading && !data ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <SkeletonBox className="h-24" />
          <SkeletonBox className="h-24" />
          <SkeletonBox className="h-24" />
          <SkeletonBox className="h-24" />
        </div>
      ) : data ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label={d.uptime}
              value={formatUptime(data.service.uptimeSeconds)}
              hint={`${data.service.goVersion} · ${data.service.goroutines} ${d.goroutines}`}
              icon={<Pulse className="size-4" />}
              tone="accent"
            />
            <StatCard
              label={d.dbHealthy}
              value={data.database.healthy ? d.healthy : d.unhealthy}
              hint={pool ? `${d.inUse} ${pool.inUse}/${pool.maxOpenConnections} · ${d.idle} ${pool.idle}` : undefined}
              icon={<Database className="size-4" />}
              tone={data.database.healthy ? 'success' : 'danger'}
            />
            <StatCard
              label={d.onlineSessions}
              value={onlineSessions.toLocaleString()}
              hint={`${d.onlineMachines}: ${onlineMachines.toLocaleString()}`}
              tone="accent"
            />
            <StatCard
              label={d.openItems}
              value={pendingCount.toLocaleString()}
              hint={`${d.openAppeals}: ${openAppeals} · ${d.activeSanctions}: ${activeSanctions}`}
              icon={<ShieldCheck className="size-4" />}
              tone={pendingCount > 0 || openAppeals > 0 ? 'warning' : 'default'}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <AdminSection title={d.poolUsage} bodyClassName="flex flex-col gap-3">
              {pool ? (
                <>
                  <div className="flex items-center justify-between text-xs text-app-subtle">
                    <span>
                      {d.inUse} <strong className="text-app-strong tabular-nums">{pool.inUse}</strong> / {pool.maxOpenConnections}
                    </span>
                    <span className="tabular-nums">{poolPct}%</span>
                  </div>
                  <div className="bg-app-recessed h-2 w-full overflow-hidden rounded-full">
                    <div
                      className="bg-app-brand h-full transition-all duration-300"
                      style={{ width: `${poolPct}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                    <div className="border-app-line bg-app-recessed/50 rounded-md border px-2.5 py-2">
                      <div className="text-app-subtle">{d.inUse}</div>
                      <div className="text-app-strong mt-0.5 font-mono text-sm tabular-nums">{pool.inUse}</div>
                    </div>
                    <div className="border-app-line bg-app-recessed/50 rounded-md border px-2.5 py-2">
                      <div className="text-app-subtle">{d.idle}</div>
                      <div className="text-app-strong mt-0.5 font-mono text-sm tabular-nums">{pool.idle}</div>
                    </div>
                    <div className="border-app-line bg-app-recessed/50 rounded-md border px-2.5 py-2">
                      <div className="text-app-subtle">{d.waitCount}</div>
                      <div className="text-app-strong mt-0.5 font-mono text-sm tabular-nums">{pool.waitCount}</div>
                    </div>
                    <div className="border-app-line bg-app-recessed/50 rounded-md border px-2.5 py-2">
                      <div className="text-app-subtle">wait (ms)</div>
                      <div className="text-app-strong mt-0.5 font-mono text-sm tabular-nums">{pool.waitDurationMs}</div>
                    </div>
                  </div>
                </>
              ) : (
                <Text className="text-xs text-app-subtle">{texts.common.empty}</Text>
              )}
            </AdminSection>

            <AdminSection title={texts.admin.overviewTitle} bodyClassName="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {countEntries.length === 0 ? (
                <Text className="text-xs text-app-subtle">{texts.common.empty}</Text>
              ) : (
                countEntries.map(([key, val]) => (
                  <div key={key} className="border-app-line bg-app-recessed/40 rounded-md border px-3 py-2">
                    <div className="truncate text-xs text-app-subtle">{countLabels[key] ?? key}</div>
                    <div className="text-app-strong mt-0.5 font-mono text-base font-semibold tabular-nums">
                      {Number(val ?? 0).toLocaleString()}
                    </div>
                  </div>
                ))
              )}
            </AdminSection>
          </div>

          <AdminSection
            title={
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>{d.gameMetrics}</span>
                <Select
                  size="sm"
                  className="w-44"
                  value={moduleFilter}
                  options={moduleOptions}
                  onChange={(v) => setModuleFilter(v)}
                />
              </div>
            }
          >
            <DataTable<TelemetryRow>
              rowKey={(r) => r.id}
              dataSource={filteredTelemetry}
              columns={metricColumns}
              emptyText={texts.common.empty}
            />
          </AdminSection>

          <div className="grid gap-4 lg:grid-cols-2">
            <AdminSection title={d.recentErrors}>
              <DataTable<SdxDashboardResp['recentErrors'][number]>
                rowKey={(r, i) => `${r.module}:${r.api ?? ''}:${i}`}
                dataSource={data.recentErrors ?? []}
                emptyText={texts.common.empty}
                columns={[
                  { title: d.module, key: 'module', render: (_, r) => <Badge tone="neutral">{r.module}</Badge> },
                  { title: d.api, key: 'api', render: (_, r) => <span className="font-mono text-xs">{r.api ?? '—'}</span> },
                  {
                    title: d.errors,
                    key: 'errors',
                    align: 'end',
                    render: (_, r) => <span className="tabular-nums font-semibold text-app-danger">{r.errors}</span>,
                  },
                  {
                    title: d.p99,
                    key: 'p99Ms',
                    align: 'end',
                    render: (_, r) => <span className="tabular-nums">{r.p99Ms != null ? r.p99Ms.toFixed(1) : '—'}</span>,
                  },
                ]}
              />
            </AdminSection>

            <AdminSection
              title={
                <div className="flex items-center justify-between gap-2">
                  <span>{d.recentAudit}</span>
                  {hasPerm('audit.read') ? (
                    <Link to="/admin/audit" className="text-app-brand text-xs font-medium hover:underline">
                      {texts.sdx.adminTabs.audit}
                    </Link>
                  ) : null}
                </div>
              }
            >
              <DataTable<SdxDashboardResp['recentAudit'][number]>
                rowKey={(r) => r.id}
                dataSource={data.recentAudit ?? []}
                emptyText={texts.common.empty}
                columns={[
                  { title: texts.sdx.adminOps.audit.actor, dataIndex: 'actorName', key: 'actorName' },
                  {
                    title: texts.sdx.adminOps.audit.action,
                    key: 'action',
                    render: (_, r) => <span className="font-mono text-xs text-app-strong">{r.action}</span>,
                  },
                  {
                    title: texts.sdx.adminOps.audit.targetId,
                    key: 'target',
                    render: (_, r) => (
                      <span className="font-mono text-xs text-app-subtle">
                        {r.targetType}#{r.targetId}
                      </span>
                    ),
                  },
                  {
                    title: texts.common.time,
                    key: 'createdAt',
                    align: 'end',
                    render: (_, r) => (
                      <span className="whitespace-nowrap text-xs text-app-subtle tabular-nums">
                        {formatDateTime(r.createdAt, loc)}
                      </span>
                    ),
                  },
                ]}
              />
            </AdminSection>
          </div>
        </>
      ) : null}
    </div>
  )
}
