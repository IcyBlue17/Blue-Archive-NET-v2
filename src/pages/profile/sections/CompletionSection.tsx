import { useMemo, useState } from 'react'
import { Target } from 'lucide-react'
import type { MusicMeta } from '@/api/types'
import type { GameId } from '@/lib/config'
import { useI18n } from '@/lib/i18n'
import { ProfileSection, type SectionAccess } from '../ProfileSection'
import { completion, type ChartBest } from '../profileStats'
import { Segmented } from './RatingTrendSection'
import { apLabel } from './ScoreCard'

const METRIC_COLORS = {
  sss: '#f59e0b',
  fc: '#10b981',
  ap: '#ec4899',
}

function Bar({ value, total, color, label }: { value: number; total: number; color: string; label: string }) {
  const pct = total > 0 ? (value / total) * 100 : 0
  return (
    <div className="min-w-0 space-y-1">
      <div className="flex items-baseline justify-between gap-1 text-[11px] tabular-nums">
        <span className="font-medium text-fg-muted">{label}</span>
        <span className="ml-auto">
          <span className="font-semibold text-fg">{value}</span>
          <span className="text-fg-subtle">/{total}</span>
        </span>
      </div>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-surface-subtle"
        role="progressbar"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemax={total}
      >
        <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  )
}

export function CompletionSection({
  access,
  game,
  catalog,
  bests,
  loading,
}: {
  access: SectionAccess
  game: GameId
  catalog: Record<string, MusicMeta> | undefined
  bests: ChartBest[]
  loading?: boolean
}) {
  const { bi } = useI18n()
  const [minLevel, setMinLevel] = useState('12')
  const rows = useMemo(() => completion(game, catalog, bests, Number(minLevel)), [game, catalog, bests, minLevel])
  const totals = rows.reduce(
    (acc, r) => ({ total: acc.total + r.total, sss: acc.sss + r.sss, fc: acc.fc + r.fc, ap: acc.ap + r.ap }),
    { total: 0, sss: 0, fc: 0, ap: 0 },
  )
  const metrics = [
    { key: 'sss' as const, label: 'SSS' },
    { key: 'fc' as const, label: 'FC' },
    { key: 'ap' as const, label: apLabel(game) },
  ]

  return (
    <ProfileSection
      id="completion"
      access={access}
      title={bi('各等级完成度', 'Completion by level', 'レベル別達成状況')}
      icon={<Target className="h-4 w-4" />}
      action={
        <Segmented
          value={minLevel}
          onChange={setMinLevel}
          options={[
            { value: '10', label: '10+' },
            { value: '12', label: '12+' },
            { value: '13', label: '13+' },
          ]}
        />
      }
    >
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-6 animate-pulse rounded bg-surface-subtle" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="py-8 text-center text-xs text-fg-subtle">{bi('曲库里没有这个等级以上的谱面', 'No charts at this level')}</div>
      ) : (
        // Same 4-column grid as the tiles in the other sections: level column, then SSS / FC / AP.
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2.5 md:grid-cols-4">
            <div className="hidden min-w-0 rounded-lg border border-border p-3 md:block">
              <div className="text-[11px] font-medium text-fg-muted">{bi('谱面', 'Charts')}</div>
              <div className="mt-1 text-lg font-semibold tracking-tight text-fg tabular-nums">{totals.total}</div>
            </div>
            {metrics.map((m) => (
              <div key={m.key} className="min-w-0 rounded-lg border border-border p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-fg-muted">
                  <span className="h-2 w-2 rounded-full" style={{ background: METRIC_COLORS[m.key] }} />
                  {m.label}
                </div>
                <div className="mt-1 text-lg font-semibold tracking-tight text-fg tabular-nums">
                  {totals[m.key]}
                  <span className="text-xs font-normal text-fg-subtle">/{totals.total}</span>
                </div>
              </div>
            ))}
          </div>
          <ul className="divide-y divide-border rounded-lg border border-border">
            {rows.map((r) => (
              <li key={r.bucket} className="grid grid-cols-[3rem_repeat(3,minmax(0,1fr))] items-center gap-x-3 px-3 py-2.5 md:grid-cols-4 md:gap-x-2.5">
                <span className="flex items-baseline gap-2">
                  <span className="font-mono text-sm font-semibold text-fg tabular-nums">{r.bucket}</span>
                  <span className="hidden text-[11px] text-fg-subtle tabular-nums md:inline">
                    {r.total} {bi('张谱面', 'charts')}
                  </span>
                </span>
                {metrics.map((m) => (
                  <Bar key={m.key} value={r[m.key]} total={r.total} color={METRIC_COLORS[m.key]} label={m.label} />
                ))}
              </li>
            ))}
          </ul>
        </div>
      )}
    </ProfileSection>
  )
}
