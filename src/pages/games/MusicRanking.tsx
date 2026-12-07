import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BarChart3, Trophy } from 'lucide-react'
import type { MusicMeta } from '@/api/types'
import type { GameId } from '@/lib/config'
import { cn } from '@/lib/cn'
import { fmtAccuracy, fmtNumber, levelLabel } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { PlayerAvatar } from '@/components/Avatar'
import {
  Badge,
  Button,
  EmptyState,
  Sheet,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui'
import { DifficultyBadge, chu3ScoreRankLabel, getMusicMeta, mai2ScoreRankLabel, rankTone } from './shared'
import { hasMusicRanking, useMusicStats, type RankEntry, type RankLevel, type RankedGame } from './musicStats'

function scoreRankLabel(game: RankedGame, rank: number) {
  return game === 'mai2' ? mai2ScoreRankLabel(rank) : chu3ScoreRankLabel(rank)
}

function PlayerCell({ game, entry }: { game: RankedGame; entry: RankEntry }) {
  const { bi } = useI18n()
  if (entry.anonymous || !entry.userName) {
    return <span className="text-fg-subtle">{bi('匿名', 'Anonymous', '匿名')}</span>
  }
  return (
    <div className="flex min-w-0 items-center gap-2">
      <PlayerAvatar
        game={game}
        name={entry.userName}
        username={entry.username}
        profilePicture={entry.profilePicture}
        iconId={entry.iconId}
        characterId={entry.characterId}
        size="xs"
      />
      {entry.username ? (
        <Link to={`/u/${encodeURIComponent(entry.username)}`} className="truncate hover:underline">
          {entry.userName}
        </Link>
      ) : (
        <span className="truncate">{entry.userName}</span>
      )}
    </div>
  )
}

function rankMedal(rank: number) {
  if (rank === 1) return 'text-amber-500'
  if (rank === 2) return 'text-slate-400'
  if (rank === 3) return 'text-orange-600 dark:text-orange-400'
  return 'text-fg-subtle'
}

function LeaderboardTable({ game, rows }: { game: RankedGame; rows: RankEntry[] }) {
  const { bi, t } = useI18n()
  return (
    <Table>
      <TableHead>
        <TableRow>
          <TableHeader className="w-10">#</TableHeader>
          <TableHeader>{bi('玩家', 'Player', 'プレイヤー')}</TableHeader>
          <TableHeader className="text-right">{game === 'mai2' ? t('metric.accuracy') : t('metric.score')}</TableHeader>
          <TableHeader className="hidden text-right sm:table-cell">{game === 'mai2' ? 'DX' : bi('评级', 'Rank', 'ランク')}</TableHeader>
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((entry) => {
          const rankStr = scoreRankLabel(game, entry.scoreRank)
          return (
            <TableRow key={entry.rank}>
              <TableCell className={cn('font-mono font-semibold tabular-nums', rankMedal(entry.rank))}>#{entry.rank}</TableCell>
              <TableCell className="max-w-[180px] font-medium">
                <PlayerCell game={game} entry={entry} />
              </TableCell>
              <TableCell className="text-right">
                <div className="font-mono font-semibold tabular-nums">{fmtAccuracy(game, entry.score)}</div>
                {entry.clear ? (
                  <div className="text-[10px] font-semibold tracking-wide text-fg-subtle">{entry.clear}</div>
                ) : null}
              </TableCell>
              <TableCell className="hidden text-right sm:table-cell">
                {game === 'mai2' ? (
                  <span className="font-mono tabular-nums text-fg-muted">{fmtNumber(entry.dx ?? 0)}</span>
                ) : (
                  <Badge tone={rankTone(rankStr)} mono>
                    {rankStr}
                  </Badge>
                )}
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-surface p-2.5">
      <div className="text-[11px] text-fg-subtle">{label}</div>
      <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums">{value}</div>
    </div>
  )
}

function LevelStats({ game, lv, chartLv }: { game: RankedGame; lv: RankLevel; chartLv?: number }) {
  const { bi } = useI18n()
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <DifficultyBadge game={game} level={lv.level} chartLv={chartLv} />
        <div className="flex flex-wrap items-center gap-1.5">
          {lv.clears.map((c) => (
            <Badge key={c.label} tone="neutral" mono>
              {c.label} {fmtNumber(c.count)}
            </Badge>
          ))}
          {lv.myRank != null ? (
            <Badge tone="accent" mono>
              {bi('我的排名', 'My Rank', '自分の順位')} #{lv.myRank}
            </Badge>
          ) : null}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatTile label={bi('游玩次数', 'Plays', 'プレイ回数')} value={fmtNumber(lv.plays)} />
        <StatTile label={bi('玩家数', 'Players', 'プレイヤー数')} value={fmtNumber(lv.players)} />
        <StatTile label={game === 'mai2' ? bi('平均达成率', 'Avg', '平均') : bi('平均分', 'Avg', '平均')} value={fmtAccuracy(game, lv.avg)} />
        <StatTile label={game === 'mai2' ? bi('最高达成率', 'Max', '最高') : bi('最高分', 'Max', '最高')} value={fmtAccuracy(game, lv.max)} />
      </div>
      {lv.leaderboard.length > 0 ? <LeaderboardTable game={game} rows={lv.leaderboard} /> : null}
    </div>
  )
}

/** Full nationwide stats for one song, every chart, in a side sheet. */
export function MusicRankingSheet({
  game,
  musicId,
  catalog,
  focusLevel,
  onClose,
}: {
  game: GameId
  musicId: number | null
  catalog: Record<string, MusicMeta> | undefined
  focusLevel?: number | null
  onClose: () => void
}) {
  const { bi } = useI18n()
  const open = musicId != null && hasMusicRanking(game)
  const query = useMusicStats(game, open ? musicId : null, 20)
  const meta = getMusicMeta(catalog, musicId ?? 0)
  const levels = useMemo(() => {
    const all = query.data ?? []
    if (focusLevel == null) return all
    // The chart the user clicked first, then the rest.
    return [...all].sort((a, b) => Number(b.level === focusLevel) - Number(a.level === focusLevel))
  }, [query.data, focusLevel])

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={meta?.name ?? `Music #${musicId ?? ''}`}
      subtitle={
        <span className="inline-flex items-center gap-1.5">
          <Trophy className="h-3.5 w-3.5" />
          {bi('全服排行', 'Server ranking', 'サーバーランキング')}
          {meta?.artist ? <span className="text-fg-subtle">· {meta.artist}</span> : null}
        </span>
      }
      width="lg"
    >
      {query.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : levels.length > 0 && hasMusicRanking(game) ? (
        <div className="space-y-6">
          {levels.map((lv) => (
            <LevelStats key={lv.level} game={game} lv={lv} chartLv={meta?.notes?.[lv.level]?.lv} />
          ))}
        </div>
      ) : (
        <EmptyState
          title={query.isError ? bi('读取全服排行失败', 'Failed to load the ranking', 'ランキングを読み込めませんでした') : bi('这首歌还没有人打过', 'Nobody has played this song yet', 'まだ誰もプレイしていません')}
        />
      )}
    </Sheet>
  )
}

/**
 * Compact ranking block (keyed by song in the parent, so the chart choice resets) for the song library detail panel: one chart at a time,
 * top five, the viewer's own place, and a button for the full sheet.
 */
export function MusicRankingCard({
  game,
  musicId,
  preferLevels,
  onOpenFull,
}: {
  game: RankedGame
  musicId: number
  /** Charts in display order; the hardest one with data is shown first. */
  preferLevels: number[]
  onOpenFull: (level: number) => void
}) {
  const { bi } = useI18n()
  const query = useMusicStats(game, musicId, 20)
  const [picked, setPicked] = useState<number | null>(null)

  const order = useMemo(() => {
    const levels = query.data ?? []
    const byLevel = new Map(levels.map((lv) => [lv.level, lv]))
    const known = preferLevels.filter((l) => byLevel.has(l))
    const rest = levels.map((lv) => lv.level).filter((l) => !known.includes(l))
    return [...known, ...rest].map((l) => byLevel.get(l)!)
  }, [query.data, preferLevels])

  // Default to the hardest standard chart that has scores (MASTER over ULTIMA / WORLD'S END).
  const fallback =
    [...order].reverse().find((lv) => lv.level <= 3 && lv.leaderboard.length > 0) ?? order[order.length - 1]
  const current = order.find((lv) => lv.level === picked) ?? fallback

  return (
    <div className="space-y-3 rounded-lg border border-border p-3">
      <div className="flex items-center justify-between gap-2">
        <h4 className="inline-flex items-center gap-1.5 text-sm font-semibold text-fg">
          <Trophy className="h-4 w-4 text-amber-500" />
          {bi('全服排行', 'Server ranking', 'サーバーランキング')}
        </h4>
        {current ? (
          <Button size="xs" variant="ghost" onClick={() => onOpenFull(current.level)}>
            <BarChart3 className="h-3 w-3" />
            {bi('完整排行', 'Full ranking', '全順位')}
          </Button>
        ) : null}
      </div>

      {query.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-7 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : query.isError ? (
        <p className="text-sm text-fg-subtle">{bi('读取全服排行失败', 'Failed to load the ranking', 'ランキングを読み込めませんでした')}</p>
      ) : !current ? (
        <p className="text-sm text-fg-subtle">{bi('这首歌还没有人打过', 'Nobody has played this song yet', 'まだ誰もプレイしていません')}</p>
      ) : (
        <>
          {order.length > 1 ? (
            <div className="flex flex-wrap gap-1" role="tablist">
              {order.map((lv) => (
                <button
                  key={lv.level}
                  type="button"
                  role="tab"
                  aria-selected={lv.level === current.level}
                  onClick={() => setPicked(lv.level)}
                  className={cn(
                    'cursor-pointer rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors',
                    lv.level === current.level ? 'bg-fg text-surface' : 'bg-surface-subtle text-fg-muted hover:text-fg',
                  )}
                >
                  {levelLabel(game, lv.level)}
                </button>
              ))}
            </div>
          ) : null}
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-fg-subtle tabular-nums">
            <span>{bi(`${fmtNumber(current.players)} 人`, `${fmtNumber(current.players)} players`, `${fmtNumber(current.players)}人`)}</span>
            <span>{bi(`${fmtNumber(current.plays)} 次`, `${fmtNumber(current.plays)} plays`, `${fmtNumber(current.plays)}回`)}</span>
            <span>
              {bi('最高', 'Max', '最高')} {fmtAccuracy(game, current.max)}
            </span>
            {current.myRank != null ? (
              <span className="font-semibold text-accent">
                {bi('我的排名', 'My rank', '自分の順位')} #{current.myRank} / {fmtNumber(current.players)}
              </span>
            ) : null}
          </div>
          <ol className="space-y-1">
            {current.leaderboard.slice(0, 5).map((entry) => (
              <li key={entry.rank} className="flex items-center gap-2 text-sm">
                <span className={cn('w-7 shrink-0 font-mono text-xs font-semibold tabular-nums', rankMedal(entry.rank))}>
                  #{entry.rank}
                </span>
                <div className="min-w-0 flex-1">
                  <PlayerCell game={game} entry={entry} />
                </div>
                {entry.clear ? <span className="text-[10px] font-semibold text-fg-subtle">{entry.clear}</span> : null}
                <span className="font-mono text-xs font-semibold tabular-nums text-fg">{fmtAccuracy(game, entry.score)}</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  )
}
