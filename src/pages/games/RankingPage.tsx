import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Crown, LocateFixed, Search, Trophy } from 'lucide-react'
import { apiV2 } from '@/api/client'
import type { GenericGameSummary, GenericRankingPlayer } from '@/api/types'
import { GAME_MAP, isGameId, type GameId } from '@/lib/config'
import { useI18n } from '@/lib/i18n'
import { useAuth } from '@/lib/auth'
import { cn } from '@/lib/cn'
import { getLastGame, setLastGame } from '@/lib/games'
import { fmtAccuracy, fmtNumber, fmtRating, fmtRelative } from '@/lib/format'
import { usePageEnter } from '@/lib/motion'
import { GameIcon } from '@/components/GameIcon'
import { PlayerAvatar } from '@/components/Avatar'
import {
  Badge,
  Button,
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

const RANKING_PAGE_SIZE = 100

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

  const { user } = useAuth()
  const derivedGame: GameId = propGame ?? (isGameId(params.game) ? params.game : getLastGame() ?? 'mai2')
  const [game, setGame] = useState<GameId>(derivedGame)
  const [prevDerivedGame, setPrevDerivedGame] = useState(derivedGame)
  if (derivedGame !== prevDerivedGame) {
    setPrevDerivedGame(derivedGame)
    setGame(derivedGame)
  }

  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [focusMe, setFocusMe] = useState(false)
  const pageRef = useRef<HTMLDivElement>(null)
  const meRowRef = useRef<HTMLTableRowElement>(null)

  useEffect(() => {
    if (!embedded) setLastGame(game)
  }, [embedded, game])

  // The signed-in user's own rank, to offer "jump to me".
  const mySummaryQuery = useQuery({
    queryKey: ['game', game, 'summary', user?.username],
    queryFn: () =>
      apiV2<GenericGameSummary>(`/api/v2/game/${game}/user-summary`, {
        query: { username: user?.username },
      }),
    enabled: Boolean(user?.username),
    retry: false,
  })
  const myRank = mySummaryQuery.data?.serverRank || 0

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
  // SorutoDX / AquaDX return 100 players per page.
  const hasMore = (rankingQuery.data?.length ?? 0) >= RANKING_PAGE_SIZE
  const hasServerAvatars = useMemo(
    () =>
      (rankingQuery.data ?? []).some(
        (p) =>
          Boolean(p.profilePicture) ||
          (p.iconId ?? 0) > 0 ||
          (p.characterId ?? 0) > 0 ||
          (p.cardId ?? 0) > 0,
      ),
    [rankingQuery.data],
  )

  const jumpToMe = () => {
    if (!myRank) return
    setSearch('')
    setPage(Math.floor((myRank - 1) / RANKING_PAGE_SIZE))
    setFocusMe(true)
  }

  useEffect(() => {
    if (!focusMe || rankingQuery.isLoading) return
    meRowRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    setFocusMe(false)
  }, [focusMe, rankingQuery.isLoading, rankingQuery.data])

  const isMe = (p: GenericRankingPlayer) => Boolean(user?.username) && p.username === user?.username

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
        <div className="flex items-center gap-3">
          {myRank > 0 ? (
            <Button variant="outline" size="xs" onClick={jumpToMe}>
              <LocateFixed className="h-3 w-3" />
              {bi('我的位置', 'Find me')} #{fmtNumber(myRank)}
            </Button>
          ) : null}
          <span className="text-xs text-fg-subtle tabular-nums">
            {rows.length} {bi('名玩家', 'players')}
          </span>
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
                  <TableRow
                    key={`${p.rank}-${p.username}`}
                    ref={isMe(p) ? meRowRef : undefined}
                    className={cn(isMe(p) && 'bg-accent/10')}
                    aria-current={isMe(p) ? 'true' : undefined}
                  >
                    <TableCell className="font-mono tabular-nums">
                      <span className={`inline-flex items-center gap-1 ${rankCls}`}>
                        {isTop3 ? <Crown className="h-3.5 w-3.5" /> : null}
                        {p.rank}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Link
                        to={`/u/${encodeURIComponent(p.username)}`}
                        className="group inline-flex items-center gap-2.5"
                      >
                        <PlayerAvatar
                          game={game}
                          name={p.name}
                          username={p.username}
                          profilePicture={p.profilePicture}
                          iconId={p.iconId}
                          characterId={p.characterId}
                          cardId={p.cardId}
                          enableLookup={!hasServerAvatars}
                          size="sm"
                        />
                        <span className="flex flex-col min-w-0">
                          <span className="text-sm font-medium text-fg group-hover:underline truncate">
                            {p.name}
                          </span>
                          <span className="text-xs text-fg-subtle truncate">@{p.username}</span>
                        </span>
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
