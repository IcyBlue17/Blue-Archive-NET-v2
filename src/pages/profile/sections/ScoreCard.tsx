/* eslint-disable react-refresh/only-export-components -- label helpers sit next to the card that uses them */
import { Pin, PinOff } from 'lucide-react'
import type { MusicMeta } from '@/api/types'
import type { GameId } from '@/lib/config'
import { cn } from '@/lib/cn'
import { fmtAccuracy } from '@/lib/format'
import { getMult } from '@/lib/scoring'
import { DifficultyBadge, MusicJacket } from '@/pages/games/shared'
import { useI18n } from '@/lib/i18n'

export function rankLabel(game: GameId, score: number): string {
  const raw = String(getMult(score, game)[2] ?? '')
  return raw.replace(/p$/, '+')
}

export function apLabel(game: GameId): string {
  return game === 'chu3' ? 'AJ' : game === 'ongeki' ? 'AB' : 'AP'
}

export function fmtChartRating(game: GameId, v: number | undefined): string {
  if (v == null || !Number.isFinite(v)) return '—'
  return game === 'mai2' ? String(Math.round(v)) : v.toFixed(2)
}

export function rankColor(rank: string): string {
  if (rank.startsWith('SSS')) return 'text-amber-500 dark:text-amber-400'
  if (rank.startsWith('SS')) return 'text-sky-600 dark:text-sky-400'
  if (rank.startsWith('S')) return 'text-emerald-600 dark:text-emerald-400'
  return 'text-fg-muted'
}

export interface ScoreCardProps {
  game: GameId
  musicId: number
  level: number
  score: number
  meta?: MusicMeta
  chartLv?: number
  rating?: number
  fc?: boolean
  ap?: boolean
  index?: number
  pinned?: boolean
  onTogglePin?: () => void
}

function ComboBadges({ game, fc, ap, dark }: { game: GameId; fc?: boolean; ap?: boolean; dark?: boolean }) {
  if (!fc && !ap) return null
  return (
    <span
      className={cn(
        'rounded px-1 py-px text-[10px] font-bold tracking-tight',
        ap
          ? 'bg-gradient-to-r from-amber-400 to-pink-500 text-white'
          : dark
            ? 'bg-white/20 text-white'
            : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
      )}
    >
      {ap ? apLabel(game) : 'FC'}
    </span>
  )
}

/** Compact tile for the B50 / B30 wall. */
export function ScoreTile(p: ScoreCardProps) {
  const { bi } = useI18n()
  const rank = rankLabel(p.game, p.score)
  return (
    <div className="group relative flex min-w-0 items-center gap-2 rounded-lg border border-border bg-surface p-1.5 sm:gap-2.5 sm:p-2 transition-colors hover:border-border-strong">
      <div className="relative shrink-0">
        <MusicJacket musicId={p.musicId} game={p.game} meta={p.meta} size="md" className="h-10 w-10 sm:h-12 sm:w-12" />
        {p.index != null ? (
          <span className="absolute -left-1.5 -top-1.5 rounded bg-fg px-1 text-[9px] font-semibold leading-4 text-bg tabular-nums">
            {p.index}
          </span>
        ) : null}
      </div>
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className={cn('truncate text-xs font-medium text-fg', p.onTogglePin && 'pr-4')} title={p.meta?.name}>
          {p.meta?.name ?? `#${p.musicId}`}
        </div>
        <div className="flex items-center gap-1">
          <DifficultyBadge game={p.game} level={p.level} chartLv={p.chartLv} />
          <ComboBadges game={p.game} fc={p.fc} ap={p.ap} />
        </div>
        <div className="flex items-baseline justify-between gap-1.5 font-mono text-[11px] tabular-nums">
          <span className="truncate text-fg">{fmtAccuracy(p.game, p.score)}</span>
          <span className="shrink-0">
            <span className={cn('font-semibold', rankColor(rank))}>{rank}</span>
            {p.rating != null ? <span className="ml-1 text-fg-subtle">{fmtChartRating(p.game, p.rating)}</span> : null}
          </span>
        </div>
      </div>
      {p.onTogglePin ? (
        <button
          type="button"
          onClick={p.onTogglePin}
          aria-label={p.pinned ? bi('取消置顶', 'Unpin') : bi('置顶到主页', 'Pin to profile')}
          title={p.pinned ? bi('取消置顶', 'Unpin') : bi('置顶到主页', 'Pin to profile')}
          data-export-hide
          className={cn(
            'absolute right-1 top-1 rounded p-1 transition-opacity cursor-pointer',
            p.pinned
              ? 'text-[var(--pa)] opacity-100'
              : 'text-fg-subtle opacity-100 hover:text-fg sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100',
          )}
        >
          {p.pinned ? <Pin className="h-3.5 w-3.5 fill-current" /> : <Pin className="h-3.5 w-3.5" />}
        </button>
      ) : null}
    </div>
  )
}

/** Big jacket card for pinned scores. */
export function FeatureScoreCard(p: ScoreCardProps) {
  const { bi } = useI18n()
  const rank = rankLabel(p.game, p.score)
  return (
    <div className="group relative isolate overflow-hidden rounded-xl border border-border bg-zinc-900 text-white">
      <div className="absolute inset-0 -z-10 scale-110 opacity-60 blur-xl">
        <MusicJacket musicId={p.musicId} game={p.game} meta={p.meta} className="h-full w-full rounded-none border-0" />
      </div>
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/45 to-black/10" />
      <div className="flex items-start gap-3 p-3.5">
        <MusicJacket musicId={p.musicId} game={p.game} meta={p.meta} size="lg" className="h-[72px] w-[72px] border-white/20 shadow-lg" />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="truncate text-sm font-semibold" title={p.meta?.name}>
            {p.meta?.name ?? `#${p.musicId}`}
          </div>
          <div className="truncate text-[11px] text-white/60">{p.meta?.artist ?? ''}</div>
          <div className="flex items-center gap-1">
            <DifficultyBadge game={p.game} level={p.level} chartLv={p.chartLv} />
            <ComboBadges game={p.game} fc={p.fc} ap={p.ap} dark />
          </div>
        </div>
      </div>
      <div className="flex items-end justify-between gap-2 px-3.5 pb-3">
        <div className="font-mono text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">{fmtAccuracy(p.game, p.score)}</div>
        <div className="text-right leading-tight">
          <div className={cn('text-lg font-black italic tracking-tight', rank.startsWith('SSS') ? 'text-amber-300' : 'text-white')}>{rank}</div>
          {p.rating != null ? (
            <div className="font-mono text-[10px] text-white/60 tabular-nums">
              {bi('单曲', 'Chart')} {fmtChartRating(p.game, p.rating)}
            </div>
          ) : null}
        </div>
      </div>
      {p.onTogglePin ? (
        <button
          type="button"
          onClick={p.onTogglePin}
          aria-label={bi('取消置顶', 'Unpin')}
          title={bi('取消置顶', 'Unpin')}
          className="absolute right-2 top-2 rounded-md bg-black/30 p-1 text-white/80 opacity-100 transition-opacity hover:text-white sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
        >
          <PinOff className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
  )
}
