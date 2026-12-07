import { useMemo, useRef, useState } from 'react'
import { Download, LayoutGrid } from 'lucide-react'
import type { MusicMeta } from '@/api/types'
import type { GameId } from '@/lib/config'
import { GAME_MAP } from '@/lib/config'
import { fmtDate, fmtRating } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import type { RatingGroup } from '@/lib/ratingComposition'
import { useTheme } from '@/lib/theme'
import { Button, toast } from '@/components/ui'
import { ProfileSection, type SectionAccess } from '../ProfileSection'
import type { ChartBest, } from '../profileStats'
import type { PinnedChart } from '../customization'
import { Segmented } from './RatingTrendSection'
import { fmtChartRating, ScoreTile } from './ScoreCard'

export function BestWallSection({
  access,
  game,
  groups,
  catalog,
  bests,
  playerName,
  rating,
  pinned,
  onTogglePin,
}: {
  access: SectionAccess
  game: GameId
  groups: RatingGroup[]
  catalog: Record<string, MusicMeta> | undefined
  bests: ChartBest[]
  playerName: string
  rating: number
  pinned: PinnedChart[]
  onTogglePin?: (chart: PinnedChart) => void
}) {
  const { bi } = useI18n()
  const { resolved } = useTheme()
  const [tab, setTab] = useState('all')
  const [exporting, setExporting] = useState(false)
  // Phones show the first rows of each block until expanded; export always takes everything.
  const [expanded, setExpanded] = useState(false)
  const exportRef = useRef<HTMLDivElement>(null)

  const bestMap = useMemo(() => new Map(bests.map((b) => [`${b.musicId}:${b.level}`, b])), [bests])
  const nonEmpty = groups.filter((g) => g.items.length > 0)
  const shown = tab === 'all' ? nonEmpty : nonEmpty.filter((g) => g.key === tab)
  const total = groups.reduce((n, g) => n + g.items.length, 0)
  const title = nonEmpty.map((g) => g.label).join(' + ')

  const exportImage = async () => {
    const node = exportRef.current
    if (!node) return
    setExporting(true)
    setExpanded(true)
    await new Promise((r) => requestAnimationFrame(() => r(null)))
    try {
      // Loaded on demand: only people who export pay for it.
      const { domToPng } = await import('modern-screenshot')
      const url = await domToPng(node, {
        scale: 2,
        backgroundColor: resolved === 'dark' ? '#09090b' : '#fafafa',
        filter: (el) => !(el instanceof HTMLElement && el.dataset.exportHide !== undefined),
      })
      const a = document.createElement('a')
      a.href = url
      a.download = `${playerName}-${game}-best-${fmtDate(new Date())}.png`
      a.click()
    } catch {
      toast.error(bi('导出失败：部分封面图片不允许跨域读取', 'Export failed: some jackets could not be read'))
    } finally {
      setExporting(false)
    }
  }

  const isPinned = (musicId: number, level: number) => pinned.some((p) => p.musicId === musicId && p.level === level)

  return (
    <ProfileSection
      id="best"
      access={access}
      title={bi('最好成绩', 'Best scores', 'ベスト枠')}
      icon={<LayoutGrid className="h-4 w-4" />}
      meta={`${title} · ${total}`}
      action={
        <div className="flex items-center gap-1.5">
          {nonEmpty.length > 1 ? (
            <Segmented
              value={tab}
              onChange={setTab}
              options={[{ value: 'all', label: bi('全部', 'All') }, ...nonEmpty.map((g) => ({ value: g.key, label: g.label }))]}
            />
          ) : null}
          <Button size="xs" variant="outline" loading={exporting} onClick={exportImage} disabled={total === 0}>
            {exporting ? null : <Download className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{bi('导出图片', 'Export image')}</span>
          </Button>
        </div>
      }
    >
      {total === 0 ? (
        <div className="py-10 text-center text-xs text-fg-subtle">{bi('还没有成绩构成数据', 'No rating composition yet')}</div>
      ) : (
        <div ref={exportRef} className="space-y-4 bg-surface">
          {/* Header only matters in the exported picture, but it reads fine on the page too. */}
          <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface-subtle px-3 py-2">
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-fg">{playerName}</div>
              <div className="text-[11px] text-fg-subtle">
                {GAME_MAP[game]?.name} · {fmtDate(new Date())}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-wider text-fg-subtle">Rating</div>
              <div className="font-mono text-lg font-semibold text-[var(--pa)] tabular-nums">{fmtRating(game, rating)}</div>
            </div>
          </div>
          {shown.map((g) => {
            const ratings = g.items.flatMap((i) => (i.rating != null ? [i.rating] : []))
            const avg = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : undefined
            return (
              <div key={g.key} className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-xs font-semibold text-fg">{g.label}</h3>
                  <span className="font-mono text-[11px] text-fg-subtle tabular-nums">
                    {bi('平均', 'Avg.')} {avg == null ? '—' : game === 'mai2' ? avg.toFixed(1) : avg.toFixed(2)}
                    {' · '}
                    {bi('合计', 'Sum')} {fmtChartRating(game, ratings.reduce((a, b) => a + b, 0))}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                  {g.items.map((item, i) => {
                    const best = bestMap.get(`${item.musicId}:${item.level}`)
                    return (
                      <div key={`${item.musicId}-${item.level}-${i}`} className={!expanded && i >= 8 ? 'max-sm:hidden' : undefined}>
                      <ScoreTile
                        game={game}
                        index={i + 1}
                        musicId={item.musicId}
                        level={item.level}
                        score={item.score}
                        chartLv={item.chartLv}
                        rating={item.rating}
                        meta={catalog?.[String(item.musicId)]}
                        fc={best?.fc}
                        ap={best?.ap}
                        pinned={isPinned(item.musicId, item.level)}
                        onTogglePin={onTogglePin ? () => onTogglePin({ musicId: item.musicId, level: item.level }) : undefined}
                      />
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
          {!expanded && shown.some((g) => g.items.length > 8) ? (
            <div className="sm:hidden" data-export-hide>
              <Button size="sm" variant="outline" className="w-full" onClick={() => setExpanded(true)}>
                {bi(`展开全部 ${shown.reduce((n, g) => n + g.items.length, 0)} 首`, 'Show all')}
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </ProfileSection>
  )
}
