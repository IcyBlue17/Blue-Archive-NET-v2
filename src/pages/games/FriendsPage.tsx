import { useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeftRight, Star, Trash2, UserPlus, Users } from 'lucide-react'
import { apiSdx, apiV2 } from '@/api/client'
import type {
  Chu3RivalEntry,
  Mai2RivalCompare,
  Mai2RivalEntry,
  OngekiRivalEntry,
} from '@/api/types'
import type { GameId } from '@/lib/config'
import { useI18n } from '@/lib/i18n'
import { fmtAccuracy, fmtNumber, fmtRating, fmtRelative } from '@/lib/format'
import { usePageEnter } from '@/lib/motion'
import { GameIcon } from '@/components/GameIcon'
import { PlayerAvatar } from '@/components/Avatar'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  PageSkeleton,
  Pagination,
  Select,
  Sheet,
  Skeleton,
  Stat,
  StatGrid,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from '@/components/ui'
import {
  DifficultyBadge,
  GameSwitcher,
  MusicJacket,
  getErrMessage,
  getMusicMeta,
  useMusicCatalog,
} from './shared'

type RivalGame = 'chu3' | 'mai2' | 'ongeki'

const COMPARE_PAGE_SIZE = 20

function resolveRivalGame(paramGame?: string, pathname = ''): RivalGame {
  if (paramGame === 'mai2' || paramGame === 'chu3' || paramGame === 'ongeki') return paramGame
  if (pathname.includes('/mai2')) return 'mai2'
  if (pathname.includes('/ongeki')) return 'ongeki'
  return 'chu3'
}

/** The server allows this many rivals per game. */
const RIVAL_MAX = 3

