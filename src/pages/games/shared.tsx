/* eslint-disable react-refresh/only-export-components -- shared hooks and helpers live next to the small components that use them */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Music } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { apiStatic } from '@/api/client'
import type { MusicMeta, TrendEntry } from '@/api/types'
import { GAMES, GAME_MAP, type GameId } from '@/lib/config'
import { cn } from '@/lib/cn'
import { useSlidingIndicator } from '@/lib/slidingIndicator'
import { fmtNumber, fmtRating, levelLabel } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { musicJacketUrls } from '@/lib/collectibleAssets'
import { Badge, type BadgeTone } from '@/components/ui'
import { GameIcon } from '@/components/GameIcon'

export function getErrMessage(err: unknown, fallback = 'Request failed'): string {
  if (err instanceof Error && err.message) return err.message
  return fallback
}

export function useMusicCatalog(game: GameId, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['static', 'music', game],
    queryFn: async () => {
      try {
        return normalizeMusicCatalog(await apiStatic<Record<string, unknown>>(`/d/${game}/00/all-music.json`))
      } catch {
        return {} as Record<string, MusicMeta>
      }
    },
    staleTime: 5 * 60_000,
    retry: false,
  })
}

/**
 * AquaDX's all-music.json is keyed by music id and its entries carry no `id`, and
 * the artist is `composer`. Fill both in so callers can rely on them.
 */
export function normalizeMusicCatalog(raw: Record<string, unknown> | null | undefined): Record<string, MusicMeta> {
  const out: Record<string, MusicMeta> = {}
  if (!raw || typeof raw !== 'object') return out
  for (const [key, v] of Object.entries(raw)) {
    if (!v || typeof v !== 'object') continue
    const e = v as Record<string, unknown>
    const id = Number(e.id ?? key)
    if (!Number.isFinite(id)) continue
    // Purely numeric titles and artists come as JSON numbers.
    const artist = e.artist ?? e.composer
    out[key] = {
      ...(e as unknown as MusicMeta),
      id,
      name: String(e.name ?? `#${id}`),
      artist: artist != null ? String(artist) : undefined,
    }
  }
  return out
}

export function getMusicMeta(
  catalog: Record<string, MusicMeta> | undefined,
  musicId: number | string,
): MusicMeta | undefined {
  if (!catalog) return undefined
  return catalog[String(musicId)]
}

export function MusicJacket({
  musicId,
  game,
  meta,
  size = 'md',
  className,
}: {
  musicId: number
  game: GameId
  meta?: MusicMeta
  size?: 'xs' | 'sm' | 'md' | 'lg'
  className?: string
}) {
  const cover = meta?.cover
  const title = meta?.name
  const urls = useMemo(
    () => (cover ? [cover] : musicJacketUrls(game, musicId, title)),
    [cover, title, musicId, game],
  )
  // Walk the candidate list on load errors; key the index by the list so it resets per song.
  const listKey = urls.join('|')
  const [failed, setFailed] = useState<{ key: string; n: number }>({ key: listKey, n: 0 })
  const idx = failed.key === listKey ? failed.n : 0
  const src = urls[idx]

  const dims =
    size === 'xs'
      ? 'h-8 w-8'
      : size === 'sm'
        ? 'h-10 w-10'
        : size === 'lg'
          ? 'h-16 w-16'
          : 'h-12 w-12'

  if (!src) {
    return (
      <span
        title={meta?.name ?? `#${musicId}`}
        className={cn(
          dims,
          'flex items-center justify-center rounded-md border border-border bg-surface-subtle text-fg-subtle shrink-0',
          className,
        )}
      >
        <Music className="h-1/2 w-1/2" />
      </span>
    )
  }

  return (
    <img decoding="async"
      key={src}
      src={src}
      alt={meta?.name ?? `#${musicId}`}
      loading="lazy"
      onError={() => setFailed({ key: listKey, n: idx + 1 })}
      className={cn(dims, 'rounded-md border border-border object-cover shrink-0 bg-surface-subtle', className)}
    />
  )
}

/** Arcade chart colors. BASIC green, ADVANCED orange, EXPERT red, MASTER purple.
 *  CHUNITHM ULTIMA is near-black; WORLD'S END (level 10) is a rainbow.
 *  ongeki LUNATIC is deep purple. maimai Re:MASTER is pink; utage (level 5) is a rainbow.
 */
const DIFF_RAINBOW = 'linear-gradient(90deg, #f43f5e, #f59e0b, #22c55e, #38bdf8, #a855f7)'

