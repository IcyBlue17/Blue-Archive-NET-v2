import { useMemo, useState } from 'react'
import { ChevronDown, History, MapPin, Music2, Star, TrendingUp } from 'lucide-react'
import type { GenericGamePlaylog, MusicMeta } from '@/api/types'
import type { GameId } from '@/lib/config'
import { fmtAccuracy, fmtNumber, fmtRating } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { ratingTiers } from '@/lib/ratingTiers'
import { cn } from '@/lib/cn'
import { Button } from '@/components/ui'
import { DifficultyBadge, MusicJacket } from '@/pages/games/shared'
import { ProfileSection, type SectionAccess } from '../ProfileSection'
import { isAllPerfectLog, parsePlayTime, timeline, topPlaces, topSongs } from '../profileStats'
import { apLabel, rankColor, rankLabel } from './ScoreCard'

function fmtDayHeading(date: string, locale: 'zh' | 'en' | 'ja'): string {
  const d = new Date(`${date}T00:00:00`)
  if (Number.isNaN(d.getTime())) return date
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const diff = Math.round((today.getTime() - d.getTime()) / 86_400_000)
  const rel =
    diff === 0
      ? { zh: '今天', en: 'Today', ja: '今日' }[locale]
      : diff === 1
        ? { zh: '昨天', en: 'Yesterday', ja: '昨日' }[locale]
        : null
  const wd = d.toLocaleDateString(locale === 'zh' ? 'zh-CN' : locale === 'ja' ? 'ja-JP' : 'en-US', { weekday: 'short' })
  return rel ? `${rel} · ${date.slice(5)}` : `${date.slice(5)} ${wd}`
}

