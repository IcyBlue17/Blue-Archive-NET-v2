import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays } from 'lucide-react'
import type { EChartsOption } from 'echarts'
import type { TrendEntry } from '@/api/types'
import { fmtNumber } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { EChart, tooltipBase, useChartPalette } from '@/components/charts/EChart'
import { ProfileSection, type SectionAccess } from '../ProfileSection'
import { dayKeyOf, streaks } from '../profileStats'

/** GitHub-style year of activity, from AquaDX `trend` (plays per day). */
export function ActivityHeatmapSection({
  access,
  trend,
  accent,
}: {
  access: SectionAccess
  trend: TrendEntry[]
  accent: string
}) {
  const { bi, locale } = useI18n()
  const palette = useChartPalette()
  const scrollRef = useRef<HTMLDivElement>(null)
  const [now] = useState(() => Date.now())

  const { data, total, maxPlays, start, end } = useMemo(() => {
    const endMs = now
    const startMs = endMs - 364 * 86_400_000
    const s = dayKeyOf(startMs)
    const rows: Array<[string, number]> = []
    let sum = 0
    let mx = 0
    for (const t of trend) {
      const day = t.date.slice(0, 10)
      if (day < s) continue
      const plays = t.plays ?? 0
      rows.push([day, plays])
      sum += plays
      mx = Math.max(mx, plays)
    }
    return { data: rows, total: sum, maxPlays: mx, start: s, end: dayKeyOf(endMs) }
  }, [trend, now])
  const info = useMemo(() => streaks(trend), [trend])

  // Phones see the newest weeks first.
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [data])

  const option = useMemo<EChartsOption>(() => {
    const monthNames =
      locale === 'zh'
        ? ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']
        : locale === 'ja'
          ? ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']
          : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    const dayNames = locale === 'en' ? ['S', 'M', 'T', 'W', 'T', 'F', 'S'] : ['日', '一', '二', '三', '四', '五', '六']
    const top = Math.max(4, maxPlays)
    return {
      tooltip: {
        ...tooltipBase(palette),
        formatter: (raw: unknown) => {
          const p = raw as { value: [string, number] }
          const [day, plays] = p.value
          return `<div style="font-size:11px;opacity:.7">${day}</div><div style="font-weight:600">${plays} ${bi('次游玩', 'plays')}</div>`
        },
      },
      visualMap: {
        show: false,
        type: 'piecewise',
        pieces: [
          { min: 1, max: Math.max(1, Math.round(top * 0.25)), color: `${accent}55` },
          { min: Math.round(top * 0.25) + 1, max: Math.round(top * 0.5), color: `${accent}88` },
          { min: Math.round(top * 0.5) + 1, max: Math.round(top * 0.75), color: `${accent}bb` },
          { min: Math.round(top * 0.75) + 1, color: accent },
        ],
        outOfRange: { color: palette.empty },
      },
      calendar: {
        range: [start, end],
        top: 22,
        left: 26,
        right: 4,
        bottom: 2,
        cellSize: [13, 13],
        splitLine: { show: false },
        itemStyle: { color: palette.empty, borderColor: palette.surface, borderWidth: 2.5, borderRadius: 3 },
        yearLabel: { show: false },
        monthLabel: { nameMap: monthNames, color: palette.subtle, fontSize: 10 },
        dayLabel: { nameMap: dayNames, firstDay: 1, color: palette.subtle, fontSize: 9 },
      },
      series: [{ type: 'heatmap', coordinateSystem: 'calendar', data }],
    }
  }, [data, start, end, palette, accent, maxPlays, bi, locale])

  const stats = [
    { label: bi('近一年游玩', 'Plays this year'), value: fmtNumber(total) },
    { label: bi('活跃天数', 'Active days'), value: fmtNumber(data.filter(([, n]) => n > 0).length) },
    { label: bi('当前连续', 'Current streak'), value: `${info.current} ${bi('天', 'd')}` },
    { label: bi('最长连续', 'Longest streak'), value: `${info.longest} ${bi('天', 'd')}` },
  ]

  return (
    <ProfileSection
      id="heatmap"
      access={access}
      title={bi('游玩热力图', 'Activity', 'アクティビティ')}
      icon={<CalendarDays className="h-4 w-4" />}
      meta={bi('近 12 个月', 'Last 12 months')}
    >
      <div ref={scrollRef} className="-mx-1 overflow-x-auto px-1 scrollbar-none">
        <div className="min-w-[740px]">
          <EChart option={option} height={128} />
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-1 sm:flex sm:gap-6">
          {stats.map((s) => (
            <div key={s.label} className="flex items-baseline gap-1.5">
              <dt className="text-[11px] text-fg-subtle">{s.label}</dt>
              <dd className="text-sm font-semibold text-fg tabular-nums">{s.value}</dd>
            </div>
          ))}
        </dl>
        <div className="flex items-center gap-1 text-[10px] text-fg-subtle">
          <span>{bi('少', 'Less')}</span>
          {[palette.empty, `${accent}55`, `${accent}88`, `${accent}bb`, accent].map((c) => (
            <span key={c} className="h-2.5 w-2.5 rounded-[3px]" style={{ background: c }} />
          ))}
          <span>{bi('多', 'More')}</span>
        </div>
      </div>
    </ProfileSection>
  )
}