const CHU3_DIFF_BG: Record<number, string> = {
  0: '#16a34a',
  1: '#f59e0b',
  2: '#e11d48',
  3: '#9333ea',
  4: '#27272a',
  10: DIFF_RAINBOW,
}

const ONGEKI_DIFF_BG: Record<number, string> = { ...CHU3_DIFF_BG, 4: '#4c1d95' }

const MAI2_DIFF_BG: Record<number, string> = {
  0: '#16a34a',
  1: '#d97706',
  2: '#dc2626',
  3: '#7c3aed',
  4: '#db2777',
  5: DIFF_RAINBOW,
}

export function difficultyBadgeBackground(game: GameId | string, level: number): string {
  const map = game === 'ongeki' ? ONGEKI_DIFF_BG : game === 'mai2' ? MAI2_DIFF_BG : CHU3_DIFF_BG
  return map[level] ?? '#64748b'
}

export function DifficultyBadge({
  game,
  level,
  chartLv,
}: {
  game: GameId
  level: number
  chartLv?: number
}) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded border border-transparent px-1.5 py-0.5 text-[10px] font-semibold tracking-tight font-mono tabular-nums whitespace-nowrap text-white"
      style={{ background: difficultyBadgeBackground(game, level) }}
    >
      <span>{levelLabel(game, level)}</span>
      {chartLv != null ? <span className="opacity-80">{chartLv.toFixed(1)}</span> : null}
    </span>
  )
}

export function mai2ScoreRankLabel(scoreRank: number): string {
  const labels = ['D', 'C', 'B', 'BB', 'BBB', 'A', 'AA', 'AAA', 'S', 'S+', 'SS', 'SS+', 'SSS', 'SSS+']
  return labels[scoreRank] ?? `R${scoreRank}`
}

export function chu3ScoreRankLabel(scoreRank: number): string {
  const labels = ['D', 'C', 'B', 'BB', 'BBB', 'A', 'AA', 'AAA', 'S', 'S+', 'SS', 'SS+', 'SSS', 'SSS+']
  return labels[scoreRank] ?? `R${scoreRank}`
}

export function mai2ComboLabel(comboStatus: number): string | null {
  if (comboStatus === 1) return 'FC'
  if (comboStatus === 2) return 'FC+'
  if (comboStatus === 3) return 'AP'
  if (comboStatus === 4) return 'AP+'
  return null
}

export function mai2SyncLabel(syncStatus: number): string | null {
  if (syncStatus === 1) return 'FS'
  if (syncStatus === 2) return 'FS+'
  if (syncStatus === 3) return 'FDX'
  if (syncStatus === 4) return 'FDX+'
  if (syncStatus === 5) return 'SYNC'
  return null
}

export function rankTone(rank: string): BadgeTone {
  if (rank.startsWith('SSS')) return 'warning'
  if (rank.startsWith('SS')) return 'info'
  if (rank.startsWith('S')) return 'success'
  return 'neutral'
}

export function GameSwitcher({
  value,
  onChange,
  allowedGames,
  className,
}: {
  value: GameId
  onChange: (game: GameId) => void
  allowedGames?: GameId[]
  className?: string
}) {
  const list = allowedGames ? GAMES.filter((g) => allowedGames.includes(g.id)) : GAMES
  const listRef = useRef<HTMLDivElement>(null)
  const indicatorRef = useRef<HTMLSpanElement>(null)
  // Switching game opens a new page (a new switcher), so remember the spot to slide from.
  useSlidingIndicator(listRef, indicatorRef, '[aria-pressed="true"]', [value, list.length], 'game-switcher')
  return (
    <div
      ref={listRef}
      className={cn(
        'relative inline-flex max-w-full items-center gap-1 rounded-lg border border-border bg-surface-subtle p-1 overflow-x-auto scrollbar-none',
        className,
      )}
    >
      <span
        ref={indicatorRef}
        aria-hidden
        className="pointer-events-none absolute left-0 top-1 bottom-1 rounded-md bg-surface opacity-0 shadow-[0_1px_2px_rgba(0,0,0,0.06)] transition-[transform,width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none dark:bg-surface-elevated"
      />
      {list.map((g) => {
        const active = g.id === value
        return (
          <button
            key={g.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(g.id)}
            className={cn(
              'relative z-[1] inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer',
              active ? 'text-fg' : 'text-fg-muted hover:text-fg',
            )}
          >
            <GameIcon game={g.id} size={16} />
            <span>{g.name}</span>
          </button>
        )
      })}
    </div>
  )
}

