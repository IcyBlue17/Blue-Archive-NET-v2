import { useMemo, useState, type ReactNode } from 'react'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { AlertTriangle, Cpu, Eye, Gamepad2, RefreshCw, Search } from 'lucide-react'
import { apiSdx } from '@/api/client'
import type {
  SdxBillingChargesResp,
  SdxBillingFleetResp,
  SdxBillingRollupResp,
  SdxBillingSerialResp,
  SdxBillingState,
  SdxDashboardResp,
} from '@/api/types'
import { GAMES } from '@/lib/config'
import { useI18n } from '@/lib/i18n'
import { fmtDateTime, fmtNumber, fmtRelative, formatKeychip } from '@/lib/format'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  Pagination,
  SectionHeader,
  Select,
  Sheet,
  Stat,
  StatGrid,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
} from '@/components/ui'

const GAME_NAME: Record<string, string> = Object.fromEntries(GAMES.map((g) => [g.code, g.name]))

function gameLabel(code: string): string {
  return GAME_NAME[code] ? `${code} · ${GAME_NAME[code]}` : code
}

function ym(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`
}

export function AdminBillingPage() {
  const { bi, t, locale } = useI18n()
  const [q, setQ] = useState('')
  const [gameId, setGameId] = useState('')
  const [page, setPage] = useState(0)
  const [serial, setSerial] = useState<string | null>(null)

  // Only used to tell the admin whether the server is recording billing at all.
  const dash = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: () => apiSdx<SdxDashboardResp>('/api/sdx/admin/dashboard'),
    staleTime: 60_000,
  })

  const rollup = useQuery({
    queryKey: ['admin', 'billing', 'summary', gameId],
    queryFn: () =>
      apiSdx<SdxBillingRollupResp>('/api/sdx/admin/billing/summary', {
        query: { gameId: gameId || undefined },
      }),
  })

  const fleet = useQuery({
    queryKey: ['admin', 'billing', 'fleet', q, gameId, page],
    queryFn: () =>
      apiSdx<SdxBillingFleetResp>('/api/sdx/admin/billing', {
        query: { q: q.trim() || undefined, gameId: gameId || undefined, page, size: 20 },
      }),
  })

  const features = dash.data?.features
  const saveBillingOff = features ? features.billing === false || features.saveBilling === false : false

  // Month rollup: one row per month, one column per game.
  const { months, games, monthTotals } = useMemo(() => {
    const rows = rollup.data?.items ?? []
    const gameSet = new Set<string>()
    const byMonth = new Map<string, Map<string, { cabinets: number; playCount: number }>>()
    for (const r of rows) {
      gameSet.add(r.gameId)
      const key = ym(r.year, r.month)
      if (!byMonth.has(key)) byMonth.set(key, new Map())
      byMonth.get(key)!.set(r.gameId, { cabinets: r.cabinets, playCount: r.playCount })
    }
    const keys = [...byMonth.keys()].sort().reverse()
    const totals = new Map<string, number>()
    for (const k of keys) {
      let sum = 0
      for (const v of byMonth.get(k)!.values()) sum += v.playCount
      totals.set(k, sum)
    }
    return { months: keys.map((k) => [k, byMonth.get(k)!] as const), games: [...gameSet].sort(), monthTotals: totals }
  }, [rollup.data])

  const now = new Date()
  const thisMonth = fleet.data ? ym(fleet.data.year, fleet.data.month) : ym(now.getUTCFullYear(), now.getUTCMonth() + 1)
  const prevDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1))
  const lastMonth = ym(prevDate.getUTCFullYear(), prevDate.getUTCMonth() + 1)

  const gameOptions = [
    { value: '', label: bi('全部游戏', 'All games') },
    ...GAMES.map((g) => ({ value: g.code, label: gameLabel(g.code) })),
  ]

  const refreshAll = () => {
    void fleet.refetch()
    void rollup.refetch()
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={bi('计费 Billing', 'Billing')}
        badge={fleet.data ? <Badge mono>{fleet.data.total}</Badge> : undefined}
        actions={
          <Button size="sm" variant="outline" loading={fleet.isFetching || rollup.isFetching} onClick={refreshAll}>
            <RefreshCw className="h-3.5 w-3.5" />
            {t('common.refresh')}
          </Button>
        }
      />

      {saveBillingOff ? (
        <div className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 px-3 py-2.5 text-xs text-fg">
          <AlertTriangle className="h-4 w-4 shrink-0 text-warning" />
          <div>
            {features?.billing === false
              ? bi(
                  '服务端未开启 Billing（[billing] enabled = false），不会收到计费签到。',
                  'Billing is disabled on the server ([billing] enabled = false); no check-ins are received.',
                )
              : bi(
                  '服务端未开启计费记录（[billing] save_billing = false），新的签到不会写入，这里只显示历史数据。',
                  'Billing bookkeeping is off ([billing] save_billing = false); new check-ins are not stored, only past data is shown.',
                )}
          </div>
        </div>
      ) : null}

      <StatGrid>
        <Stat
          label={bi('本月游玩次数', 'Plays this month')}
          value={fmtNumber(monthTotals.get(thisMonth) ?? 0)}
          meta={thisMonth + ' UTC'}
          icon={<Gamepad2 className="h-3.5 w-3.5" />}
        />
        <Stat
          label={bi('上月游玩次数', 'Plays last month')}
          value={fmtNumber(monthTotals.get(lastMonth) ?? 0)}
          meta={lastMonth}
          icon={<Gamepad2 className="h-3.5 w-3.5" />}
        />
        <Stat
          label={bi('有记录的机台', 'Tracked cabinets')}
          value={fmtNumber(dash.data?.counts?.billingTrackedCabinets ?? fleet.data?.total)}
          icon={<Cpu className="h-3.5 w-3.5" />}
        />
        <Stat
          label={bi('累计游玩次数', 'Plays all time')}
          value={fmtNumber(rollup.data?.totalPlays ?? 0)}
          icon={<Gamepad2 className="h-3.5 w-3.5" />}
        />
      </StatGrid>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_220px]">
        <Input
          leadingIcon={<Search className="h-3.5 w-3.5" />}
          placeholder={bi('搜索 Keychip / 游戏 / 机厅 / IP', 'Search keychip / game / arcade / IP')}
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setPage(0)
          }}
        />
        <Select
          options={gameOptions}
          value={gameId}
          onChange={(e) => {
            setGameId(e.target.value)
            setPage(0)
          }}
        />
      </div>

      <Card className="space-y-3">
        <SectionHeader title={bi('按月统计', 'Monthly plays')} meta={bi('UTC 月份', 'UTC months')} />
        {rollup.isLoading ? (
          <TableSkeleton rows={4} cols={4} />
        ) : rollup.isError ? (
          <EmptyState
            title={t('common.error')}
            description={rollup.error instanceof Error ? rollup.error.message : undefined}
            action={<Button onClick={() => void rollup.refetch()}>{t('common.refresh')}</Button>}
          />
        ) : months.length === 0 ? (
          <EmptyState title={bi('还没有计费记录', 'No billing records yet')} />
        ) : (
          <div className="max-h-80 overflow-y-auto">
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeader>{bi('月份', 'Month')}</TableHeader>
                  {games.map((g) => (
                    <TableHeader key={g} className="text-right">
                      {g}
                    </TableHeader>
                  ))}
                  <TableHeader className="text-right">{bi('合计', 'Total')}</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {months.map(([key, byGame]) => (
                  <TableRow key={key}>
                    <TableCell className="font-mono text-xs">{key}</TableCell>
                    {games.map((g) => {
                      const v = byGame.get(g)
                      return (
                        <TableCell key={g} className="text-right font-mono text-xs tabular-nums">
                          {v ? (
                            <>
                              {fmtNumber(v.playCount)}
                              <span className="ml-1 text-fg-subtle">/ {v.cabinets}{bi('台', ' cab')}</span>
                            </>
                          ) : (
                            <span className="text-fg-subtle">—</span>
                          )}
                        </TableCell>
                      )
                    })}
                    <TableCell className="text-right font-mono text-xs font-semibold tabular-nums">
                      {fmtNumber(monthTotals.get(key) ?? 0)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>

      <div className="space-y-3">
        <SectionHeader title={bi('机台', 'Cabinets')} meta={bi(`本月 = ${thisMonth}`, `This month = ${thisMonth}`)} />
        {fleet.isLoading ? (
          <TableSkeleton rows={8} cols={7} />
        ) : fleet.isError ? (
          <EmptyState
            title={t('common.error')}
            description={fleet.error instanceof Error ? fleet.error.message : undefined}
            action={<Button onClick={() => void fleet.refetch()}>{t('common.refresh')}</Button>}
          />
        ) : !fleet.data || fleet.data.items.length === 0 ? (
          <EmptyState title={bi('没有机台计费记录', 'No cabinet billing records')} />
        ) : (
          <>
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeader>Keychip</TableHeader>
                  <TableHeader>{bi('游戏', 'Game')}</TableHeader>
                  <TableHeader>{bi('机厅', 'Arcade')}</TableHeader>
                  <TableHeader className="text-right">{bi('本月', 'Month')}</TableHeader>
                  <TableHeader className="text-right">{bi('计数 / 上限', 'Count / Limit')}</TableHeader>
                  <TableHeader>{bi('模式', 'Mode')}</TableHeader>
                  <TableHeader>{bi('最近签到', 'Last check-in')}</TableHeader>
                  <TableHeader className="text-right">{t('common.actions')}</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {fleet.data.items.map((it) => (
                  <TableRow key={`${it.serial}:${it.gameId}`}>
                    <TableCell className="font-mono text-xs">{formatKeychip(it.serial)}</TableCell>
                    <TableCell>
                      <Badge tone="neutral" mono>
                        {it.gameId}
                      </Badge>
                      {it.gameVer ? <span className="ml-1.5 font-mono text-[11px] text-fg-subtle">{it.gameVer}</span> : null}
                    </TableCell>
                    <TableCell className="text-xs text-fg-muted max-w-[180px] truncate">
                      {it.arcadeName ? (
                        <>
                          {it.arcadeName}
                          <span className="ml-1 font-mono text-fg-subtle">#{it.arcadeId}</span>
                        </>
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs font-semibold tabular-nums">
                      {fmtNumber(it.monthPlayCount)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums text-fg-muted">
                      {fmtNumber(it.lastPlayCount)} / {fmtNumber(it.lastPlayLimit)}
                    </TableCell>
                    <TableCell>
                      <OperationBadge operationType={it.operationType} creditRate={it.creditRate} />
                    </TableCell>
                    <TableCell className="text-xs text-fg-muted whitespace-nowrap" title={fmtDateTime(it.lastCheckinAt)}>
                      {fmtRelative(it.lastCheckinAt, locale)}
                      {it.lastIp ? <span className="ml-1.5 font-mono text-fg-subtle">{it.lastIp}</span> : null}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="xs" variant="ghost" onClick={() => setSerial(it.serial)}>
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination
              page={fleet.data.page}
              totalPages={fleet.data.totalPages}
              total={fleet.data.total}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      <BillingSerialSheet serial={serial} onClose={() => setSerial(null)} />
    </div>
  )
}

function OperationBadge({ operationType, creditRate }: { operationType?: number; creditRate?: number }) {
  const { bi } = useI18n()
  if (operationType == null) return <span className="text-xs text-fg-subtle">—</span>
  if (operationType === 1) return <Badge tone="success">{bi('免费', 'Free play')}</Badge>
  return (
    <Badge tone="neutral">
      {bi('投币', 'Coin')}
      {creditRate != null ? ` ×${creditRate}` : ''}
    </Badge>
  )
}

function BillingSerialSheet({ serial, onClose }: { serial: string | null; onClose: () => void }) {
  const { bi, locale } = useI18n()
  const open = Boolean(serial)

  const summary = useQuery({
    queryKey: ['admin', 'billing', 'serial', serial],
    queryFn: () => apiSdx<SdxBillingSerialResp>(`/api/sdx/admin/billing/${encodeURIComponent(serial!)}`, { query: { charges: 1 } }),
    enabled: open,
  })

  const charges = useInfiniteQuery({
    queryKey: ['admin', 'billing', 'charges', serial],
    queryFn: ({ pageParam }) =>
      apiSdx<SdxBillingChargesResp>(`/api/sdx/admin/billing/${encodeURIComponent(serial!)}/charges`, {
        query: { limit: 50, before: pageParam ?? undefined },
      }),
    initialPageParam: null as number | null,
    getNextPageParam: (last) => last.nextBefore ?? undefined,
    enabled: open,
  })

  const chargeRows = charges.data?.pages.flatMap((p) => p.items) ?? []

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={serial ? formatKeychip(serial) : ''}
      subtitle={bi('计费详情', 'Billing details')}
      width="lg"
    >
      {summary.isLoading ? (
        <TableSkeleton rows={4} cols={3} />
      ) : !summary.data ? (
        <EmptyState title={bi('加载失败', 'Failed to load')} />
      ) : (
        <div className="space-y-5 text-xs">
          {summary.data.states.length === 0 ? (
            <EmptyState title={bi('没有签到状态', 'No check-in state')} />
          ) : (
            summary.data.states.map((s) => <StateCard key={s.gameId} s={s} />)
          )}

          {Object.keys(summary.data.months).length > 0 ? (
            <div className="space-y-2">
              <SectionHeader title={bi('按月游玩', 'Monthly plays')} />
              {Object.entries(summary.data.months).map(([g, rows]) => (
                <div key={g} className="space-y-1">
                  <div className="font-mono text-fg-subtle">{gameLabel(g)}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {rows.map((m) => (
                      <span
                        key={`${m.year}-${m.month}`}
                        className="rounded-md border border-border bg-surface-subtle/50 px-2 py-1 font-mono tabular-nums"
                      >
                        {ym(m.year, m.month)} <span className="font-semibold">{fmtNumber(m.playCount)}</span>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          <div className="space-y-2">
            <SectionHeader title={bi('扣费流水', 'Charges')} meta={chargeRows.length ? String(chargeRows.length) : undefined} />
            {charges.isLoading ? (
              <TableSkeleton rows={4} cols={5} />
            ) : chargeRows.length === 0 ? (
              <EmptyState title={bi('没有扣费流水', 'No charges')} />
            ) : (
              <>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeader>{bi('时间', 'Time')}</TableHeader>
                      <TableHeader>{bi('游戏', 'Game')}</TableHeader>
                      <TableHeader className="text-right">{bi('商品', 'Product')}</TableHeader>
                      <TableHeader className="text-right">{bi('数量', 'Qty')}</TableHeader>
                      <TableHeader className="text-right">{bi('计数 / 上限', 'Count / Limit')}</TableHeader>
                      <TableHeader className="text-right">{bi('玩家', 'Player')}</TableHeader>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {chargeRows.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell className="font-mono whitespace-nowrap text-fg-muted" title={fmtDateTime(c.createdAt)}>
                          {fmtDateTime(c.tracedAt ?? c.createdAt)}
                        </TableCell>
                        <TableCell className="font-mono">{c.gameId}</TableCell>
                        <TableCell className="text-right font-mono tabular-nums">{c.productCode}</TableCell>
                        <TableCell className="text-right font-mono tabular-nums">{c.productCount}</TableCell>
                        <TableCell className="text-right font-mono tabular-nums text-fg-muted">
                          {fmtNumber(c.playCount)} / {fmtNumber(c.playLimit)}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums">{c.playerNumber}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {charges.hasNextPage ? (
                  <div className="flex justify-center">
                    <Button
                      size="sm"
                      variant="outline"
                      loading={charges.isFetchingNextPage}
                      onClick={() => void charges.fetchNextPage()}
                    >
                      {bi('加载更多', 'Load more')}
                    </Button>
                  </div>
                ) : null}
              </>
            )}
          </div>
          <div className="text-fg-subtle">
            {summary.data.states[0] ? `${bi('最近签到', 'Last check-in')} ${fmtRelative(summary.data.states[0].lastCheckinAt, locale)}` : null}
          </div>
        </div>
      )}
    </Sheet>
  )
}

function StateCard({ s }: { s: SdxBillingState }) {
  const { bi } = useI18n()
  const coins = [
    s.coinCountSlot0,
    s.coinCountSlot1,
    s.coinCountSlot2,
    s.coinCountSlot3,
    s.coinCountSlot4,
    s.coinCountSlot5,
    s.coinCountSlot6,
    s.coinCountSlot7,
  ]
  const hasCredit = s.creditUpdatedAt != null
  const item = (label: string, value: ReactNode) => (
    <div className="rounded-md bg-surface-subtle/60 px-3 py-2">
      <dt className="text-fg-subtle">{label}</dt>
      <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-fg">{value}</dd>
    </div>
  )
  return (
    <Card className="space-y-3">
      <SectionHeader
        title={gameLabel(s.gameId)}
        meta={s.gameVer}
        action={<OperationBadge operationType={s.operationType} creditRate={s.creditRate} />}
      />
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {item(bi('计数', 'Play count'), fmtNumber(s.lastPlayCount))}
        {item(bi('上限', 'Play limit'), fmtNumber(s.lastPlayLimit))}
        {item(bi('最近签到', 'Last check-in'), fmtDateTime(s.lastCheckinAt))}
        {item('IP', s.lastIp || '—')}
        {s.machineId != null ? item(bi('机台 ID', 'Machine ID'), `#${s.machineId}`) : null}
        {hasCredit ? item(bi('投币设置更新', 'Credit updated'), fmtDateTime(s.creditUpdatedAt)) : null}
      </dl>
      {hasCredit ? (
        <div className="space-y-1.5">
          <div className="text-fg-subtle">
            {bi('投币设置', 'Credit settings')}: chute {s.chuteType ?? '—'} · service {s.serviceType ?? '—'} · rate{' '}
            {s.coinRate0 ?? '—'}/{s.coinRate1 ?? '—'} · bonus {s.coinBonus ?? '—'} · credit {s.creditRate ?? '—'}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {coins.map((c, i) => (
              <span key={i} className="rounded-md border border-border px-2 py-0.5 font-mono tabular-nums">
                {bi('槽', 'slot')}
                {i} <span className="font-semibold">{c ?? 0}</span>
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </Card>
  )
}