export function FriendsPage({
  embedded = false,
  game: propGame,
}: {
  embedded?: boolean
  game?: RivalGame
} = {}) {
  const params = useParams<{ game?: string }>()
  const location = useLocation()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { bi, locale, t } = useI18n()

  const derived = propGame ?? resolveRivalGame(params.game, location.pathname)
  const [game, setGame] = useState<RivalGame>(derived)
  const [prevDerived, setPrevDerived] = useState(derived)
  if (derived !== prevDerived) {
    setPrevDerived(derived)
    setGame(derived)
  }

  const [addUsername, setAddUsername] = useState('')
  const [compareRivalId, setCompareRivalId] = useState<number | null>(null)
  const [compareFilter, setCompareFilter] = useState<'all' | 'win' | 'lose' | 'draw'>('all')
  const [comparePage, setComparePage] = useState(0)

  const mai2Catalog = useMusicCatalog('mai2')

  const chu3Query = useQuery({
    queryKey: ['rivals', 'chu3'],
    queryFn: async () => (await apiSdx<{ items: Chu3RivalEntry[] }>('/api/sdx/game/chu3/rivals')).items,
    enabled: game === 'chu3',
  })

  const mai2Query = useQuery({
    queryKey: ['rivals', 'mai2'],
    queryFn: async () => (await apiSdx<{ items: Mai2RivalEntry[] }>('/api/sdx/game/mai2/rivals')).items,
    enabled: game === 'mai2',
  })

  const ongekiQuery = useQuery({
    queryKey: ['rivals', 'ongeki'],
    queryFn: () => apiV2<OngekiRivalEntry[]>('/api/v2/game/ongeki/rival/list'),
    enabled: game === 'ongeki',
  })

  const compareQuery = useQuery({
    queryKey: ['rivals', 'mai2', 'compare', compareRivalId],
    queryFn: () =>
      apiSdx<Mai2RivalCompare>(`/api/sdx/game/mai2/rivals/${compareRivalId ?? 0}/compare`),
    enabled: game === 'mai2' && compareRivalId != null,
  })

  const addMut = useMutation({
    mutationFn: (username: string) =>
      game === 'ongeki'
        ? apiV2(`/api/v2/game/${game}/rival/add`, { query: { username } })
        : apiSdx(`/api/sdx/game/${game}/rivals`, { method: 'POST', body: { username } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['rivals', game] })
      setAddUsername('')
      toast.success(bi('已添加Rivals', 'Rival added'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const removeMut = useMutation({
    mutationFn: (id: number) =>
      game === 'ongeki'
        ? apiV2(`/api/v2/game/${game}/rival/remove`, { query: { rivalExtId: id } })
        : apiSdx(`/api/sdx/game/${game}/rivals/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['rivals', game] })
      toast.success(bi('已移除Rivals', 'Rival removed'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const chu3FavMut = useMutation({
    mutationFn: ({ rivalExtId, isFavorite }: { rivalExtId: number; isFavorite: boolean }) =>
      apiSdx(`/api/sdx/game/chu3/rivals/${rivalExtId}/favorite`, { method: isFavorite ? 'DELETE' : 'PUT' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['rivals', 'chu3'] })
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const handleGameChange = (next: GameId) => {
    if (next !== 'chu3' && next !== 'mai2' && next !== 'ongeki') return
    setGame(next)
    setCompareRivalId(null)
    setComparePage(0)
    if (location.pathname.startsWith('/games/')) {
      navigate(`/games/${next}/rivals`)
    } else if (location.pathname.startsWith('/friends')) {
      navigate(next === 'chu3' ? '/friends' : `/friends/${next}`)
    }
  }

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault()
    const u = addUsername.trim()
    if (!u) return
    addMut.mutate(u)
  }

  const compareRows = useMemo(() => {
    const list = compareQuery.data?.rows ?? []
    if (compareFilter === 'all') return list
    return list.filter((r) => r.result === compareFilter)
  }, [compareQuery.data?.rows, compareFilter])

  const compareTotalPages = Math.max(1, Math.ceil(compareRows.length / COMPARE_PAGE_SIZE))
  const safeComparePage = Math.min(comparePage, compareTotalPages - 1)
  const pagedCompareRows = useMemo(() => {
    const start = safeComparePage * COMPARE_PAGE_SIZE
    return compareRows.slice(start, start + COMPARE_PAGE_SIZE)
  }, [compareRows, safeComparePage])

  const rivalCount = (game === 'chu3' ? chu3Query.data : game === 'mai2' ? mai2Query.data : ongekiQuery.data)?.length ?? 0
  const rivalsFull = rivalCount >= RIVAL_MAX

  const isLoading =
    (game === 'chu3' && chu3Query.isLoading) ||
    (game === 'mai2' && mai2Query.isLoading) ||
    (game === 'ongeki' && ongekiQuery.isLoading)

  const pageRef = useRef<HTMLDivElement>(null)
  usePageEnter(pageRef, [embedded ? 'embedded' : game, isLoading])

  if (isLoading) return <PageSkeleton />

  return (
    <div ref={pageRef} className="space-y-4">
      {!embedded ? (
        <PageHeader
          title={bi('Rivals与好友', 'Rivals & Friends')}
          badge={<GameIcon game={game} size={20} />}
          actions={
            <GameSwitcher
              value={game}
              onChange={handleGameChange}
              allowedGames={['chu3', 'mai2', 'ongeki']}
            />
          }
        />
      ) : null}

      {/* Add Rival Bar */}
      <Card padding="sm">
        <form onSubmit={handleAdd} className="flex flex-wrap items-center gap-2">
          <div className="flex-1 min-w-[200px]">
            <Input
              value={addUsername}
              onChange={(e) => setAddUsername(e.target.value)}
              leadingIcon={<UserPlus className="h-3.5 w-3.5" />}
              disabled={rivalsFull}
              placeholder={
                rivalsFull
                  ? bi('Rivals 已满，移除后才能再添加', 'Rival list is full. Remove one to add another')
                  : bi('输入对方用户名添加Rivals...', 'Enter username to add rival...')
              }
            />
          </div>
          <Button type="submit" variant="primary" size="sm" loading={addMut.isPending} disabled={rivalsFull || !addUsername.trim()}>
            <UserPlus className="h-3.5 w-3.5" />
            {bi('添加Rivals', 'Add Rival')}
          </Button>
          <span className="text-xs tabular-nums text-fg-subtle">
            {rivalCount}/{RIVAL_MAX}
          </span>
        </form>
      </Card>

      {/* CHU3 Rivals */}
      {game === 'chu3' ? (
        (chu3Query.data ?? []).length === 0 ? (
          <EmptyState icon={<Users className="h-6 w-6" />} title={bi('暂无 CHUNITHM Rivals', 'No CHUNITHM rivals')} />
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeader>{bi('玩家', 'Player')}</TableHeader>
                <TableHeader>{bi('团队', 'Team')}</TableHeader>
                <TableHeader className="text-right">Lv</TableHeader>
                <TableHeader className="text-right">{t('metric.rating')}</TableHeader>
                <TableHeader className="text-right">{bi('添加时间', 'Added')}</TableHeader>
                <TableHeader className="text-right">{t('common.actions')}</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {(chu3Query.data ?? []).map((r) => (
                <TableRow key={r.rivalExtId}>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <PlayerAvatar
                        game="chu3"
                        name={r.userName}
                        username={r.username}
                        profilePicture={r.profilePicture}
                        characterId={r.characterId}
                        size="sm"
                      />
                      <div>
                        {r.username ? (
                          <Link to={`/u/${encodeURIComponent(r.username)}`} className="text-sm font-medium text-fg hover:underline">
                            {r.userName}
                          </Link>
                        ) : (
                          <div className="text-sm font-medium text-fg">{r.userName}</div>
                        )}
                        <div className="text-[11px] font-mono text-fg-subtle">
                          {r.username ? `@${r.username}` : `#${r.rivalExtId}`}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-fg-muted">{r.teamName || '—'}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums text-fg-muted">{r.level}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    <div className="font-semibold text-fg">{fmtRating('chu3', r.playerRating)}</div>
                    <div className="text-[11px] text-fg-subtle">{bi('最高', 'Peak')} {fmtRating('chu3', r.highestRating)}</div>
                  </TableCell>
                  <TableCell className="text-right text-xs text-fg-subtle tabular-nums">
                    {fmtRelative(r.addedAt, locale)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        title={bi('星标Rivals', 'Toggle favorite')}
                        onClick={() =>
                          chu3FavMut.mutate({ rivalExtId: r.rivalExtId, isFavorite: Boolean(r.isFavorite) })
                        }
                      >
                        <Star
                          className={`h-3.5 w-3.5 ${r.isFavorite ? 'fill-amber-400 text-amber-400' : 'text-fg-subtle'}`}
                        />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => removeMut.mutate(r.rivalExtId)}
                        disabled={removeMut.isPending}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-fg-muted hover:text-danger" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )
      ) : null}

      {/* MAI2 Rivals */}
      {game === 'mai2' ? (
        (mai2Query.data ?? []).length === 0 ? (
          <EmptyState icon={<Users className="h-6 w-6" />} title={bi('暂无 maimai DX Rivals', 'No maimai DX rivals')} />
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeader>{bi('玩家', 'Player')}</TableHeader>
                <TableHeader className="text-right">{t('metric.rating')}</TableHeader>
                <TableHeader className="text-right">{t('metric.lastSeen')}</TableHeader>
                <TableHeader className="text-right">{t('common.actions')}</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {(mai2Query.data ?? []).map((r) => (
                <TableRow key={r.rivalId}>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <PlayerAvatar
                        game="mai2"
                        name={r.userName}
                        username={r.username}
                        profilePicture={r.profilePicture}
                        iconId={r.iconId}
                        size="sm"
                      />
                      <div>
                        {r.username ? (
                          <Link to={`/u/${encodeURIComponent(r.username)}`} className="text-sm font-medium text-fg hover:underline">
                            {r.userName}
                          </Link>
                        ) : (
                          <div className="text-sm font-medium text-fg">{r.userName}</div>
                        )}
                        <div className="text-[11px] text-fg-subtle">@{r.username}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    <div className="font-semibold text-fg">{fmtRating('mai2', r.playerRating)}</div>
                    <div className="text-[11px] text-fg-subtle">{bi('最高', 'Peak')} {fmtRating('mai2', r.highestRating)}</div>
                  </TableCell>
                  <TableCell className="text-right text-xs text-fg-subtle tabular-nums">
                    {fmtRelative(r.lastPlayDate, locale)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => {
                          setCompareFilter('all')
                          setComparePage(0)
                          setCompareRivalId(r.rivalId)
                        }}
                      >
                        <ArrowLeftRight className="h-3 w-3" />
                        {bi('成绩对比', 'Compare')}
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => removeMut.mutate(r.rivalId)}
                        disabled={removeMut.isPending}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-fg-muted hover:text-danger" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )
      ) : null}

      {/* ONGEKI Rivals */}
      {game === 'ongeki' ? (
        (ongekiQuery.data ?? []).length === 0 ? (
          <EmptyState icon={<Users className="h-6 w-6" />} title={bi('暂无 O.N.G.E.K.I. Rivals', 'No O.N.G.E.K.I. rivals')} />
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeader>{bi('玩家', 'Player')}</TableHeader>
                <TableHeader className="text-right">Lv</TableHeader>
                <TableHeader className="text-right">{t('metric.rating')}</TableHeader>
                <TableHeader className="text-right">BP</TableHeader>
                <TableHeader className="text-right">{t('common.actions')}</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {(ongekiQuery.data ?? []).map((r) => (
                <TableRow key={r.rivalExtId}>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <PlayerAvatar
                        game="ongeki"
                        name={r.userName}
                        username={r.username}
                        profilePicture={r.profilePicture}
                        cardId={r.cardId}
                        characterId={r.characterId}
                        size="sm"
                      />
                      <div>
                        {r.username ? (
                          <Link to={`/u/${encodeURIComponent(r.username)}`} className="text-sm font-medium text-fg hover:underline">
                            {r.userName}
                          </Link>
                        ) : (
                          <div className="text-sm font-medium text-fg">{r.userName}</div>
                        )}
                        <div className="text-[11px] font-mono text-fg-subtle">
                          {r.username ? `@${r.username}` : `#${r.rivalExtId}`}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums text-fg-muted">{r.level}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums font-semibold">
                    {fmtRating('ongeki', r.playerRating)}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums text-fg-muted">
                    {fmtNumber(r.battlePoint)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => removeMut.mutate(r.rivalExtId)}
                      disabled={removeMut.isPending}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-fg-muted hover:text-danger" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )
      ) : null}

      {/* mai2 Head-to-Head Compare Sheet */}
      <Sheet
        open={compareRivalId != null}
        onClose={() => setCompareRivalId(null)}
        title={
          compareQuery.data?.rival
            ? compareQuery.data.rival.userName
            : bi('成绩对比', 'Head-to-Head')
        }
        width="lg"
      >
        {compareQuery.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        ) : compareQuery.data ? (
          <div className="space-y-4">
            {compareQuery.data.rival ? (
              <div className="flex items-center gap-3 rounded-lg border border-border bg-surface-subtle/50 p-3">
                <PlayerAvatar
                  game="mai2"
                  name={compareQuery.data.rival.userName}
                  username={compareQuery.data.rival.username}
                  profilePicture={compareQuery.data.rival.profilePicture}
                  iconId={compareQuery.data.rival.iconId}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-fg truncate">
                    {compareQuery.data.rival.userName}
                  </div>
                  <div className="text-xs text-fg-subtle truncate">
                    {compareQuery.data.rival.username ? (
                      <span className="mr-2">@{compareQuery.data.rival.username}</span>
                    ) : null}
                    <span>Rating {fmtRating('mai2', compareQuery.data.rival.playerRating)}</span>
                  </div>
                </div>
              </div>
            ) : null}

            <StatGrid className="sm:grid-cols-3">
              <Stat label={bi('胜', 'Wins')} value={fmtNumber(compareQuery.data.wins)} />
              <Stat label={bi('负', 'Losses')} value={fmtNumber(compareQuery.data.losses)} />
              <Stat label={bi('平', 'Draws')} value={fmtNumber(compareQuery.data.draws)} />
            </StatGrid>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-fg-subtle tabular-nums">
                {compareRows.length} {bi('首乐曲', 'songs')}
              </span>
              <div className="w-32">
                <Select
                  value={compareFilter}
                  onChange={(e) => {
                    setCompareFilter(e.target.value as 'all' | 'win' | 'lose' | 'draw')
                    setComparePage(0)
                  }}
                >
                  <option value="all">{t('common.all')}</option>
                  <option value="win">{bi('胜', 'Win')}</option>
                  <option value="lose">{bi('负', 'Lose')}</option>
                  <option value="draw">{bi('平', 'Draw')}</option>
                </Select>
              </div>
            </div>

            {compareRows.length === 0 ? (
              <EmptyState title={t('common.empty')} />
            ) : (
              <>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeader>{bi('乐曲', 'Song')}</TableHeader>
                      <TableHeader className="text-right">{bi('我方', 'Mine')}</TableHeader>
                      <TableHeader className="text-right">{bi('对方', 'Rival')}</TableHeader>
                      <TableHeader className="text-right">{bi('结果', 'Result')}</TableHeader>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {pagedCompareRows.map((row) => {
                      const m = getMusicMeta(mai2Catalog.data, row.musicId)
                      const diff =
                        row.mine && row.rival ? (row.mine.achievement - row.rival.achievement) / 10000 : null
                      return (
                        <TableRow key={`${row.musicId}-${row.level}`}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <MusicJacket musicId={row.musicId} game="mai2" meta={m} size="xs" />
                              <div className="min-w-0">
                                <div className="text-xs font-medium text-fg truncate max-w-[160px]">
                                  {m?.name ?? `#${row.musicId}`}
                                </div>
                                <DifficultyBadge game="mai2" level={row.level} />
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-right font-mono tabular-nums text-xs font-semibold">
                            {row.mine ? fmtAccuracy('mai2', row.mine.achievement) : '—'}
                          </TableCell>
                          <TableCell className="text-right font-mono tabular-nums text-xs text-fg-muted">
                            {row.rival ? fmtAccuracy('mai2', row.rival.achievement) : '—'}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="inline-flex flex-col items-end gap-0.5">
                              <Badge
                                tone={
                                  row.result === 'win'
                                    ? 'success'
                                    : row.result === 'lose'
                                      ? 'danger'
                                      : 'neutral'
                                }
                                mono
                              >
                                {row.result?.toUpperCase() ?? '—'}
                              </Badge>
                              {diff != null ? (
                                <span className="text-[10px] font-mono tabular-nums text-fg-subtle">
                                  {diff >= 0 ? '+' : ''}
                                  {diff.toFixed(4)}%
                                </span>
                              ) : null}
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
                {compareTotalPages > 1 ? (
                  <Pagination
                    page={safeComparePage}
                    totalPages={compareTotalPages}
                    total={compareRows.length}
                    onPageChange={setComparePage}
                  />
                ) : null}
              </>
            )}
          </div>
        ) : (
          <EmptyState title={t('common.empty')} />
        )}
      </Sheet>
    </div>
  )
}