function useElementWidth<T extends HTMLElement>(fallback: number) {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(fallback)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width
      if (w) setWidth(Math.round(w))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, width] as const
}

export function RatingTrendChart({
  data: rawData,
  game,
}: {
  data: TrendEntry[]
  game: GameId
}) {
  const { bi } = useI18n()
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)
  const accent = GAME_MAP[game]?.accent ?? '#0ea5e9'
  // The SVG is drawn at its real pixel width so axis labels stay readable on phones.
  const [boxRef, boxWidth] = useElementWidth<HTMLDivElement>(640)
  // Days without a rating (0) are gaps in the data, not a real drop to zero.
  const data = useMemo(() => (rawData ?? []).filter((d) => Number(d.rating) > 0), [rawData])

  if (data.length === 0) {
    return (
      <div ref={boxRef} className="flex h-44 items-center justify-center text-xs text-fg-subtle">
        {bi('暂无趋势数据', 'No trend data', '推移データがありません')}
      </div>
    )
  }

  const width = Math.max(boxWidth, 280)
  const height = 180
  const padL = 48
  const padR = 14
  const padT = 16
  const padB = 26
  const plotW = width - padL - padR
  const plotH = height - padT - padB

  const ratings = data.map((d) => d.rating)
  const minVal = Math.min(...ratings)
  const maxVal = Math.max(...ratings)
  const span = Math.max(maxVal - minVal, 1)
  const yMin = Math.max(0, minVal - span * 0.1)
  const yMax = maxVal + span * 0.1
  const ySpan = Math.max(yMax - yMin, 1)

  const points = data.map((d, i) => {
    const x = padL + (data.length === 1 ? plotW / 2 : (i / (data.length - 1)) * plotW)
    const y = padT + plotH - ((d.rating - yMin) / ySpan) * plotH
    return { x, y, entry: d }
  })

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const areaPath = `${linePath} L${points[points.length - 1].x.toFixed(1)},${(padT + plotH).toFixed(1)} L${points[0].x.toFixed(1)},${(padT + plotH).toFixed(1)} Z`

  const yTicks = [yMax, (yMax + yMin) / 2, yMin]
  const active = hoverIdx != null ? points[hoverIdx] : points[points.length - 1]
  const gradId = `trend-grad-${game}`

  return (
    <div ref={boxRef} className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
        <div className="flex items-center gap-2 tabular-nums">
          <span className="font-mono font-semibold text-fg">{fmtRating(game, active.entry.rating)}</span>
          <span className="text-fg-subtle">{active.entry.date}</span>
          {active.entry.plays != null && active.entry.plays > 0 ? (
            <Badge tone="neutral" mono>
              {active.entry.plays} {bi('次', 'plays')}
            </Badge>
          ) : null}
        </div>
        <div className="text-[11px] text-fg-subtle tabular-nums">
          {bi('区间', 'Range')}: {fmtRating(game, minVal)} – {fmtRating(game, maxVal)}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-44 select-none overflow-visible"
        role="img"
        aria-label={bi(
          `Rating 趋势：${fmtRating(game, minVal)} 到 ${fmtRating(game, maxVal)}`,
          `Rating trend from ${fmtRating(game, minVal)} to ${fmtRating(game, maxVal)}`,
          `Rating 推移：${fmtRating(game, minVal)}〜${fmtRating(game, maxVal)}`,
        )}
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accent} stopOpacity="0.22" />
            <stop offset="100%" stopColor={accent} stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {yTicks.map((val, idx) => {
          const y = padT + (idx / 2) * plotH
          return (
            <g key={idx}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="currentColor"
                strokeOpacity="0.1"
                strokeDasharray="2 3"
              />
              <text
                x={padL - 8}
                y={y + 3.5}
                textAnchor="end"
                className="fill-fg-subtle text-[11px] font-mono tabular-nums"
              >
                {fmtRating(game, val)}
              </text>
            </g>
          )
        })}

        <path d={areaPath} fill={`url(#${gradId})`} />
        <path d={linePath} fill="none" stroke={accent} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />

        {points.map((p, i) => {
          const isHovered = hoverIdx === i || (hoverIdx == null && i === points.length - 1)
          return (
            <g key={p.entry.date + i}>
              {isHovered ? (
                <line
                  x1={p.x}
                  y1={padT}
                  x2={p.x}
                  y2={padT + plotH}
                  stroke={accent}
                  strokeOpacity="0.35"
                  strokeDasharray="2 2"
                />
              ) : null}
              <circle
                cx={p.x}
                cy={p.y}
                r={isHovered ? 4 : 2.2}
                fill={isHovered ? accent : 'var(--color-surface)'}
                stroke={accent}
                strokeWidth={isHovered ? 2 : 1.5}
              />
              <rect
                x={p.x - plotW / Math.max(data.length * 2, 2)}
                y={padT}
                width={plotW / Math.max(data.length, 1)}
                height={plotH}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setHoverIdx(i)}
                onTouchStart={() => setHoverIdx(i)}
              />
            </g>
          )
        })}

        {points.length > 0 ? (
          <>
            <text x={padL} y={height - 6} className="fill-fg-subtle text-[11px] font-mono">
              {points[0].entry.date.slice(5)}
            </text>
            {points.length > 2 ? (
              <text
                x={padL + plotW / 2}
                y={height - 6}
                textAnchor="middle"
                className="fill-fg-subtle text-[11px] font-mono"
              >
                {points[Math.floor(points.length / 2)].entry.date.slice(5)}
              </text>
            ) : null}
            <text x={width - padR} y={height - 6} textAnchor="end" className="fill-fg-subtle text-[11px] font-mono">
              {points[points.length - 1].entry.date.slice(5)}
            </text>
          </>
        ) : null}
      </svg>
    </div>
  )
}

