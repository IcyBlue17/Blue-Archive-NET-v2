import { useMemo, useState } from 'react'
import { TrendingUp } from 'lucide-react'
import type { EChartsOption } from 'echarts'
import type { TrendEntry } from '@/api/types'
import type { GameId } from '@/lib/config'
import { fmtRating } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { ratingTiers } from '@/lib/ratingTiers'
import { EChart, tooltipBase, useChartPalette } from '@/components/charts/EChart'
import { cn } from '@/lib/cn'
import { ProfileSection, type SectionAccess } from '../ProfileSection'
import { dailyTrend, tierUps, weeklyTrend, type TrendPoint } from '../profileStats'

type Grain = 'day' | 'week'
type Range = '90' | '180' | '365' | 'all'

export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T
  onChange: (v: T) => void
  options: Array<{ value: T; label: string }>
}) {
  return (
    <div className="inline-flex items-center rounded-md border border-border bg-surface-subtle p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            'h-6 rounded px-2 text-[11px] font-medium transition-colors cursor-pointer',
            o.value === value ? 'bg-surface text-fg shadow-[0_1px_2px_rgba(0,0,0,0.08)]' : 'text-fg-subtle hover:text-fg',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function RatingTrendSection({
  access,
  game,
  trend,
  accent,
  ratingHighest,
}: {
  access: SectionAccess
  game: GameId
  trend: TrendEntry[]
  accent: string
  ratingHighest?: number
}) {
  const { bi, locale } = useI18n()
  const palette = useChartPalette()
  const [grain, setGrain] = useState<Grain>('day')
  const [range, setRange] = useState<Range>('365')
  const [now] = useState(() => Date.now())

  const daily = useMemo(() => dailyTrend(trend), [trend])
  const points: TrendPoint[] = useMemo(() => {
    let list = daily
    if (range !== 'all') {
      const cutoff = new Date(now - Number(range) * 86_400_000).toISOString().slice(0, 10)
      list = list.filter((p) => p.date >= cutoff)
    }
    return grain === 'week' ? weeklyTrend(list) : list
  }, [daily, grain, range, now])
  // Tier-ups are found on the daily series so the date is exact even in weekly view.
  const ups = useMemo(() => tierUps(game, daily), [game, daily])
  const visibleUps = useMemo(
    () => (points.length ? ups.filter((u) => u.date >= points[0].date) : []),
    [ups, points],
  )
  const tiers = ratingTiers(game)

  const option = useMemo<EChartsOption>(() => {
    const ratingFmt = (v: number) => fmtRating(game, v)
    const pointIndex = (date: string) => {
      // Weekly points are keyed by Monday: snap a tier-up to the week containing it.
      let idx = 0
      for (let i = 0; i < points.length; i++) if (points[i].date <= date) idx = i
      return idx
    }
    const tierName = (i: number) => (locale === 'zh' ? tiers[i]?.zh : tiers[i]?.en) ?? ''
    const ratings = points.map((p) => p.rating)
    const min = Math.min(...ratings)
    const max = Math.max(...ratings)
    const pad = Math.max((max - min) * 0.12, game === 'mai2' ? 50 : 5)
    return {
      grid: { left: 8, right: 12, top: 28, bottom: 8, containLabel: true },
      tooltip: {
        ...tooltipBase(palette),
        trigger: 'axis',
        axisPointer: { type: 'line', lineStyle: { color: accent, opacity: 0.4 } },
        formatter: (raw: unknown) => {
          const arr = raw as Array<{ dataIndex: number }>
          const p = points[arr[0]?.dataIndex ?? 0]
          if (!p) return ''
          const up = ups.find((u) => (grain === 'day' ? u.date === p.date : pointIndex(u.date) === arr[0].dataIndex))
          const head = grain === 'week' ? bi(`${p.date} 这一周`, `Week of ${p.date}`) : p.date
          return [
            `<div style="font-size:11px;opacity:.7">${head}</div>`,
            `<div style="font-weight:600;font-family:var(--font-mono)">${ratingFmt(p.rating)}</div>`,
            p.plays ? `<div style="font-size:11px;opacity:.7">${p.plays} ${bi('次游玩', 'plays')}</div>` : '',
            up ? `<div style="font-size:11px;color:${tiers[up.tier]?.color}">▲ ${bi('升段', 'Tier up')}：${tierName(up.tier)}</div>` : '',
          ].join('')
        },
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: points.map((p) => p.date),
        axisLine: { lineStyle: { color: palette.grid } },
        axisTick: { show: false },
        axisLabel: { color: palette.subtle, fontSize: 10, formatter: (v: string) => v.slice(5), hideOverlap: true },
      },
      yAxis: {
        type: 'value',
        min: Math.floor(min - pad),
        max: Math.ceil(max + pad),
        splitNumber: 4,
        splitLine: { lineStyle: { color: palette.grid, type: 'dashed' } },
        axisLabel: { color: palette.subtle, fontSize: 10, formatter: (v: number) => ratingFmt(v) },
      },
      series: [
        {
          type: 'line',
          data: ratings,
          smooth: 0.25,
          showSymbol: points.length < 40,
          symbolSize: 5,
          lineStyle: { width: 2.2, color: accent },
          itemStyle: { color: accent },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: `${accent}40` },
                { offset: 1, color: `${accent}00` },
              ],
            },
          },
          markLine:
            ratingHighest && ratingHighest >= min - pad && ratingHighest <= max + pad
              ? {
                  symbol: 'none',
                  silent: true,
                  lineStyle: { color: palette.subtle, type: 'dotted', width: 1 },
                  label: {
                    formatter: `${bi('历史最高', 'Best')} ${ratingFmt(ratingHighest)}`,
                    position: 'insideEndTop',
                    color: palette.subtle,
                    fontSize: 10,
                  },
                  data: [{ yAxis: ratingHighest }],
                }
              : undefined,
          markPoint: {
            symbol: 'pin',
            symbolSize: 34,
            label: { fontSize: 10, color: '#fff', fontWeight: 600, formatter: (p: unknown) => (p as { name: string }).name },
            data: visibleUps.map((u) => {
              const idx = pointIndex(u.date)
              return {
                name: tierName(u.tier),
                coord: [idx, points[idx]?.rating ?? u.rating],
                itemStyle: { color: tiers[u.tier]?.color ?? accent },
              }
            }),
          },
        },
      ],
    }
  }, [points, ups, visibleUps, grain, palette, accent, game, bi, locale, tiers, ratingHighest])

  const first = points[0]
  const last = points[points.length - 1]
  const delta = first && last ? last.rating - first.rating : 0

  return (
    <ProfileSection
      id="trend"
      access={access}
      title={bi('Rating 走势', 'Rating trend', 'Rating 推移')}
      icon={<TrendingUp className="h-4 w-4" />}
      meta={
        first && last ? (
          <span className={delta >= 0 ? 'text-success' : 'text-danger'}>
            {delta >= 0 ? '+' : ''}
            {fmtRating(game, delta)}
          </span>
        ) : undefined
      }
      action={
        <div className="flex items-center gap-1.5">
          <Segmented
            value={range}
            onChange={setRange}
            options={[
              { value: '90', label: bi('3月', '3M') },
              { value: '180', label: bi('半年', '6M') },
              { value: '365', label: bi('1年', '1Y') },
              { value: 'all', label: bi('全部', 'All') },
            ]}
          />
          <Segmented
            value={grain}
            onChange={setGrain}
            options={[
              { value: 'day', label: bi('日', 'D') },
              { value: 'week', label: bi('周', 'W') },
            ]}
          />
        </div>
      }
    >
      {points.length === 0 ? (
        <div className="flex h-56 items-center justify-center text-xs text-fg-subtle">{bi('暂无走势数据', 'No trend data yet')}</div>
      ) : (
        <>
          <EChart option={option} height={240} />
          {visibleUps.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {visibleUps.map((u) => (
                <span
                  key={u.date}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-[11px] text-fg-muted tabular-nums"
                >
                  <span className="h-2 w-2 rounded-full" style={{ background: tiers[u.tier]?.color }} />
                  {u.date}
                  <span className="font-medium text-fg">
                    {bi('升至', 'reached')} {locale === 'zh' ? tiers[u.tier]?.zh : tiers[u.tier]?.en}
                  </span>
                  <span className="font-mono">{fmtRating(game, u.rating)}</span>
                </span>
              ))}
            </div>
          ) : null}
        </>
      )}
    </ProfileSection>
  )
}
