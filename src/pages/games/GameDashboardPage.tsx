import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Activity,
  Award,
  BarChart3,
  BookOpen,
  Camera,
  ChevronDown,
  ChevronUp,
  Clock,
  Disc3,
  Flame,
  Heart,
  Layers,
  ListMusic,
  Search,
  Swords,
  Trophy,
  Users,
} from 'lucide-react'
import { apiV2 } from '@/api/client'
import type {
  Chu3UserMusicDetail,
  GenericGamePlaylog,
  GenericGameSummary,
  Mai2MusicStats,
  Mai2MusicStatsSummary,
  Mai2UserMusicDetail,
  OngekiUserMusicDetail,
  TrendEntry,
} from '@/api/types'
import { GAME_MAP, isGameId, type GameId } from '@/lib/config'
import { useAuth } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/cn'
import {
  fmtAccuracy,
  fmtDateTime,
  fmtDuration,
  fmtNumber,
  fmtRating,
  fmtRelative,
  levelLabel,
} from '@/lib/format'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  PageSkeleton,
  SectionHeader,
  Select,
  Sheet,
  Skeleton,
  Stat,
  StatGrid,
  Tab,
  TabList,
  TabPanel,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
} from '@/components/ui'
import {
  ActivityHeatmap,
  DifficultyBadge,
  GameSwitcher,
  MusicJacket,
  RatingTrendChart,
  chu3ScoreRankLabel,
  getMusicMeta,
  mai2ComboLabel,
  mai2ScoreRankLabel,
  mai2SyncLabel,
  rankTone,
  useMusicCatalog,
} from './shared'

type SectionTab = 'overview' | 'songs' | 'playlogs'

interface RatingEntry {
  musicId: number
  level: number
  score: number
  rating?: number
  isFc?: boolean
  isAp?: boolean
}

function parseRatingComposition(
  game: GameId,
  raw: Record<string, unknown> | undefined,
  musicRows: Array<{ musicId: number; level: number; score: number; isFc?: boolean; isAp?: boolean }>,
): { bestLabel: string; newLabel: string; best: RatingEntry[]; recent: RatingEntry[] } {
  const isMai2 = game === 'mai2'
  const bestLabel = isMai2 ? 'B35' : 'B30'
  const newLabel = isMai2 ? 'B15' : 'N20'

  const extractList = (val: unknown): RatingEntry[] => {
    if (!Array.isArray(val)) return []
    return val
      .map((item): RatingEntry | null => {
        if (!item || typeof item !== 'object') return null
        const r = item as Record<string, unknown>
        const musicId = Number(r.musicId ?? r.id ?? 0)
        if (!musicId) return null
        return {
          musicId,
          level: Number(r.level ?? r.diff ?? 3),
          score: Number(r.achievement ?? r.score ?? r.techScore ?? 0),
          rating: r.rating != null ? Number(r.rating) : undefined,
          isFc: Boolean(r.isFullCombo ?? (Number(r.comboStatus ?? 0) >= 1)),
          isAp: Boolean(r.isAllPerfect ?? r.isAllJustice ?? (Number(r.comboStatus ?? 0) >= 3)),
        }
      })
      .filter((x): x is RatingEntry => x !== null)
  }

  if (raw && typeof raw === 'object') {
    const best = extractList(raw.best ?? raw.b35 ?? raw.b30 ?? raw.bestList)
    const recent = extractList(raw.new ?? raw.b15 ?? raw.n20 ?? raw.recent ?? raw.newList)
    if (best.length > 0 || recent.length > 0) {
      return { bestLabel, newLabel, best, recent }
    }
  }

  // Fallback derived from user's top music rows so rating grid stays populated
  const sorted = [...musicRows].sort((a, b) => b.score - a.score)
  const split = Math.max(1, Math.ceil(sorted.length * 0.65))
  return {
    bestLabel,
    newLabel,
    best: sorted.slice(0, isMai2 ? Math.min(35, split) : Math.min(30, split)),
    recent: sorted.slice(split, split + (isMai2 ? 15 : 20)),
  }
}