export function ActivityHeatmap({
  data,
  game,
}: {
  data: TrendEntry[]
  game: GameId
}) {
  const { bi } = useI18n()
  const [hovered, setHovered] = useState<{ date: string; plays: number } | null>(null)
  const accent = GAME_MAP[game]?.accent ?? '#0ea5e9'

  const { cells, totalPlays, activeDays } = useMemo(() => {
    const map = new Map<string, number>()
    for (const entry of data) {
      const key = entry.date.slice(0, 10)
      map.set(key, (map.get(key) ?? 0) + (entry.plays ?? 1))
    }
    const weeks = 14
    const totalDays = weeks * 7
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const list: Array<{ date: string; plays: number }> = []
    let sum = 0
    let active = 0
    for (let i = totalDays - 1; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 86_400_000)
      const iso = d.toISOString().slice(0, 10)
      const plays = map.get(iso) ?? 0
      sum += plays
      if (plays > 0) active++
      list.push({ date: iso, plays })
    }
    return { cells: list, totalPlays: sum, activeDays: active }
  }, [data])

  const maxPlays = Math.max(1, ...cells.map((c) => c.plays))

  const opacityFor = (plays: number) => {
    if (plays <= 0) return 0
    const ratio = plays / maxPlays
    if (ratio <= 0.25) return 0.28
    if (ratio <= 0.55) return 0.52
    if (ratio <= 0.8) return 0.78
    return 1
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs">
        <span className="text-fg-muted tabular-nums">
          {hovered ? (
            <>
              <span className="font-mono text-fg">{hovered.date}</span>
              <span className="ml-2">
                {hovered.plays} {bi('次游玩', 'plays')}
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-2">
                <span>
                  {fmtNumber(totalPlays)} {bi('次游玩', 'plays')}
                </span>
                <span>
                  {activeDays} {bi('天活跃', 'active days')}
                </span>
              </span>
            </>
          )}
        </span>
        <div className="flex items-center gap-1 text-[10px] text-fg-subtle">
          <span>{bi('少', 'Less')}</span>
          {[0, 0.28, 0.55, 0.8, 1].map((op, i) => (
            <span
              key={i}
              className="h-2.5 w-2.5 rounded-[2px] border border-border/60"
              style={{
                backgroundColor: op === 0 ? 'var(--color-surface-subtle)' : accent,
                opacity: op === 0 ? 1 : op,
              }}
            />
          ))}
          <span>{bi('多', 'More')}</span>
        </div>
      </div>

      <div
        className="grid grid-flow-col grid-rows-7 gap-1 overflow-x-auto pb-1"
        onMouseLeave={() => setHovered(null)}
      >
        {cells.map((cell) => {
          const op = opacityFor(cell.plays)
          return (
            <div
              key={cell.date}
              onMouseEnter={() => setHovered(cell)}
              title={`${cell.date}: ${cell.plays}`}
              aria-label={`${cell.date}: ${cell.plays}`}
              className="h-3.5 w-3.5 rounded-[3px] border border-border/50 transition-transform hover:scale-110"
              style={{
                backgroundColor: op === 0 ? 'var(--color-surface-subtle)' : accent,
                opacity: op === 0 ? 1 : op,
              }}
            />
          )
        })}
      </div>
    </div>
  )
}
