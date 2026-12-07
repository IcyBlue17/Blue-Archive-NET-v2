import type { ReactNode } from 'react'
import { Award, Clock, Flame, Gamepad2, Medal, Pin, Sparkles, Trophy, Zap, CalendarCheck } from 'lucide-react'
import type { GenericGamePlaylog, GenericGameSummary, MusicMeta, TrendEntry } from '@/api/types'
import type { GameId } from '@/lib/config'
import { fmtAccuracy, fmtDate, fmtNumber, fmtRating, fmtRelative } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { tierOf } from '@/lib/ratingTiers'
import { DifficultyBadge, MusicJacket } from '@/pages/games/shared'
import { ProfileSection, type SectionAccess } from '../ProfileSection'
import { streaks, type ChartBest } from '../profileStats'
import type { PinnedChart } from '../customization'
import { FeatureScoreCard, rankColor, rankLabel } from './ScoreCard'
import { cn } from '@/lib/cn'
import { chusanRating, getMult, ongekiRating } from '@/lib/scoring'

function Tile({ label, value, sub, icon }: { label: string; value: ReactNode; sub?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="min-w-0 rounded-lg border border-border bg-surface p-3">
      <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-fg-muted">
        <span className="truncate">{label}</span>
        {icon ? <span className="shrink-0 text-fg-subtle">{icon}</span> : null}
      </div>
      <div className="mt-1 truncate text-lg font-semibold tracking-tight text-fg tabular-nums">{value}</div>
      {/* Always render the sub line so every tile in a row has the same height. */}
      <div className="mt-0.5 truncate text-[11px] text-fg-subtle tabular-nums">{sub ?? '\u00a0'}</div>
    </div>
  )
}

export function StatsSection({
  access,
  game,
  summary,
}: {
  access: SectionAccess
  game: GameId
  summary: GenericGameSummary
}) {
  const { bi, t, locale } = useI18n()
  const tier = tierOf(game, summary.rating)
  return (
    <ProfileSection id="stats" access={access} title={bi('数据概览', 'Overview', '概要')} icon={<Gamepad2 className="h-4 w-4" />}>
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <Tile
          label={t('metric.rating')}
          value={
            <span className="inline-flex items-center gap-2">
              {fmtRating(game, summary.rating)}
              {tier ? (
                <span
                  className="rounded px-1.5 py-px text-[10px] font-semibold text-white"
                  style={{ background: tier.color }}
                >
                  {locale === 'zh' ? tier.zh : tier.en}
                </span>
              ) : null}
            </span>
          }
          sub={`${t('metric.highest')} ${fmtRating(game, summary.ratingHighest)}`}
          icon={<Trophy className="h-3.5 w-3.5" />}
        />
        <Tile
          label={t('metric.rank')}
          value={summary.serverRank ? `#${fmtNumber(summary.serverRank)}` : '—'}
          sub={summary.name}
          icon={<Medal className="h-3.5 w-3.5" />}
        />
        <Tile
          label={t('metric.plays')}
          value={fmtNumber(summary.plays)}
          sub={`FC ${fmtNumber(summary.fullCombo)} · AP ${fmtNumber(summary.allPerfect)}`}
          icon={<Zap className="h-3.5 w-3.5" />}
        />
        <Tile
          label={t('metric.lastSeen')}
          value={fmtRelative(summary.lastSeen, locale)}
          sub={summary.lastVersion || undefined}
          icon={<Clock className="h-3.5 w-3.5" />}
        />
      </div>
    </ProfileSection>
  )
}

