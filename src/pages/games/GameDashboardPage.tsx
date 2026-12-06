import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Activity,
  Award,
  BarChart3,
  BookOpen,
  Camera,
  ChevronRight,
  Clock,
  Disc3,
  Flame,
  Gamepad2,
  Heart,
  Layers,
  ListMusic,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Swords,
  Trophy,
  Users,
} from 'lucide-react'
import { ApiError, apiSdx, apiV2 } from '@/api/client'
import type {
  Chu3UserMusicDetail,
  GenericGamePlaylog,
  GenericGameSummary,
  Mai2MusicStats,
  Mai2MusicStatsSummary,
  Mai2UserMusicDetail,
  OngekiUserMusicDetail,
  RecentPlaylogPage,
  TrendEntry,
} from '@/api/types'
import { GAME_MAP, isGameId, type GameId } from '@/lib/config'
import { useAuth } from '@/lib/auth'
import { pickDefaultGame, setLastGame } from '@/lib/games'
import { useUserGames } from '@/lib/useUserGames'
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
import { usePageEnter, useStaggerReveal } from '@/lib/motion'
import { GameIcon } from '@/components/GameIcon'
import { PlayerAvatar } from '@/components/Avatar'
import { GameNameButton } from '@/components/GameNameDialog'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  PageSkeleton,
  Pagination,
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
import {
  PlaylogDetailSheet,
  PlaylogInlineJudges,
  PlaylogStatusBadges,
  fmtRatingDelta,
} from './PlaylogDetailSheet'
import { RankingPage } from './RankingPage'
import { lazyNamed } from '@/lib/lazy'

// Heavy per-game tabs load on first open.
const CollectiblesPage = lazyNamed(() => import('./CollectiblesPage'), 'CollectiblesPage')
const FriendsPage = lazyNamed(() => import('./FriendsPage'), 'FriendsPage')
const TeamCirclePage = lazyNamed(() => import('./TeamCirclePage'), 'TeamCirclePage')
const Chu3FavoritesPage = lazyNamed(() => import('./Chu3FavoritesPage'), 'Chu3FavoritesPage')
const Mai2RankPage = lazyNamed(() => import('./Mai2RankPage'), 'Mai2RankPage')
const MaiPhotoPage = lazyNamed(() => import('./MaiPhotoPage'), 'MaiPhotoPage')
const On9StoryPage = lazyNamed(() => import('./On9StoryPage'), 'On9StoryPage')
const Chu3ClaimPage = lazyNamed(() => import('./Chu3ClaimPage'), 'Chu3ClaimPage')
const UserOptionsPage = lazyNamed(() => import('./UserOptionsPage'), 'UserOptionsPage')

type SectionTab =
  | 'overview'
  | 'songs'
  | 'playlogs'
  | 'collection'
  | 'rivals'
  | 'social'
  | 'favorites'
  | 'rank'
  | 'photos'
  | 'story'
  | 'ingame'
  | 'claim'
  | 'ranking'

function getAllowedSections(game: GameId): SectionTab[] {
  const tabs: SectionTab[] = ['overview', 'songs', 'playlogs']
  if (game === 'chu3' || game === 'mai2' || game === 'ongeki') tabs.push('collection', 'rivals')
  if (game === 'chu3' || game === 'mai2') tabs.push('social')
  if (game === 'chu3') tabs.push('favorites', 'claim')
  if (game === 'mai2') tabs.push('rank', 'photos')
  if (game === 'ongeki') tabs.push('story')
  if (game === 'chu3' || game === 'mai2' || game === 'ongeki') tabs.push('ingame')
  tabs.push('ranking')
  return tabs
}