export function TimelineSection({
  access,
  game,
  logs,
  catalog,
}: {
  access: SectionAccess
  game: GameId
  logs: GenericGamePlaylog[]
  catalog: Record<string, MusicMeta> | undefined
}) {
  const { bi, locale } = useI18n()
  const [dayLimit, setDayLimit] = useState(4)
  const days = useMemo(() => timeline(game, logs, dayLimit), [game, logs, dayLimit])
  const tiers = ratingTiers(game)
  const hasMore = useMemo(() => {
    const all = new Set(logs.map((l) => (l.userPlayDate ?? l.playDate).slice(0, 10)))
    return all.size > dayLimit
  }, [logs, dayLimit])

  return (
    <ProfileSection
      id="timeline"
      access={access}
      title={bi('最近游玩', 'Recent activity', '最近のプレイ')}
      icon={<History className="h-4 w-4" />}
    >
      {days.length === 0 ? (
        <div className="py-8 text-center text-xs text-fg-subtle">{bi('还没有游玩记录', 'No plays yet')}</div>
      ) : (
        <ol className="relative space-y-5 before:absolute before:bottom-2 before:left-[5px] before:top-2 before:w-px before:bg-border">
          {days.map((day) => {
            const highlights = day.events.filter((e) => e.newRecord || e.tierUp != null).length
            return (
              <li key={day.date} className="relative pl-6">
                <span className="absolute left-0 top-1 h-[11px] w-[11px] rounded-full border-2 border-[var(--pa)] bg-surface" />
                <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <h3 className="text-xs font-semibold text-fg">{fmtDayHeading(day.date, locale)}</h3>
                  <span className="text-[11px] text-fg-subtle tabular-nums">
                    {day.plays} {bi('首', 'plays')}
                    {highlights > 0 ? ` · ${highlights} ${bi('个亮点', 'highlights')}` : ''}
                    {' · '}Rating {fmtRating(game, day.ratingAfter)}
                  </span>
                </div>
                <ul className="space-y-1.5">
                  {day.events.map(({ log, newRecord, tierUp, delta }) => {
                    const meta = catalog?.[String(log.musicId)]
                    const rank = rankLabel(game, log.achievement)
                    const t = parsePlayTime(log.userPlayDate ?? log.playDate)
                    return (
                      <li
                        key={`${log.id ?? ''}-${log.playDate}-${log.musicId}-${log.level}`}
                        className={cn(
                          'flex items-center gap-2.5 rounded-lg border p-2',
                          tierUp != null ? 'border-[var(--pa)]/40 bg-[color-mix(in_srgb,var(--pa)_6%,transparent)]' : 'border-border',
                        )}
                      >
                        <MusicJacket musicId={log.musicId} game={game} meta={meta} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-medium text-fg">{meta?.name ?? `#${log.musicId}`}</span>
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1">
                            <DifficultyBadge game={game} level={log.level} />
                            {newRecord ? (
                              <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/12 px-1 py-px text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                                <Star className="h-2.5 w-2.5 fill-current" />
                                {bi('新纪录', 'New record')}
                              </span>
                            ) : null}
                            {tierUp != null ? (
                              <span
                                className="inline-flex items-center gap-0.5 rounded px-1 py-px text-[10px] font-semibold text-white"
                                style={{ background: tiers[tierUp]?.color }}
                              >
                                <TrendingUp className="h-2.5 w-2.5" />
                                {bi('升段', 'Tier up')} · {locale === 'zh' ? tiers[tierUp]?.zh : tiers[tierUp]?.en}
                              </span>
                            ) : null}
                            {isAllPerfectLog(log) ? (
                              <span className="rounded bg-gradient-to-r from-amber-400 to-pink-500 px-1 py-px text-[10px] font-bold text-white">
                                {apLabel(game)}
                              </span>
                            ) : log.isFullCombo ? (
                              <span className="rounded bg-surface-subtle px-1 py-px text-[10px] font-bold text-fg-muted">FC</span>
                            ) : null}
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="font-mono text-xs text-fg tabular-nums">
                            {fmtAccuracy(game, log.achievement)} <span className={cn('font-semibold', rankColor(rank))}>{rank}</span>
                          </div>
                          <div className="text-[10px] text-fg-subtle tabular-nums">
                            {delta > 0 ? (
                              <span className="font-medium text-success">+{fmtRating(game, delta)} · </span>
                            ) : null}
                            {Number.isFinite(t)
                              ? new Date(t).toLocaleTimeString(locale === 'en' ? 'en-US' : 'zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
                              : ''}
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ul>
                {day.plays > day.events.length ? (
                  <p className="mt-1 text-[11px] text-fg-subtle">
                    {bi(`另有 ${day.plays - day.events.length} 首未展开`, `+${day.plays - day.events.length} more plays`)}
                  </p>
                ) : null}
              </li>
            )
          })}
        </ol>
      )}
      {hasMore ? (
        <div className="mt-4 flex justify-center">
          <Button size="sm" variant="ghost" onClick={() => setDayLimit((n) => n + 4)}>
            <ChevronDown className="h-3.5 w-3.5" />
            {bi('更早的游玩', 'Earlier days')}
          </Button>
        </div>
      ) : null}
    </ProfileSection>
  )
}

export function TopSection({
  access,
  game,
  logs,
  catalog,
}: {
  access: SectionAccess
  game: GameId
  logs: GenericGamePlaylog[]
  catalog: Record<string, MusicMeta> | undefined
}) {
  const { bi } = useI18n()
  const songs = useMemo(() => topSongs(logs, 6), [logs])
  const places = useMemo(() => topPlaces(logs, 5), [logs])
  const maxSong = songs[0]?.plays ?? 1
  const maxPlace = places[0]?.plays ?? 1

  return (
    <ProfileSection id="top" access={access} title={bi('最常玩', 'Most played', 'よく遊ぶ')} icon={<Music2 className="h-4 w-4" />}>
      <div className="grid gap-5 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="min-w-0">
          <h3 className="mb-2 text-[11px] font-medium uppercase tracking-wider text-fg-subtle">{bi('曲目', 'Songs')}</h3>
          {songs.length === 0 ? (
            <p className="text-xs text-fg-subtle">—</p>
          ) : (
            <ol className="space-y-2">
              {songs.map((s, i) => {
                const meta = catalog?.[String(s.musicId)]
                return (
                  <li key={s.musicId} className="flex items-center gap-2.5">
                    <span className="w-4 text-right font-mono text-[11px] text-fg-subtle tabular-nums">{i + 1}</span>
                    <MusicJacket musicId={s.musicId} game={game} meta={meta} size="sm" />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-medium text-fg">{meta?.name ?? `#${s.musicId}`}</span>
                        <span className="shrink-0 font-mono text-[11px] text-fg-muted tabular-nums">
                          {fmtNumber(s.plays)} {bi('次', '×')}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-subtle">
                          <div className="h-full rounded-full bg-[var(--pa)]" style={{ width: `${(s.plays / maxSong) * 100}%` }} />
                        </div>
                        <DifficultyBadge game={game} level={s.level} />
                      </div>
                    </div>
                  </li>
                )
              })}
            </ol>
          )}
        </div>
        <div className="min-w-0">
          <h3 className="mb-2 text-[11px] font-medium uppercase tracking-wider text-fg-subtle">{bi('店铺', 'Arcades')}</h3>
          {places.length === 0 ? (
            <p className="text-xs text-fg-subtle">{bi('游玩记录里没有店铺名', 'No arcade names in the play logs')}</p>
          ) : (
            <ol className="space-y-2.5">
              {places.map((p) => (
                <li key={p.name} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex min-w-0 items-center gap-1.5 font-medium text-fg">
                      <MapPin className="h-3 w-3 shrink-0 text-fg-subtle" />
                      <span className="truncate">{p.name}</span>
                    </span>
                    <span className="shrink-0 text-[11px] text-fg-muted tabular-nums">
                      {fmtNumber(p.plays)} {bi('首', 'plays')} · {p.days} {bi('天', 'd')}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-surface-subtle">
                    <div
                      className="h-full rounded-full bg-[color-mix(in_srgb,var(--pa)_60%,transparent)]"
                      style={{ width: `${(p.plays / maxPlace) * 100}%` }}
                    />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </ProfileSection>
  )
}