export function RecordsSection({
  access,
  game,
  summary,
  trend,
  best,
  catalog,
}: {
  access: SectionAccess
  game: GameId
  summary: GenericGameSummary
  trend: TrendEntry[]
  best: GenericGamePlaylog | null
  catalog: Record<string, MusicMeta> | undefined
}) {
  const { bi } = useI18n()
  const info = streaks(trend)
  // AquaDX estimates totalPlayTime as plays × 3 (minutes); say it is an estimate.
  const hours = Math.round((summary.totalPlayTime || summary.plays * 3) / 60)
  const bestMeta = best ? catalog?.[String(best.musicId)] : undefined

  return (
    <ProfileSection id="records" access={access} title={bi('个人纪录', 'Personal records', '自己ベスト')} icon={<Award className="h-4 w-4" />}>
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <div className="col-span-2 flex min-w-0 items-center gap-3 rounded-lg border border-border bg-surface p-3">
          {best ? (
            <>
              <MusicJacket musicId={best.musicId} game={game} meta={bestMeta} size="lg" className="h-[52px] w-[52px]" />
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-medium text-fg-muted">{bi('最高单曲成绩', 'Best single score')}</div>
                <div className="truncate text-sm font-semibold text-fg">{bestMeta?.name ?? `#${best.musicId}`}</div>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <DifficultyBadge game={game} level={best.level} chartLv={bestMeta?.notes?.[best.level]?.lv} />
                  <span className="whitespace-nowrap text-[11px] text-fg-subtle tabular-nums">{fmtDate(best.playDate)}</span>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div className="font-mono text-base font-semibold text-fg tabular-nums sm:text-lg">{fmtAccuracy(game, best.achievement)}</div>
                <div className={cn('text-[11px] font-bold', rankColor(rankLabel(game, best.achievement)))}>{rankLabel(game, best.achievement)}</div>
              </div>
            </>
          ) : (
            <span className="text-xs text-fg-subtle">{bi('还没有游玩记录', 'No plays yet')}</span>
          )}
        </div>
        <Tile
          label={bi('最长连续游玩', 'Longest streak')}
          value={`${info.longest} ${bi('天', 'days')}`}
          sub={info.longestEnd ? bi(`截至 ${info.longestEnd}`, `ended ${info.longestEnd}`) : undefined}
          icon={<Flame className="h-3.5 w-3.5" />}
        />
        <Tile
          label={bi('总游玩次数', 'Total plays')}
          value={fmtNumber(summary.plays)}
          sub={bi(`${fmtNumber(info.activeDays)} 个活跃日`, `${fmtNumber(info.activeDays)} active days`)}
          icon={<Zap className="h-3.5 w-3.5" />}
        />
        <Tile
          label={bi('总游玩时长', 'Time played')}
          value={`≈ ${fmtNumber(hours)} ${bi('小时', 'h')}`}
          sub={bi('按每首 3 分钟估算', 'est. 3 min per song')}
          icon={<Clock className="h-3.5 w-3.5" />}
        />
        <Tile
          label={bi('单日最多', 'Busiest day')}
          value={info.busiestDay ? `${info.busiestDay.plays} ${bi('首', 'plays')}` : '—'}
          sub={info.busiestDay?.date}
          icon={<CalendarCheck className="h-3.5 w-3.5" />}
        />
        <Tile
          label={bi('最大连击', 'Max combo')}
          value={fmtNumber(summary.maxCombo)}
          icon={<Sparkles className="h-3.5 w-3.5" />}
        />
        <Tile
          label={bi('首次游玩', 'First played')}
          value={fmtDate(summary.joined)}
          sub={daysSince(summary.joined, bi)}
          icon={<CalendarCheck className="h-3.5 w-3.5" />}
        />
      </div>
    </ProfileSection>
  )
}

function daysSince(date: string, bi: (zh: string, en: string) => string): string | undefined {
  const t = Date.parse(date)
  if (!Number.isFinite(t)) return undefined
  const days = Math.floor((Date.now() - t) / 86_400_000)
  return bi(`已经 ${days} 天`, `${days} days ago`)
}

function chartRating(game: GameId, lv: number | undefined, score: number): number | undefined {
  if (lv == null) return undefined
  if (game === 'mai2') return Math.floor(lv * Number(getMult(score, 'mai2')[1]) * (Math.min(100.5, score / 10000) / 100))
  if (game === 'chu3') return Math.floor(chusanRating(lv, score)) / 100
  if (game === 'ongeki') return Math.floor(ongekiRating(lv, score) * 100) / 100
  return undefined
}

export function PinnedSection({
  access,
  game,
  pinned,
  bests,
  catalog,
  onUnpin,
}: {
  access: SectionAccess
  game: GameId
  pinned: PinnedChart[]
  bests: ChartBest[]
  catalog: Record<string, MusicMeta> | undefined
  onUnpin?: (chart: PinnedChart) => void
}) {
  const { bi } = useI18n()
  const map = new Map(bests.map((b) => [`${b.musicId}:${b.level}`, b]))
  const cards = pinned.flatMap((p) => {
    const b = map.get(`${p.musicId}:${p.level}`)
    return b ? [{ p, b }] : []
  })
  if (cards.length === 0 && !access.editing) return null

  return (
    <ProfileSection id="pinned" access={access} title={bi('置顶成绩', 'Pinned scores', 'ピン留め')} icon={<Pin className="h-4 w-4" />}>
      {cards.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border py-6 text-center text-xs text-fg-subtle">
          {bi('在下方「最好成绩」的卡片上点图钉，就能把得意的成绩放到这里。', 'Use the pin on a Best score card to feature it here.')}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map(({ p, b }) => {
            const meta = catalog?.[String(p.musicId)]
            const lv = meta?.notes?.[p.level]?.lv
            return (
              <FeatureScoreCard
                key={`${p.musicId}:${p.level}`}
                game={game}
                musicId={p.musicId}
                level={p.level}
                score={b.score}
                meta={meta}
                chartLv={lv}
                rating={chartRating(game, lv, b.score)}
                fc={b.fc}
                ap={b.ap}
                onTogglePin={onUnpin ? () => onUnpin(p) : undefined}
              />
            )
          })}
        </div>
      )}
    </ProfileSection>
  )
}