const SONGS_PAGE_SIZE = 50
const DEFAULT_PLAYLOG_PAGE_SIZE = 20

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

  const userGames = useUserGames()
  const game: GameId = isGameId(params.game) ? params.game : pickDefaultGame(userGames.data)
  const meta = GAME_MAP[game]
  const username = user?.username

  useEffect(() => {
    setLastGame(game)
  }, [game])

  const derivedTab = useMemo<SectionTab>(() => {
    const allowed = getAllowedSections(game)
    if (defaultSection && allowed.includes(defaultSection)) return defaultSection
    const s = params.section?.toLowerCase() ?? ''
    const pathTail = location.pathname.split('/').pop()?.toLowerCase() ?? ''
    const seg = s || pathTail
    const normalize = (v: string): SectionTab | null => {
      if (v === 'songs' || v === 'music') return 'songs'
      if (v === 'playlogs' || v === 'recent') return 'playlogs'
      if (v === 'collection' || v === 'collectibles') return 'collection'
      if (v === 'rivals' || v === 'friends') return 'rivals'
      if (v === 'social' || v === 'team' || v === 'circle') return 'social'
      if (v === 'favorites') return 'favorites'
      if (v === 'rank') return 'rank'
      if (v === 'photos' || v === 'pictures') return 'photos'
      if (v === 'story') return 'story'
      if (v === 'ingame' || v === 'user-option') return 'ingame'
      if (v === 'claim') return 'claim'
      if (v === 'ranking') return 'ranking'
      return null
    }
    const candidate = normalize(seg)
    return candidate && allowed.includes(candidate) ? candidate : 'overview'
  }, [defaultSection, game, params.section, location.pathname])

  const [tabState, setTab] = useState<SectionTab>(derivedTab)
  const [prevDerived, setPrevDerived] = useState<SectionTab>(derivedTab)
  if (derivedTab !== prevDerived) {
    setPrevDerived(derivedTab)
    setTab(derivedTab)
  }

  // Songs filters, pagination & drawer
  const [songSearch, setSongSearch] = useState('')
  const [diffFilter, setDiffFilter] = useState('all')
  const [sortBy, setSortBy] = useState<'score' | 'plays' | 'id'>('score')
  const [songPage, setSongPage] = useState(0)
  const [statsMusicId, setStatsMusicId] = useState<number | null>(null)

  // Playlogs filters, pagination & detail sheet
  const [playlogSearch, setPlaylogSearch] = useState('')
  const [debouncedPlaylogSearch, setDebouncedPlaylogSearch] = useState('')
  const [playlogFilter, setPlaylogFilter] = useState<'all' | 'fc' | 'new'>('all')
  const [selectedLog, setSelectedLog] = useState<GenericGamePlaylog | null>(null)
  const [playlogPage, setPlaylogPage] = useState(0)
  const [playlogPageSize, setPlaylogPageSize] = useState(DEFAULT_PLAYLOG_PAGE_SIZE)
  const [useLegacyRecent, setUseLegacyRecent] = useState(false)

  const [prevGame, setPrevGame] = useState(game)
  if (game !== prevGame) {
    setPrevGame(game)
    setSongPage(0)
    setPlaylogPage(0)
    setUseLegacyRecent(false)
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = playlogSearch.trim()
      setDebouncedPlaylogSearch((prev) => {
        if (prev !== next) setPlaylogPage(0)
        return next
      })
    }, 250)
    return () => window.clearTimeout(timer)
  }, [playlogSearch])

  const pageRef = useRef<HTMLDivElement>(null)

  const catalogQuery = useMusicCatalog(game)
  const catalog = catalogQuery.data

  const summaryQuery = useQuery({
    queryKey: ['game', game, 'summary', username],
    queryFn: () =>
      apiV2<GenericGameSummary>(`/api/v2/game/${game}/user-summary`, {
        query: { username },
      }),
    // Skip the request when the card summary already says there is no save.
    enabled: Boolean(username) && !(userGames.isSuccess && !userGames.data?.[game]),
    retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
  })

  // The card summary already tells us which games have a save; a 404 from user-summary means the same.
  const noSave =
    (userGames.isSuccess && !userGames.data?.[game]) ||
    (summaryQuery.error instanceof ApiError && summaryQuery.error.status === 404)
  const hasData = Boolean(username) && !noSave
  // Without a save only the overview (with a how-to) and the public ranking make sense.
  const tab: SectionTab = noSave && tabState !== 'ranking' ? 'overview' : tabState

  const trendQuery = useQuery({
    queryKey: ['game', game, 'trend', username],
    queryFn: () =>
      apiV2<TrendEntry[]>(`/api/v2/game/${game}/trend`, {
        query: { username },
      }),
    enabled: hasData,
  })

  // Resolve search text to catalog music IDs so server-side playlog pagination
  // can match song names & artists even when music metadata lives on dataHost.
  const matchedCatalogIds = useMemo(() => {
    const q = debouncedPlaylogSearch.toLowerCase()
    if (!q || !catalog) return [] as number[]
    const ids: number[] = []
    for (const [idStr, m] of Object.entries(catalog)) {
      const id = Number(idStr)
      if (!Number.isFinite(id) || id <= 0) continue
      if (
        idStr.includes(q) ||
        (m?.name?.toLowerCase().includes(q) ?? false) ||
        (m?.artist?.toLowerCase().includes(q) ?? false)
      ) {
        ids.push(id)
        if (ids.length >= 2000) break
      }
    }
    return ids
  }, [debouncedPlaylogSearch, catalog])

  const playlogPageQuery = useQuery({
    queryKey: [
      'game',
      game,
      'recent-page',
      username,
      playlogPage,
      playlogPageSize,
      debouncedPlaylogSearch,
      playlogFilter,
      debouncedPlaylogSearch ? matchedCatalogIds : null,
    ],
    queryFn: async () => {
      try {
        return await apiSdx<RecentPlaylogPage>(`/api/sdx/game/${game}/recent`, {
          method: 'POST',
          body: {
            username,
            page: playlogPage + 1,
            pageSize: playlogPageSize,
            q: debouncedPlaylogSearch,
            filter: playlogFilter === 'all' ? '' : playlogFilter,
            musicIds: matchedCatalogIds.length > 0 ? matchedCatalogIds : undefined,
          },
        })
      } catch (err) {
        if (err instanceof ApiError && (err.status === 404 || err.status === 405)) {
          setUseLegacyRecent(true)
        }
        throw err
      }
    },
    enabled: hasData && tab === 'playlogs' && !useLegacyRecent,
    placeholderData: (prev) => prev,
    retry: (count, err) => !(err instanceof ApiError && (err.status === 404 || err.status === 405)) && count < 1,
  })

  const legacyRecentQuery = useQuery({
    queryKey: ['game', game, 'recent-legacy', username],
    queryFn: () =>
      apiV2<GenericGamePlaylog[]>(`/api/v2/game/${game}/recent`, {
        query: { username },
      }),
    enabled: hasData && tab === 'playlogs' && useLegacyRecent,
  })

  // Ask for every song in the catalog; if the catalog could not be loaded (e.g. the
  // static data host is down), fall back to the songs seen in summary recent plays so the
  // Songs tab is not silently empty.
  const musicIds = useMemo(() => {
    const fromCatalog = Object.keys(catalog ?? {}).map(Number).filter(Boolean)
    if (fromCatalog.length > 0) return fromCatalog
    const seen = new Set<number>()
    for (const log of summaryQuery.data?.recent ?? []) {
      if (log.musicId) seen.add(log.musicId)
    }
    return [...seen]
  }, [catalog, summaryQuery.data?.recent])

  const musicQuery = useQuery({
    queryKey: ['game', game, 'music', username, musicIds.length],
    queryFn: () =>
      apiV2<Array<Mai2UserMusicDetail | Chu3UserMusicDetail | OngekiUserMusicDetail | Record<string, unknown>>>(
        `/api/v2/game/${game}/user-music-from-list`,
        {
          query: { username },
          body: musicIds,
        },
      ),
    enabled: hasData && catalogQuery.isFetched && (musicIds.length > 0 || summaryQuery.isFetched),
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

  const songTotalPages = Math.max(1, Math.ceil(filteredSongs.length / SONGS_PAGE_SIZE))
  const safeSongPage = Math.min(songPage, songTotalPages - 1)
  const pagedSongs = useMemo(() => {
    const start = safeSongPage * SONGS_PAGE_SIZE
    return filteredSongs.slice(start, start + SONGS_PAGE_SIZE)
  }, [filteredSongs, safeSongPage])

  const ratingComp = useMemo(
    () => parseRatingComposition(game, summaryQuery.data?.ratingComposition, normalizedMusic),
    [game, summaryQuery.data?.ratingComposition, normalizedMusic],
  )

  const handleGameChange = (next: GameId) => {
    const allowed = getAllowedSections(next)
    const keepTab = allowed.includes(tab) ? tab : 'overview'
    navigate(keepTab === 'overview' ? `/games/${next}` : `/games/${next}/${keepTab}`)
  }

  const handleTabChange = (next: SectionTab) => {
    setTab(next)
    if (location.pathname.startsWith('/games/')) {
      navigate(next === 'overview' ? `/games/${game}` : `/games/${game}/${next}`)
    }
  }

  const summary = summaryQuery.data
  const totalRankCount = useMemo(
    () => (summary?.ranks ?? []).reduce((acc, r) => acc + r.count, 0),
    [summary?.ranks],
  )

  const legacyFilteredPlaylogs = useMemo(() => {
    if (!useLegacyRecent) return [] as GenericGamePlaylog[]
    const list = legacyRecentQuery.data ?? []
    const q = debouncedPlaylogSearch.toLowerCase()
    return list.filter((log) => {
      if (playlogFilter === 'fc') {
        const isFcOrBetter = Boolean(
          log.isFullCombo ||
            log.isAllPerfect ||
            log.isAllJustice ||
            log.isAllBreak ||
            (log.comboStatus ?? 0) >= 1,
        )
        if (!isFcOrBetter) return false
      } else if (playlogFilter === 'new') {
        if (!log.isNewRecord && !log.isTechNewRecord && !log.isAchieveNewRecord && !log.newRecord) return false
      }
      if (!q) return true
      const m = getMusicMeta(catalog, log.musicId)
      return (
        String(log.musicId).includes(q) ||
        (m?.name?.toLowerCase().includes(q) ?? false) ||
        (m?.artist?.toLowerCase().includes(q) ?? false) ||
        (log.placeName?.toLowerCase().includes(q) ?? false)
      )
    })
  }, [useLegacyRecent, legacyRecentQuery.data, playlogFilter, debouncedPlaylogSearch, catalog])

  const playlogTotal = useLegacyRecent
    ? legacyFilteredPlaylogs.length
    : (playlogPageQuery.data?.total ?? 0)
  const playlogTotalPages = Math.max(1, Math.ceil(playlogTotal / playlogPageSize))
  const safePlaylogPage = Math.min(playlogPage, playlogTotalPages - 1)
  const playlogItems = useMemo(() => {
    if (useLegacyRecent) {
      const start = safePlaylogPage * playlogPageSize
      return legacyFilteredPlaylogs.slice(start, start + playlogPageSize)
    }
    return playlogPageQuery.data?.items ?? []
  }, [useLegacyRecent, legacyFilteredPlaylogs, safePlaylogPage, playlogPageSize, playlogPageQuery.data?.items])

  const playlogsLoading = useLegacyRecent ? legacyRecentQuery.isLoading : playlogPageQuery.isLoading
  const playlogsFetching = useLegacyRecent ? legacyRecentQuery.isFetching : playlogPageQuery.isFetching
  const hasActivePlaylogFilters = Boolean(debouncedPlaylogSearch || playlogFilter !== 'all')

  usePageEnter(pageRef, [game])
  useStaggerReveal(pageRef, '[data-animate]', [game, tab, summaryQuery.isLoading])

  return (
    <div ref={pageRef} className="space-y-5">
      <PageHeader
        title={meta.name}
        badge={
          <div className="flex flex-wrap items-center gap-2">
            <GameIcon game={game} size={22} />
            <Badge tone="neutral" mono>
              {meta.code}
            </Badge>
            <GameNameButton game={game} currentName={summary?.name} />
          </div>
        }
        actions={<GameSwitcher value={game} onChange={handleGameChange} />}
      />

      <Tabs value={tab} onValueChange={(v) => handleTabChange(v as SectionTab)}>
        <TabList>
          <Tab value="overview">
            <Activity className="h-3.5 w-3.5" />
            {bi('概览', 'Overview')}
          </Tab>
          {noSave ? null : (
          <>
          <Tab value="songs" badge={normalizedMusic.length}>
            <ListMusic className="h-3.5 w-3.5" />
            {bi('乐曲成绩', 'Songs')}
          </Tab>
          <Tab
            value="playlogs"
            badge={
              playlogPageQuery.data?.total ??
              (useLegacyRecent ? legacyRecentQuery.data?.length : undefined) ??
              (summary?.plays || undefined)
            }
          >
            <Clock className="h-3.5 w-3.5" />
            {bi('最近游玩', 'Playlogs')}
          </Tab>
          {game === 'chu3' || game === 'mai2' || game === 'ongeki' ? (
            <>
              <Tab value="collection">
                <Layers className="h-3.5 w-3.5" />
                {bi('收藏品', 'Collectibles')}
              </Tab>
              <Tab value="rivals">
                <Users className="h-3.5 w-3.5" />
                {bi('劲敌', 'Rivals')}
              </Tab>
            </>
          ) : null}
          {game === 'chu3' || game === 'mai2' ? (
            <Tab value="social">
              <Flame className="h-3.5 w-3.5" />
              {game === 'chu3' ? bi('团队', 'Team') : bi('社团', 'Circle')}
            </Tab>
          ) : null}
          {game === 'chu3' ? (
            <Tab value="favorites">
              <Heart className="h-3.5 w-3.5" />
              {bi('收藏夹', 'Favorites')}
            </Tab>
          ) : null}
          {game === 'chu3' ? (
            <Tab value="claim">
              <ShieldCheck className="h-3.5 w-3.5" />
              {bi('理赔', 'Claim')}
            </Tab>
          ) : null}
          {game === 'mai2' ? (
            <>
              <Tab value="rank">
                <Swords className="h-3.5 w-3.5" />
                {bi('友人对战', 'Friend Battle')}
              </Tab>
              <Tab value="photos">
                <Camera className="h-3.5 w-3.5" />
                {bi('纪念照片', 'Photos')}
              </Tab>
            </>
          ) : null}
          {game === 'ongeki' ? (
            <Tab value="story">
              <BookOpen className="h-3.5 w-3.5" />
              {bi('章节进度', 'Story')}
            </Tab>
          ) : null}
          {game === 'chu3' || game === 'mai2' || game === 'ongeki' ? (
            <Tab value="ingame">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {bi('游戏内设置', 'In-game options')}
            </Tab>
          ) : null}
          </>
          )}
          <Tab value="ranking">
            <Trophy className="h-3.5 w-3.5" />
            {bi('排行榜', 'Ranking')}
          </Tab>
        </TabList>

        {/* ── OVERVIEW TAB ── */}
        <TabPanel value="overview" className="space-y-5">
          {noSave ? (
            <EmptyState
              icon={<Gamepad2 className="h-7 w-7" />}
              title={bi(`还没有 ${meta.name} 的存档`, `No ${meta.name} save yet`, `${meta.name} のセーブデータはまだありません`)}
              description={bi(
                '用绑定到这个账号的卡在机台上玩一局，成绩、曲目和收藏品就会出现在这里。如果你在别的服务器有存档，可以先导入。',
                'Play one credit with a card linked to this account and your scores, songs and collectibles will show up here. Have a save on another server? Import it first.',
              )}
              action={
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Link to="/setup">
                    <Button variant="primary" size="sm">
                      {bi('查看接入配置', 'Connection setup')}
                    </Button>
                  </Link>
                  <Link to="/cards">
                    <Button variant="outline" size="sm">
                      {bi('绑定卡片', 'Link a card')}
                    </Button>
                  </Link>
                  <Link to="/transfer">
                    <Button variant="ghost" size="sm">
                      {bi('导入存档', 'Import save')}
                    </Button>
                  </Link>
                </div>
              }
            />
          ) : summaryQuery.isLoading || !username ? (
            <PageSkeleton />
          ) : summary ? (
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
                  value={summary.serverRank ? `#${fmtNumber(summary.serverRank)}` : '—'}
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
            <EmptyState
              title={bi('读取存档失败', 'Could not load this save')}
              description={summaryQuery.error instanceof Error ? summaryQuery.error.message : undefined}
              action={
                <Button variant="outline" size="sm" onClick={() => void summaryQuery.refetch()}>
                  {bi('重试', 'Retry')}
                </Button>
              }
            />
          )}
        </TabPanel>

        {/* ── SONGS TAB ── */}
        <TabPanel value="songs" className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex-1 min-w-[200px]">
              <Input
                value={songSearch}
                onChange={(e) => {
                  setSongSearch(e.target.value)
                  setSongPage(0)
                }}
                leadingIcon={<Search className="h-3.5 w-3.5" />}
                placeholder={bi('搜索曲名、曲师或 ID...', 'Search title, artist, or ID...')}
              />
            </div>
            <div className="w-36">
              <Select
                value={diffFilter}
                onChange={(e) => {
                  setDiffFilter(e.target.value)
                  setSongPage(0)
                }}
              >
                <option value="all">{bi('全部难度', 'All Levels')}</option>
                {[0, 1, 2, 3, 4].map((lv) => (
                  <option key={lv} value={String(lv)}>
                    {levelLabel(game, lv)}
                  </option>
                ))}
              </Select>
            </div>
            <div className="w-36">
              <Select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as 'score' | 'plays' | 'id')
                  setSongPage(0)
                }}
              >
                <option value="score">{bi('按成绩排序', 'Sort: Score')}</option>
                <option value="plays">{bi('按次数排序', 'Sort: Plays')}</option>
                <option value="id">{bi('按 ID 排序', 'Sort: ID')}</option>
              </Select>
            </div>
          </div>

          {musicQuery.isLoading || (musicQuery.isPending && hasData) ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : filteredSongs.length === 0 ? (
            normalizedMusic.length === 0 ? (
              <EmptyState
                title={bi('还没有乐曲成绩', 'No song scores yet')}
                description={bi('打完一首歌后，这里会列出每个谱面的最佳成绩。', 'Your best score on each chart shows up here after you play.')}
              />
            ) : (
              <EmptyState
                title={bi('没有匹配的乐曲', 'No matching songs')}
                action={
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSongSearch('')
                      setDiffFilter('all')
                      setSongPage(0)
                    }}
                  >
                    {bi('清除筛选', 'Clear filters')}
                  </Button>
                }
              />
            )
          ) : (
            <>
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
                  {pagedSongs.map((row) => {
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
              {songTotalPages > 1 ? (
                <Pagination
                  page={safeSongPage}
                  totalPages={songTotalPages}
                  total={filteredSongs.length}
                  onPageChange={setSongPage}
                  showJump
                />
              ) : null}
            </>
          )}
        </TabPanel>

        {/* ── PLAYLOGS TAB ── */}
        <TabPanel value="playlogs" className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex-1 min-w-[200px]">
              <Input
                value={playlogSearch}
                onChange={(e) => setPlaylogSearch(e.target.value)}
                leadingIcon={<Search className="h-3.5 w-3.5" />}
                placeholder={bi('搜索曲名、曲师或机厅...', 'Search song, artist, or arcade...')}
              />
            </div>
            <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface-subtle p-1">
              {(
                [
                  { id: 'all', label: bi('全部', 'All') },
                  {
                    id: 'fc',
                    label: game === 'chu3' ? 'FC / AJ' : game === 'ongeki' ? 'FC / AB' : 'FC / AP',
                  },
                  { id: 'new', label: bi('新纪录', 'New Record') },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setPlaylogFilter(f.id)
                    setPlaylogPage(0)
                  }}
                  aria-pressed={playlogFilter === f.id}
                  className={cn(
                    'rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
                    playlogFilter === f.id
                      ? 'bg-surface text-fg shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                      : 'text-fg-muted hover:text-fg',
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {playlogsLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : (!useLegacyRecent && playlogPageQuery.isError) || (useLegacyRecent && legacyRecentQuery.isError) ? (
            <EmptyState
              title={bi('读取游玩记录失败', 'Failed to load playlogs')}
              description={
                (useLegacyRecent ? legacyRecentQuery.error : playlogPageQuery.error) instanceof Error
                  ? (useLegacyRecent ? legacyRecentQuery.error : playlogPageQuery.error)?.message
                  : undefined
              }
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void (useLegacyRecent ? legacyRecentQuery.refetch() : playlogPageQuery.refetch())}
                >
                  {bi('重试', 'Retry')}
                </Button>
              }
            />
          ) : playlogItems.length === 0 ? (
            !hasActivePlaylogFilters ? (
              <EmptyState title={bi('还没有游玩记录', 'No plays yet')} />
            ) : (
              <EmptyState
                title={bi('没有匹配的游玩记录', 'No matching plays')}
                action={
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setPlaylogSearch('')
                      setPlaylogFilter('all')
                      setPlaylogPage(0)
                    }}
                  >
                    {bi('清除筛选', 'Clear filters')}
                  </Button>
                }
              />
            )
          ) : (
            <>
              <div className={cn('space-y-2.5 transition-opacity', playlogsFetching && !playlogsLoading && 'opacity-60')}>
                {playlogItems.map((log, idx) => {
                  const m = getMusicMeta(catalog, log.musicId)
                  const chartLv = m?.notes?.[log.level]?.lv
                  const delta = (log.afterRating ?? 0) - (log.beforeRating ?? 0)

                  return (
                    <Card
                      key={`${log.id ?? `${log.musicId}-${log.userPlayDate || log.playDate}`}-${idx}`}
                      padding="none"
                      className="overflow-hidden transition-colors hover:border-border-strong"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedLog(log)}
                        className="group flex w-full items-center gap-3 p-3.5 text-left hover:bg-surface-subtle/40 transition-colors cursor-pointer"
                      >
                        <MusicJacket musicId={log.musicId} game={game} meta={m} size="md" />

                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-medium text-fg truncate max-w-[260px] sm:max-w-none">
                              {m?.name ?? `#${log.musicId}`}
                            </span>
                            <DifficultyBadge game={game} level={log.level} chartLv={chartLv} />
                            <PlaylogStatusBadges game={game} log={log} />
                          </div>

                          <PlaylogInlineJudges game={game} log={log} />

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-fg-subtle tabular-nums">
                            <span>{fmtDateTime(log.userPlayDate || log.playDate)}</span>
                            <span className="font-mono">
                              Combo {fmtNumber(log.maxCombo)}
                              {log.totalCombo ? `/${fmtNumber(log.totalCombo)}` : ''}
                            </span>
                            {log.placeName ? (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3 w-3 shrink-0 opacity-70" />
                                {log.placeName}
                              </span>
                            ) : null}
                            {log.track != null ? (
                              <span className="font-mono">T{log.track}</span>
                            ) : null}
                          </div>
                        </div>

                        <div className="text-right shrink-0 tabular-nums space-y-0.5">
                          <div className="text-sm sm:text-base font-mono font-semibold text-fg">
                            {fmtAccuracy(game, log.achievement)}
                          </div>
                          <div className="flex items-center justify-end gap-1.5 text-xs font-mono">
                            <span className="text-fg-muted">{fmtRating(game, log.afterRating)}</span>
                            {delta !== 0 ? (
                              <span
                                className={cn(
                                  'font-semibold',
                                  delta > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400',
                                )}
                              >
                                {fmtRatingDelta(game, delta)}
                              </span>
                            ) : null}
                          </div>
                        </div>

                        <ChevronRight className="h-4 w-4 text-fg-subtle shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:text-fg" />
                      </button>
                    </Card>
                  )
                })}
              </div>

              <Pagination
                page={safePlaylogPage}
                totalPages={playlogTotalPages}
                total={playlogTotal}
                pageSize={playlogPageSize}
                pageSizeOptions={[20, 50, 100]}
                onPageChange={setPlaylogPage}
                onPageSizeChange={(next) => {
                  setPlaylogPageSize(next)
                  setPlaylogPage(0)
                }}
                showJump
                loading={playlogsFetching}
              />
            </>
          )}
        </TabPanel>

        <Suspense fallback={<PageSkeleton />}>
        <TabPanel value="collection">
          {game === 'chu3' || game === 'mai2' || game === 'ongeki' ? (
            <CollectiblesPage embedded game={game} />
          ) : null}
        </TabPanel>

        <TabPanel value="rivals">
          {game === 'chu3' || game === 'mai2' || game === 'ongeki' ? (
            <FriendsPage embedded game={game} />
          ) : null}
        </TabPanel>

        <TabPanel value="social">
          {game === 'chu3' || game === 'mai2' ? (
            <TeamCirclePage embedded game={game} />
          ) : null}
        </TabPanel>

        <TabPanel value="favorites">
          {game === 'chu3' ? <Chu3FavoritesPage embedded /> : null}
        </TabPanel>

        <TabPanel value="rank">
          {game === 'mai2' ? <Mai2RankPage embedded /> : null}
        </TabPanel>

        <TabPanel value="photos">
          {game === 'mai2' ? <MaiPhotoPage embedded /> : null}
        </TabPanel>

        <TabPanel value="story">
          {game === 'ongeki' ? <On9StoryPage embedded /> : null}
        </TabPanel>

        <TabPanel value="claim">
          {game === 'chu3' ? <Chu3ClaimPage /> : null}
        </TabPanel>

        <TabPanel value="ingame">
          {game === 'chu3' || game === 'mai2' || game === 'ongeki' ? <UserOptionsPage game={game} /> : null}
        </TabPanel>
        </Suspense>

        <TabPanel value="ranking">
          <RankingPage embedded game={game} />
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
                            {entry.anonymous || !entry.userName ? (
                              <span className="text-fg-subtle">{bi('匿名', 'Anonymous')}</span>
                            ) : (
                              <div className="flex items-center gap-2">
                                <PlayerAvatar
                                  game="mai2"
                                  name={entry.userName}
                                  username={entry.username}
                                  profilePicture={entry.profilePicture}
                                  iconId={entry.iconId}
                                  size="xs"
                                />
                                {entry.username ? (
                                  <Link
                                    to={`/u/${encodeURIComponent(entry.username)}`}
                                    className="hover:underline truncate"
                                  >
                                    {entry.userName}
                                  </Link>
                                ) : (
                                  <span className="truncate">{entry.userName}</span>
                                )}
                              </div>
                            )}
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

      {/* Playlog Detail Slide-Over Sheet */}
      <PlaylogDetailSheet
        open={selectedLog != null}
        onClose={() => setSelectedLog(null)}
        game={game}
        log={selectedLog}
        musicMeta={selectedLog ? getMusicMeta(catalog, selectedLog.musicId) : undefined}
      />
    </div>
  )
}
