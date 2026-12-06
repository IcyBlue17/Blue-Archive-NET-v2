import { useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Crown, Search, Trophy } from 'lucide-react'
import { apiV2 } from '@/api/client'
import type { GenericRankingPlayer } from '@/api/types'
import { GAME_MAP, isGameId, type GameId } from '@/lib/config'
import { useI18n } from '@/lib/i18n'
import { fmtAccuracy, fmtNumber, fmtRating, fmtRelative } from '@/lib/format'
import { usePageEnter } from '@/lib/motion'
import { GameIcon } from '@/components/GameIcon'
import {
  Badge,
  EmptyState,
  Input,
  PageHeader,
  Pagination,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
} from '@/components/ui'
import { GameSwitcher } from './shared'

export function RankingPage({
  embedded = false,
  game: propGame,
}: {
  embedded?: boolean
  game?: GameId
} = {}) {
  const params = useParams<{ game?: string }>()
  const location = useLocation()
  const navigate = useNavigate()
  const { bi, locale, t } = useI18n()

  const derivedGame: GameId = propGame ?? (isGameId(params.game) ? params.game : 'mai2')
  const [game, setGame] = useState<GameId>(derivedGame)
  const [prevDerivedGame, setPrevDerivedGame] = useState(derivedGame)
  if (derivedGame !== prevDerivedGame) {
    setPrevDerivedGame(derivedGame)
    setGame(derivedGame)
  }

  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const pageRef = useRef<HTMLDivElement>(null)

  const rankingQuery = useQuery({
    queryKey: ['game', game, 'ranking', page],
    queryFn: () =>
      apiV2<GenericRankingPlayer[]>(`/api/v2/game/${game}/ranking`, {
        query: { page },
      }),
  })

  const handleGameChange = (next: GameId) => {
    setGame(next)
    setPage(0)
    if (location.pathname.startsWith('/games/')) {
      navigate(`/games/${next}/ranking`)
    } else if (location.pathname.startsWith('/ranking/')) {
      navigate(`/ranking/${next}`)
    }
  }

  const rows = useMemo(() => {
    const list = rankingQuery.data ?? []
    const q = search.trim().toLowerCase()
    if (!q) return list
    return list.filter(
      (p) => p.name.toLowerCase().includes(q) || p.username.toLowerCase().includes(q),
    )
  }, [rankingQuery.data, search])

  const meta = GAME_MAP[game]
  const hasMore = (rankingQuery.data?.length ?? 0) >= 50

  usePageEnter(pageRef, [embedded ? 'embedded' : game])

  return (
    <div ref={pageRef} className="space-y-5">
      {!embedded ? (
        <PageHeader
          title={bi('全服排行榜', 'Server Leaderboard')}
          badge={
            <div className="flex items-center gap-2">
              <GameIcon game={game} size={20} />
              <Badge tone="neutral" mono>
                {meta.name}
              </Badge>
            </div>
          }
          actions={<GameSwitcher value={game} onChange={handleGameChange} />}
        />
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="w-full sm:w-72">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leadingIcon={<Search className="h-3.5 w-3.5" />}
            placeholder={bi('筛选玩家名或用户名...', 'Filter player or username...')}
          />
        </div>
        <div className="text-xs text-fg-subtle tabular-nums">
          {rows.length} {bi('名玩家', 'players')}
        </div>
      </div>

      {rankingQuery.isLoading ? (
        <TableSkeleton rows={8} cols={6} />
      ) : rows.length === 0 ? (
        <EmptyState icon={<Trophy className="h-6 w-6" />} title={bi('暂无排行数据', 'No ranking entries')} />
      ) : (
        <>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeader className="w-16">#</TableHeader>
                <TableHeader>{bi('玩家', 'Player')}</TableHeader>
                <TableHeader className="text-right">{t('metric.rating')}</TableHeader>
                <TableHeader className="text-right">
                  {game === 'mai2' ? t('metric.accuracy') : bi('平均分', 'Avg Score')}
                </TableHeader>
                <TableHeader className="text-right">FC</TableHeader>
                <TableHeader className="text-right">{game === 'chu3' ? 'AJ' : 'AP'}</TableHeader>
                <TableHeader className="text-right">{t('metric.lastSeen')}</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((p) => {
                const isTop3 = p.rank <= 3
                const rankCls =
                  p.rank === 1
                    ? 'text-amber-500 font-semibold'
                    : p.rank === 2
                      ? 'text-zinc-400 font-semibold'
                      : p.rank === 3
                        ? 'text-orange-500 font-semibold'
                        : 'text-fg-subtle'
                return (
                  <TableRow key={`${p.rank}-${p.username}`}>
                    <TableCell className="font-mono tabular-nums">
                      <span className={`inline-flex items-center gap-1 ${rankCls}`}>
                        {isTop3 ? <Crown className="h-3.5 w-3.5" /> : null}
                        {p.rank}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Link
                        to={`/u/${encodeURIComponent(p.username)}`}
                        className="group inline-flex flex-col"
                      >
                        <span className="text-sm font-medium text-fg group-hover:underline">
                          {p.name}
                        </span>
                        <span className="text-xs font-mono text-fg-subtle">@{p.username}</span>
                      </Link>
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums font-semibold text-fg">
                      {fmtRating(game, p.rating)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-fg-muted">
                      {fmtAccuracy(game, p.accuracy)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-fg-muted">
                      {fmtNumber(p.fullCombo)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-fg-muted">
                      {fmtNumber(p.allPerfect)}
                    </TableCell>
                    <TableCell className="text-right text-xs text-fg-subtle tabular-nums whitespace-nowrap">
                      {fmtRelative(p.lastSeen, locale)}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>

          <Pagination
            page={page}
            totalPages={hasMore ? page + 2 : page + 1}
            onPageChange={(next) => setPage(Math.max(0, next))}
          />
        </>
      )}
    </div>
  )
}