export function GameDashboardPage({ defaultSection }: { defaultSection?: SectionTab }) {
  const params = useParams<{ game?: string; section?: string }>()
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { bi, locale, t } = useI18n()

  const game: GameId = isGameId(params.game) ? params.game : 'mai2'
  const meta = GAME_MAP[game]
  const username = user?.username

  const derivedTab = useMemo<SectionTab>(() => {
    if (defaultSection) return defaultSection
    const s = params.section?.toLowerCase()
    if (s === 'songs' || s === 'music') return 'songs'
    if (s === 'playlogs' || s === 'recent') return 'playlogs'
    if (location.pathname.endsWith('/music') || location.pathname.endsWith('/songs')) return 'songs'
    if (location.pathname.endsWith('/recent') || location.pathname.endsWith('/playlogs')) return 'playlogs'
    return 'overview'
  }, [defaultSection, params.section, location.pathname])

  const [tab, setTab] = useState<SectionTab>(derivedTab)
  const [prevDerived, setPrevDerived] = useState<SectionTab>(derivedTab)
  if (derivedTab !== prevDerived) {
    setPrevDerived(derivedTab)
    setTab(derivedTab)
  }

  // Songs filters & drawer
  const [songSearch, setSongSearch] = useState('')
  const [diffFilter, setDiffFilter] = useState('all')
  const [sortBy, setSortBy] = useState<'score' | 'plays' | 'id'>('score')
  const [statsMusicId, setStatsMusicId] = useState<number | null>(null)
  const [expandedLogIdx, setExpandedLogIdx] = useState<number | null>(0)

  const catalogQuery = useMusicCatalog(game)
  const catalog = catalogQuery.data

  const summaryQuery = useQuery({
    queryKey: ['game', game, 'summary', username],
    queryFn: () =>
      apiV2<GenericGameSummary>(`/api/v2/game/${game}/user-summary`, {
        query: username ? { username } : undefined,
      }),
  })

  const trendQuery = useQuery({
    queryKey: ['game', game, 'trend', username],
    queryFn: () =>
      apiV2<TrendEntry[]>(`/api/v2/game/${game}/trend`, {
        query: username ? { username } : undefined,
      }),
  })

  const recentQuery = useQuery({
    queryKey: ['game', game, 'recent', username],
    queryFn: () =>
      apiV2<GenericGamePlaylog[]>(`/api/v2/game/${game}/recent`, {
        query: username ? { username } : undefined,
      }),
  })

  const musicIds = useMemo(() => Object.keys(catalog ?? {}).map(Number).filter(Boolean), [catalog])

  const musicQuery = useQuery({
    queryKey: ['game', game, 'music', username, musicIds.length],
    queryFn: () =>
      apiV2<Array<Mai2UserMusicDetail | Chu3UserMusicDetail | OngekiUserMusicDetail | Record<string, unknown>>>(
        `/api/v2/game/${game}/user-music-from-list`,
        {
          query: username ? { username } : undefined,
          body: musicIds,
        },
      ),
    enabled: catalogQuery.isFetched,
  })

  const mai2StatsSummaryQuery = useQuery({
    queryKey: ['game', 'mai2', 'music-stats-summary'],
    queryFn: () => apiV2<Mai2MusicStatsSummary>('/api/v2/game/mai2/music-stats-summary'),
    enabled: game === 'mai2' && tab === 'songs',
  })

  const mai2MusicStatsQuery = useQuery({
    queryKey: ['game', 'mai2', 'music-stats', statsMusicId],
    queryFn: () =>
      apiV2<Mai2MusicStats>('/api/v2/game/mai2/music-stats', {
        query: { musicId: statsMusicId ?? 0, limit: 20 },
      }),
    enabled: game === 'mai2' && statsMusicId != null,
  })

  const normalizedMusic = useMemo(() => {
    const raw = musicQuery.data ?? []
    return raw.map((row) => {
      const r = row as Record<string, unknown>
      const musicId = Number(r.musicId ?? 0)
      const level = Number(r.level ?? 0)
      const playCount = Number(r.playCount ?? 0)
      const score = Number(r.achievement ?? r.scoreMax ?? r.techScoreMax ?? 0)
      const scoreRank = Number(r.scoreRank ?? r.techScoreRank ?? 0)
      const comboStatus = Number(r.comboStatus ?? 0)
      const syncStatus = Number(r.syncStatus ?? 0)
      const isFc = Boolean(r.isFullCombo || comboStatus >= 1)
      const isAp = Boolean(r.isAllPerfect || r.isAllJustice || r.isAllBreake || comboStatus >= 3)
      const dxScore = Number(r.deluxscoreMax ?? r.platinumScoreMax ?? 0)
      return { musicId, level, playCount, score, scoreRank, comboStatus, syncStatus, isFc, isAp, dxScore }
    })
  }, [musicQuery.data])

  const filteredSongs = useMemo(() => {
    const q = songSearch.trim().toLowerCase()
    return normalizedMusic
      .filter((row) => {
        if (diffFilter !== 'all' && String(row.level) !== diffFilter) return false
        if (!q) return true
        const m = getMusicMeta(catalog, row.musicId)
        return (
          String(row.musicId).includes(q) ||
          (m?.name?.toLowerCase().includes(q) ?? false) ||
          (m?.artist?.toLowerCase().includes(q) ?? false)
        )
      })
      .sort((a, b) => {
        if (sortBy === 'plays') return b.playCount - a.playCount
        if (sortBy === 'id') return a.musicId - b.musicId
        return b.score - a.score
      })
  }, [normalizedMusic, songSearch, diffFilter, sortBy, catalog])

  const ratingComp = useMemo(
    () => parseRatingComposition(game, summaryQuery.data?.ratingComposition, normalizedMusic),
    [game, summaryQuery.data?.ratingComposition, normalizedMusic],
  )

  const handleGameChange = (next: GameId) => {
    navigate(`/games/${next}`)
  }

  const quickLinks = useMemo(() => {
    const links: Array<{ to: string; label: string; icon: React.ReactNode }> = [
      { to: `/games/${game}/ranking`, label: bi('排行榜', 'Ranking'), icon: <Trophy className="h-3.5 w-3.5" /> },
    ]
    if (game !== 'wacca') {
      links.push(
        { to: `/games/${game}/rivals`, label: bi('劲敌', 'Rivals'), icon: <Users className="h-3.5 w-3.5" /> },
        { to: `/games/${game}/collection`, label: bi('收藏品', 'Collectibles'), icon: <Layers className="h-3.5 w-3.5" /> },
      )
    }
    if (game === 'chu3') {
      links.push(
        { to: `/games/chu3/social`, label: bi('团队', 'Team'), icon: <Flame className="h-3.5 w-3.5" /> },
        { to: `/favorites`, label: bi('收藏夹', 'Favorites'), icon: <Heart className="h-3.5 w-3.5" /> },
      )
    }
    if (game === 'mai2') {
      links.push(
        { to: `/games/mai2/social`, label: bi('社团', 'Circle'), icon: <Flame className="h-3.5 w-3.5" /> },
        { to: `/rank/mai2`, label: bi('友人对战', 'Friend Battle'), icon: <Swords className="h-3.5 w-3.5" /> },
        { to: `/pictures`, label: bi('纪念照片', 'Photos'), icon: <Camera className="h-3.5 w-3.5" /> },
      )
    }
    if (game === 'ongeki') {
      links.push({ to: `/on9-story`, label: bi('章节进度', 'Story Progress'), icon: <BookOpen className="h-3.5 w-3.5" /> })
    }
    return links
  }, [game, bi])

  const summary = summaryQuery.data
  const totalRankCount = useMemo(
    () => (summary?.ranks ?? []).reduce((acc, r) => acc + r.count, 0),
    [summary?.ranks],
  )

  if (summaryQuery.isLoading) {
    return <PageSkeleton />
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={meta.name}
        badge={
          <Badge tone="neutral" mono>
            {meta.code}
          </Badge>
        }
        actions={<GameSwitcher value={game} onChange={handleGameChange} />}
      />

      {/* Quick sub-page links */}
      <div className="flex flex-wrap items-center gap-1.5">
        {quickLinks.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-fg-muted hover:bg-surface-subtle hover:text-fg transition-colors"
          >
            <span className="text-fg-subtle">{item.icon}</span>
            <span>{item.label}</span>
          </Link>
        ))}
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as SectionTab)}>
        <TabList>
          <Tab value="overview">
            <Activity className="h-3.5 w-3.5" />
            {bi('概览', 'Overview')}
          </Tab>
          <Tab value="songs" badge={normalizedMusic.length}>
            <ListMusic className="h-3.5 w-3.5" />
            {bi('乐曲成绩', 'Songs')}
          </Tab>
          <Tab value="playlogs" badge={(recentQuery.data ?? summary?.recent ?? []).length}>
            <Clock className="h-3.5 w-3.5" />
            {bi('最近游玩', 'Playlogs')}
          </Tab>
        </TabList>

        {/* ── OVERVIEW TAB ── */}
        <TabPanel value="overview" className="space-y-5">
          {summary ? (
            <>
              <StatGrid>
                <Stat
                  label={t('metric.rating')}
                  value={fmtRating(game, summary.rating)}
                  meta={`${t('metric.highest')} ${fmtRating(game, summary.ratingHighest)}`}
                  icon={<Flame className="h-4 w-4" />}
                />
                <Stat
                  label={bi('全服排名', 'Server Rank')}
                  value={`#${fmtNumber(summary.serverRank)}`}
                  meta={summary.lastVersion ? `v${summary.lastVersion}` : undefined}
                  icon={<Trophy className="h-4 w-4" />}
                />
                <Stat
                  label={t('metric.plays')}
                  value={fmtNumber(summary.plays)}
                  meta={`${fmtDuration(summary.totalPlayTime)} · ${fmtRelative(summary.lastSeen, locale)}`}
                  icon={<Disc3 className="h-4 w-4" />}
                />
                <Stat
                  label={game === 'mai2' ? t('metric.accuracy') : bi('平均分', 'Avg Score')}
                  value={fmtAccuracy(game, summary.accuracy)}
                  meta={`FC ${fmtNumber(summary.fullCombo)} · ${game === 'chu3' ? 'AJ' : 'AP'} ${fmtNumber(summary.allPerfect)}`}
                  icon={<Award className="h-4 w-4" />}
                />
              </StatGrid>

              {/* Trend & Activity Heatmap */}
              <div className="grid gap-4 lg:grid-cols-12">
                <Card className="lg:col-span-7 space-y-3">
                  <SectionHeader title={bi('Rating 趋势', 'Rating Trend')} />
                  <RatingTrendChart data={trendQuery.data ?? []} game={game} />
                </Card>

                <div className="lg:col-span-5 space-y-4">
                  <Card className="space-y-3">
                    <SectionHeader title={bi('活跃热力图', 'Activity Heatmap')} />
                    <ActivityHeatmap data={trendQuery.data ?? []} game={game} />
                  </Card>

                  <Card className="space-y-3">
                    <SectionHeader
                      title={bi('评级分布', 'Rank Breakdown')}
                      meta={totalRankCount > 0 ? fmtNumber(totalRankCount) : undefined}
                    />
                    {summary.ranks && summary.ranks.length > 0 ? (
                      <div className="space-y-2">
                        {summary.ranks.map((rk) => {
                          const pct = totalRankCount > 0 ? (rk.count / totalRankCount) * 100 : 0
                          return (
                            <div key={rk.name} className="space-y-1">
                              <div className="flex items-center justify-between text-xs tabular-nums">
                                <Badge tone={rankTone(rk.name)} mono>
                                  {rk.name}
                                </Badge>
                                <span className="text-fg-muted">
                                  {fmtNumber(rk.count)}{' '}
                                  <span className="text-fg-subtle">({pct.toFixed(1)}%)</span>
                                </span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-surface-subtle overflow-hidden">
                                <div
                                  className="h-full rounded-full"
                                  style={{ width: `${Math.max(pct, 2)}%`, backgroundColor: meta.accent }}
                                />
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <div className="text-xs text-fg-subtle">{t('common.empty')}</div>
                    )}
                  </Card>
                </div>
              </div>

              {/* Rating Composition (B30/N20 or B35/B15) */}
              <div className="space-y-4">
                {(
                  [
                    { label: ratingComp.bestLabel, items: ratingComp.best },
                    { label: ratingComp.newLabel, items: ratingComp.recent },
                  ] as const
                ).map((group) => (
                  <Card key={group.label} className="space-y-3">
                    <SectionHeader
                      title={`${bi('Rating 构成', 'Rating Composition')} · ${group.label}`}
                      meta={`${group.items.length}`}
                    />
                    {group.items.length === 0 ? (
                      <div className="text-xs text-fg-subtle">{t('common.empty')}</div>
                    ) : (
                      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                        {group.items.map((item, idx) => {
                          const m = getMusicMeta(catalog, item.musicId)
                          const chartLv = m?.notes?.[item.level]?.lv
                          return (
                            <div
                              key={`${group.label}-${item.musicId}-${item.level}-${idx}`}
                              className="flex items-center gap-2.5 rounded-md border border-border bg-surface-subtle/40 p-2 hover:bg-surface-subtle transition-colors"
                            >
                              <MusicJacket musicId={item.musicId} game={game} meta={m} size="sm" />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-1.5">
                                  <span className="text-xs font-medium text-fg truncate">
                                    {m?.name ?? `#${item.musicId}`}
                                  </span>
                                  <span className="text-[10px] font-mono text-fg-subtle shrink-0">
                                    #{idx + 1}
                                  </span>
                                </div>
                                <div className="mt-1 flex items-center justify-between gap-1.5">
                                  <DifficultyBadge game={game} level={item.level} chartLv={chartLv} />
                                  <span className="text-xs font-mono font-semibold tabular-nums text-fg">
                                    {fmtAccuracy(game, item.score)}
                                  </span>
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            </>
          ) : (
            <EmptyState title={bi('暂无该游戏存档数据', 'No profile data for this game')} />
          )}
        </TabPanel>

        {/* ── SONGS TAB ── */}
        <TabPanel value="songs" className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex-1 min-w-[200px]">
              <Input
                value={songSearch}
                onChange={(e) => setSongSearch(e.target.value)}
                leadingIcon={<Search className="h-3.5 w-3.5" />}
                placeholder={bi('搜索曲名、曲师或 ID...', 'Search title, artist, or ID...')}
              />
            </div>
            <div className="w-36">
              <Select value={diffFilter} onChange={(e) => setDiffFilter(e.target.value)}>
                <option value="all">{bi('全部难度', 'All Levels')}</option>
                {[0, 1, 2, 3, 4].map((lv) => (
                  <option key={lv} value={String(lv)}>
                    {levelLabel(game, lv)}
                  </option>
                ))}
              </Select>
            </div>
            <div className="w-36">
              <Select value={sortBy} onChange={(e) => setSortBy(e.target.value as 'score' | 'plays' | 'id')}>
                <option value="score">{bi('按成绩排序', 'Sort: Score')}</option>
                <option value="plays">{bi('按次数排序', 'Sort: Plays')}</option>
                <option value="id">{bi('按 ID 排序', 'Sort: ID')}</option>
              </Select>
            </div>
          </div>

          {filteredSongs.length === 0 ? (
            <EmptyState title={bi('没有匹配的乐曲记录', 'No matching music records')} />
          ) : (
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeader>{bi('乐曲', 'Song')}</TableHeader>
                  <TableHeader>{bi('难度', 'Diff')}</TableHeader>
                  <TableHeader className="text-right">{t('metric.score')}</TableHeader>
                  <TableHeader>{bi('标记', 'Flags')}</TableHeader>
                  <TableHeader className="text-right">{t('metric.plays')}</TableHeader>
                  {game === 'mai2' ? <TableHeader className="text-right">{bi('全国统计', 'Stats')}</TableHeader> : null}
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredSongs.map((row) => {
                  const m = getMusicMeta(catalog, row.musicId)
                  const chartLv = m?.notes?.[row.level]?.lv
                  const comboTag = game === 'mai2' ? mai2ComboLabel(row.comboStatus) : row.isAp ? (game === 'chu3' ? 'AJ' : 'AP') : row.isFc ? 'FC' : null
                  const syncTag = game === 'mai2' ? mai2SyncLabel(row.syncStatus) : null
                  const rankStr =
                    game === 'mai2'
                      ? mai2ScoreRankLabel(row.scoreRank)
                      : game === 'chu3'
                        ? chu3ScoreRankLabel(row.scoreRank)
                        : null
                  const natSummary = mai2StatsSummaryQuery.data?.[String(row.musicId)]

                  return (
                    <TableRow key={`${row.musicId}-${row.level}`}>
                      <TableCell>
                        <div className="flex items-center gap-2.5 min-w-[200px]">
                          <MusicJacket musicId={row.musicId} game={game} meta={m} size="xs" />
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-fg truncate">
                              {m?.name ?? `#${row.musicId}`}
                            </div>
                            <div className="text-xs text-fg-subtle truncate">
                              {m?.artist ?? `ID ${row.musicId}`}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <DifficultyBadge game={game} level={row.level} chartLv={chartLv} />
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums font-semibold">
                        <div>{fmtAccuracy(game, row.score)}</div>
                        {row.dxScore > 0 ? (
                          <div className="text-[11px] font-normal text-fg-subtle">
                            {game === 'mai2' ? 'DX' : 'PT'} {fmtNumber(row.dxScore)}
                          </div>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          {rankStr ? (
                            <Badge tone={rankTone(rankStr)} mono>
                              {rankStr}
                            </Badge>
                          ) : null}
                          {comboTag ? (
                            <Badge tone={comboTag.startsWith('A') ? 'warning' : 'success'} mono>
                              {comboTag}
                            </Badge>
                          ) : null}
                          {syncTag ? (
                            <Badge tone="info" mono>
                              {syncTag}
                            </Badge>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums text-fg-muted">
                        {fmtNumber(row.playCount)}
                      </TableCell>
                      {game === 'mai2' ? (
                        <TableCell className="text-right">
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => setStatsMusicId(row.musicId)}
                          >
                            <BarChart3 className="h-3 w-3" />
                            {natSummary ? fmtNumber(natSummary.plays) : bi('统计', 'Stats')}
                          </Button>
                        </TableCell>
                      ) : null}
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </TabPanel>

        {/* ── PLAYLOGS TAB ── */}
        <TabPanel value="playlogs" className="space-y-3">
          {(recentQuery.data ?? summary?.recent ?? []).length === 0 ? (
            <EmptyState title={bi('暂无最近游玩记录', 'No recent playlogs')} />
          ) : (
            (recentQuery.data ?? summary?.recent ?? []).map((log, idx) => {
              const m = getMusicMeta(catalog, log.musicId)
              const chartLv = m?.notes?.[log.level]?.lv
              const delta = (log.afterRating ?? 0) - (log.beforeRating ?? 0)
              const isOpen = expandedLogIdx === idx
              const rec = log as Record<string, unknown>

              return (
                <Card key={`${log.musicId}-${log.playDate}-${idx}`} padding="none" className="overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setExpandedLogIdx(isOpen ? null : idx)}
                    className="flex w-full items-center gap-3 p-3.5 text-left hover:bg-surface-subtle/50 transition-colors cursor-pointer"
                  >
                    <MusicJacket musicId={log.musicId} game={game} meta={m} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-fg truncate">
                          {m?.name ?? `#${log.musicId}`}
                        </span>
                        <DifficultyBadge game={game} level={log.level} chartLv={chartLv} />
                        {log.isAllPerfect ? <Badge tone="warning" mono>AP</Badge> : null}
                        {log.isAllJustice ? <Badge tone="warning" mono>AJ</Badge> : null}
                        {log.isFullCombo && !log.isAllPerfect && !log.isAllJustice ? (
                          <Badge tone="success" mono>FC</Badge>
                        ) : null}
                        {rec.isAllBreak ? <Badge tone="warning" mono>AB</Badge> : null}
                        {rec.isFullBell ? <Badge tone="info" mono>FB</Badge> : null}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-fg-subtle tabular-nums">
                        <span>{fmtDateTime(log.playDate)}</span>
                        <span>
                          Combo {fmtNumber(log.maxCombo)}
                          {log.totalCombo ? ` / ${fmtNumber(log.totalCombo)}` : ''}
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0 tabular-nums">
                      <div className="text-sm font-mono font-semibold text-fg">
                        {fmtAccuracy(game, log.achievement)}
                      </div>
                      <div className="mt-0.5 flex items-center justify-end gap-1.5 text-xs font-mono">
                        <span className="text-fg-muted">{fmtRating(game, log.afterRating)}</span>
                        {delta !== 0 ? (
                          <span className={cn(delta > 0 ? 'text-success' : 'text-danger')}>
                            {delta > 0 ? '+' : ''}
                            {game === 'chu3' || game === 'ongeki' ? (delta / 100).toFixed(2) : delta}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <span className="text-fg-subtle shrink-0">
                      {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </span>
                  </button>

                  {isOpen ? (
                    <div className="border-t border-border bg-surface-subtle/40 px-4 py-3">
                      <PlaylogJudgeBreakdown game={game} rec={rec} />
                    </div>
                  ) : null}
                </Card>
              )
            })
          )}
        </TabPanel>
      </Tabs>

      {/* mai2 Nationwide Song Stats Sheet */}
      <Sheet
        open={statsMusicId != null}
        onClose={() => setStatsMusicId(null)}
        title={getMusicMeta(catalog, statsMusicId ?? 0)?.name ?? `Music #${statsMusicId ?? ''}`}
        subtitle={getMusicMeta(catalog, statsMusicId ?? 0)?.artist}
        width="lg"
      >
        {mai2MusicStatsQuery.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : mai2MusicStatsQuery.data && mai2MusicStatsQuery.data.levels.length > 0 ? (
          <div className="space-y-5">
            {mai2MusicStatsQuery.data.levels.map((lv) => (
              <div key={lv.level} className="space-y-3">
                <div className="flex items-center justify-between">
                  <DifficultyBadge game="mai2" level={lv.level} />
                  {lv.myRank != null ? (
                    <Badge tone="accent" mono>
                      {bi('我的排名', 'My Rank')} #{lv.myRank}
                    </Badge>
                  ) : null}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="rounded-md border border-border bg-surface p-2.5">
                    <div className="text-[11px] text-fg-subtle">{bi('游玩次数', 'Plays')}</div>
                    <div className="mt-0.5 text-sm font-mono font-semibold tabular-nums">{fmtNumber(lv.plays)}</div>
                  </div>
                  <div className="rounded-md border border-border bg-surface p-2.5">
                    <div className="text-[11px] text-fg-subtle">{bi('玩家数', 'Players')}</div>
                    <div className="mt-0.5 text-sm font-mono font-semibold tabular-nums">{fmtNumber(lv.players)}</div>
                  </div>
                  <div className="rounded-md border border-border bg-surface p-2.5">
                    <div className="text-[11px] text-fg-subtle">{bi('平均达成率', 'Avg')}</div>
                    <div className="mt-0.5 text-sm font-mono font-semibold tabular-nums">
                      {fmtAccuracy('mai2', lv.avgAchievement)}
                    </div>
                  </div>
                  <div className="rounded-md border border-border bg-surface p-2.5">
                    <div className="text-[11px] text-fg-subtle">{bi('最高达成率', 'Max')}</div>
                    <div className="mt-0.5 text-sm font-mono font-semibold tabular-nums">
                      {fmtAccuracy('mai2', lv.maxAchievement)}
                    </div>
                  </div>
                </div>

                {lv.leaderboard.length > 0 ? (
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableHeader>#</TableHeader>
                        <TableHeader>{bi('玩家', 'Player')}</TableHeader>
                        <TableHeader className="text-right">{t('metric.accuracy')}</TableHeader>
                        <TableHeader className="text-right">DX</TableHeader>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {lv.leaderboard.map((entry) => (
                        <TableRow key={entry.rank}>
                          <TableCell className="font-mono tabular-nums text-fg-subtle">#{entry.rank}</TableCell>
                          <TableCell className="font-medium">
                            {entry.anonymous || !entry.userName ? bi('匿名', 'Anonymous') : entry.userName}
                          </TableCell>
                          <TableCell className="text-right font-mono tabular-nums font-semibold">
                            {fmtAccuracy('mai2', entry.achievement)}
                          </TableCell>
                          <TableCell className="text-right font-mono tabular-nums text-fg-muted">
                            {fmtNumber(entry.deluxscoreMax)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : null}
              </div>
            ))}
          </div>
        ) : (
          <EmptyState title={bi('暂无全国统计数据', 'No nationwide stats available')} />
        )}
      </Sheet>
    </div>
  )
}

function PlaylogJudgeBreakdown({ game, rec }: { game: GameId; rec: Record<string, unknown> }) {
  const { bi } = useI18n()

  if (game === 'chu3') {
    const judges = [
      { label: 'J-CRITICAL', val: rec.judgeHeaven ?? rec.judgeCritical, cls: 'text-amber-500' },
      { label: 'CRITICAL', val: rec.judgeCritical, cls: 'text-yellow-500' },
      { label: 'JUSTICE', val: rec.judgeJustice, cls: 'text-sky-500' },
      { label: 'ATTACK', val: rec.judgeAttack, cls: 'text-emerald-500' },
      { label: 'MISS', val: rec.judgeGuilty, cls: 'text-rose-500' },
    ].filter((j) => j.val != null)

    if (judges.length === 0) {
      return <div className="text-xs text-fg-subtle">{bi('无详细判定数据', 'No detailed judge data')}</div>
    }
    return (
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
        {judges.map((j) => (
          <div key={j.label} className="rounded border border-border bg-surface px-2.5 py-1.5">
            <div className={cn('text-[10px] font-semibold tracking-wider', j.cls)}>{j.label}</div>
            <div className="mt-0.5 text-sm font-mono font-semibold tabular-nums text-fg">
              {fmtNumber(Number(j.val))}
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (game === 'mai2') {
    const hasTap = rec.tapCriticalPerfect != null || rec.tapPerfect != null
    const dx = rec.deluxscore != null ? `${fmtNumber(Number(rec.deluxscore))} / ${fmtNumber(Number(rec.maxDeluxscore ?? 0))}` : null
    if (!hasTap && !dx) {
      return <div className="text-xs text-fg-subtle">{bi('无详细判定数据', 'No detailed judge data')}</div>
    }
    return (
      <div className="space-y-2.5">
        {dx ? (
          <div className="text-xs text-fg-muted font-mono tabular-nums">
            DX Score: <span className="font-semibold text-fg">{dx}</span>
          </div>
        ) : null}
        {hasTap ? (
          <div className="grid grid-cols-5 gap-2">
            {[
              { label: 'CRITICAL', val: rec.tapCriticalPerfect, cls: 'text-amber-500' },
              { label: 'PERFECT', val: rec.tapPerfect, cls: 'text-yellow-500' },
              { label: 'GREAT', val: rec.tapGreat, cls: 'text-pink-500' },
              { label: 'GOOD', val: rec.tapGood, cls: 'text-emerald-500' },
              { label: 'MISS', val: rec.tapMiss, cls: 'text-rose-500' },
            ].map((j) => (
              <div key={j.label} className="rounded border border-border bg-surface px-2.5 py-1.5">
                <div className={cn('text-[10px] font-semibold tracking-wider', j.cls)}>{j.label}</div>
                <div className="mt-0.5 text-sm font-mono font-semibold tabular-nums text-fg">
                  {fmtNumber(Number(j.val ?? 0))}
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    )
  }

  if (game === 'ongeki') {
    const items = [
      { label: 'TECH SCORE', val: rec.techScore },
      { label: 'BATTLE SCORE', val: rec.battleScore },
      { label: 'C-BREAK', val: rec.judgeCriticalBreak },
      { label: 'BREAK', val: rec.judgeBreak },
      { label: 'HIT', val: rec.judgeHit },
      { label: 'MISS', val: rec.judgeMiss },
    ].filter((x) => x.val != null)
    if (items.length === 0) {
      return <div className="text-xs text-fg-subtle">{bi('无详细判定数据', 'No detailed judge data')}</div>
    }
    return (
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
        {items.map((j) => (
          <div key={j.label} className="rounded border border-border bg-surface px-2.5 py-1.5">
            <div className="text-[10px] font-semibold tracking-wider text-fg-subtle">{j.label}</div>
            <div className="mt-0.5 text-sm font-mono font-semibold tabular-nums text-fg">
              {fmtNumber(Number(j.val))}
            </div>
          </div>
        ))}
      </div>
    )
  }

  return <div className="text-xs text-fg-subtle">{bi('无详细判定数据', 'No detailed judge data')}</div>
}
