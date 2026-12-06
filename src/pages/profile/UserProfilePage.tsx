import { useMemo, useState, type CSSProperties } from 'react'
import { PlayerAvatar } from '@/components/Avatar'
import { CountryCode } from '@/components/CountryCode'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Calendar, Eye, EyeOff, Flag, Globe, MapPin, Palette, Pencil, UserMinus, UserPlus } from 'lucide-react'
import { apiSdx, apiV2, ApiError } from '@/api/client'
import type {
  AquaNetUser,
  CardSummary,
  GenericGamePlaylog,
  GenericGameSummary,
  ModerationKind,
  ReportResponse,
  TrendEntry,
} from '@/api/types'
import { GAMES, GAME_MAP, isGameId, type GameId } from '@/lib/config'
import { playedGames } from '@/lib/games'
import { useAuth } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { fmtDate, fmtRating } from '@/lib/format'
import { tierOf } from '@/lib/ratingTiers'
import { parseRatingComposition } from '@/lib/ratingComposition'
import { useMusicCatalog } from '@/pages/games/shared'
import {
  Button,
  Dialog,
  EmptyState,
  Field,
  PageSkeleton,
  Select,
  Skeleton,
  Tab,
  TabList,
  Tabs,
  Textarea,
  toast,
} from '@/components/ui'
import { bannerBackground, MAX_PINNED, useProfileCustomization, type PinnedChart, type SectionId, type Visibility } from './customization'
import { type SectionAccess } from './ProfileSection'
import { normalizeUserMusic, type UserMusicRow } from './profileStats'
import { useCollectibles } from './collectibles'
import { CustomizeSheet } from './CustomizeSheet'
import { RatingTrendSection } from './sections/RatingTrendSection'
import { ActivityHeatmapSection } from './sections/ActivityHeatmapSection'
import { BestWallSection } from './sections/BestWallSection'
import { CompletionSection } from './sections/CompletionSection'
import { PinnedSection, RecordsSection, StatsSection } from './sections/OverviewSections'
import { TimelineSection, TopSection } from './sections/ActivitySections'
import { ShowcaseSection } from './sections/ShowcaseSection'

const RICH_GAMES: GameId[] = ['mai2', 'chu3', 'ongeki']

export function UserProfilePage() {
  const { username = '', game: rawGame } = useParams<{ username: string; game?: string }>()
  const navigate = useNavigate()
  const { bi, locale, t } = useI18n()
  const { isAuthenticated, user: me } = useAuth()

  const [selectedGame, setSelectedGame] = useState<GameId | null>(null)
  const [customizeOpen, setCustomizeOpen] = useState(false)
  const [preview, setPreview] = useState(false)

  const [reportOpen, setReportOpen] = useState(false)
  const [reportKind, setReportKind] = useState<ModerationKind>('user_name')
  const [reportReason, setReportReason] = useState('')

  const profileQuery = useQuery({
    queryKey: ['profile', 'info', username],
    queryFn: () =>
      apiV2<AquaNetUser>('/api/v2/user/user-info', {
        query: { username },
        noAuth: !isAuthenticated,
      }),
    enabled: Boolean(username),
  })

  const gamesQuery = useQuery({
    queryKey: ['profile', 'games', username],
    queryFn: () =>
      apiV2<CardSummary>('/api/v2/card/user-games', {
        query: { username },
        noAuth: !isAuthenticated,
      }),
    enabled: Boolean(username),
  })

  // Show the game this player played most recently unless the URL names one.
  const played = playedGames(gamesQuery.data)
  const currentGame: GameId = isGameId(rawGame) ? rawGame : (selectedGame ?? played[0] ?? 'mai2')
  const hasSave = gamesQuery.isSuccess ? played.includes(currentGame) : true
  const rich = RICH_GAMES.includes(currentGame)

  const summaryQuery = useQuery({
    queryKey: ['profile', 'game-summary', username, currentGame],
    queryFn: () =>
      apiV2<GenericGameSummary>(`/api/v2/game/${currentGame}/user-summary`, {
        query: { username },
        noAuth: !isAuthenticated,
      }),
    enabled: Boolean(username) && gamesQuery.isFetched && hasSave,
  })
  const loaded = Boolean(summaryQuery.data)

  const catalogQuery = useMusicCatalog(currentGame, Boolean(username) && hasSave)
  const catalog = catalogQuery.data

  const trendQuery = useQuery({
    queryKey: ['profile', 'trend', username, currentGame],
    queryFn: () => apiV2<TrendEntry[]>(`/api/v2/game/${currentGame}/trend`, { query: { username }, noAuth: !isAuthenticated }),
    enabled: loaded,
  })

  // Every playlog (AquaDX `recent` is not paged). Feeds the timeline, most played and records.
  const recentQuery = useQuery({
    queryKey: ['profile', 'recent', username, currentGame],
    queryFn: () =>
      apiV2<GenericGamePlaylog[]>(`/api/v2/game/${currentGame}/recent`, { query: { username }, noAuth: !isAuthenticated }),
    enabled: loaded,
  })

  const detailQuery = useQuery({
    queryKey: ['profile', 'user-detail', username, currentGame],
    queryFn: () =>
      apiV2<Record<string, unknown>>(`/api/v2/game/${currentGame}/user-detail`, { query: { username }, noAuth: !isAuthenticated }),
    enabled: loaded && rich,
  })

  const musicIds = useMemo(() => Object.keys(catalog ?? {}).map(Number).filter(Boolean), [catalog])
  // Best score per chart, for completion, pinned cards and FC / AP marks on the wall.
  const musicQuery = useQuery({
    queryKey: ['profile', 'user-music', username, currentGame, musicIds.length],
    queryFn: () =>
      apiV2<UserMusicRow[]>(`/api/v2/game/${currentGame}/user-music-from-list`, {
        query: { username },
        body: musicIds,
        noAuth: !isAuthenticated,
      }),
    enabled: loaded && rich && musicIds.length > 0,
  })

  const collectibles = useCollectibles(currentGame, loaded && rich)
  const custom = useProfileCustomization(username)

  const qc = useQueryClient()
  // Add / remove this player as a rival (old frontend's profile button; Chusan.kt / Maimai2.kt / Ongeki.kt rival/add|remove).
  const rivalMutation = useMutation({
    mutationFn: async (add: boolean) => {
      if (add) {
        await apiV2(`/api/v2/game/${currentGame}/rival/add`, { query: { username } })
        return
      }
      const id = summaryQuery.data?.rivalExtId
      if (id == null) throw new Error(bi('找不到Rivals ID', 'Missing rival id'))
      await apiV2(`/api/v2/game/${currentGame}/rival/remove`, {
        query: currentGame === 'mai2' ? { rivalId: id } : { rivalExtId: id },
      })
    },
    onSuccess: (_r, add) => {
      void qc.invalidateQueries({ queryKey: ['profile', 'game-summary', username, currentGame] })
      void qc.invalidateQueries({ queryKey: ['rivals', currentGame] })
      toast.success(add ? bi('已添加Rivals', 'Rival added') : bi('已移除Rivals', 'Rival removed'))
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : bi('操作失败', 'Failed')),
  })

  const reportMutation = useMutation({
    mutationFn: () =>
      apiSdx<ReportResponse>('/api/sdx/report', {
        method: 'POST',
        body: {
          kind: reportKind,
          targetId: String(profileQuery.data?.auId ?? username),
          reason: reportReason.trim(),
          content: profileQuery.data?.displayName ?? username,
        },
      }),
    onSuccess: () => {
      toast.success(bi('举报已提交', 'Report submitted'))
      setReportOpen(false)
      setReportReason('')
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('提交失败', 'Submit failed'))
    },
  })

  const summary = summaryQuery.data
  const groups = useMemo(
    () => parseRatingComposition(currentGame, summary?.ratingComposition, summary?.lastVersion, catalog),
    [currentGame, summary?.ratingComposition, summary?.lastVersion, catalog],
  )
  const bests = useMemo(() => normalizeUserMusic(currentGame, musicQuery.data), [currentGame, musicQuery.data])
  const logs = recentQuery.data ?? summary?.recent ?? []
  const trend = trendQuery.data ?? []

  if (profileQuery.isLoading) return <PageSkeleton />

  const profile = profileQuery.data
  if (!profile) {
    return <EmptyState title={bi('未找到用户', 'User not found')} />
  }

  const isSelf = me?.username === profile.username
  const editing = isSelf && !preview
  const c = custom.data
  const accent = c.accent ?? GAME_MAP[currentGame]?.accent ?? '#0ea5e9'
  const pinned = c.pinned[currentGame] ?? []
  const displayName = profile.displayName || profile.username
  const about = c.about.trim() || profile.profileBio || ''
  const tier = summary ? tierOf(currentGame, summary.rating) : null

  // Visitors never see 'self' or 'hidden' sections; the owner sees all, with markers.
  const visibility = { ...c.visibility }
  if (!editing) {
    for (const k of Object.keys(visibility) as SectionId[]) if (visibility[k] !== 'public') visibility[k] = 'hidden'
  }
  const access: SectionAccess = {
    editing,
    visibility: editing ? c.visibility : visibility,
    onVisibilityChange: (id: SectionId, v: Visibility) => {
      void custom.save({ ...c, visibility: { ...c.visibility, [id]: v } })
    },
  }

  const togglePin = (chart: PinnedChart) => {
    const exists = pinned.some((p) => p.musicId === chart.musicId && p.level === chart.level)
    if (!exists && pinned.length >= MAX_PINNED) {
      toast.error(bi(`最多置顶 ${MAX_PINNED} 张`, `Up to ${MAX_PINNED} pins`))
      return
    }
    const next = exists ? pinned.filter((p) => !(p.musicId === chart.musicId && p.level === chart.level)) : [...pinned, chart]
    void custom.save({ ...c, pinned: { ...c.pinned, [currentGame]: next } })
  }

  const handleGameChange = (next: string) => {
    if (!isGameId(next)) return
    setSelectedGame(next)
    if (rawGame) {
      navigate(`/u/${encodeURIComponent(username)}/${next}`, { replace: true })
    }
  }

  const detail = detailQuery.data

  return (
    <div className="space-y-5" style={{ '--pa': accent } as CSSProperties}>
      {/* Hero */}
      <div className="overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="relative h-28 sm:h-44" style={{ background: bannerBackground(c, accent) }}>
          <div className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent" />
        </div>
        <div className="px-4 pb-4 sm:px-6 sm:pb-5">
          <div className="-mt-9 flex flex-wrap items-end justify-between gap-3 sm:-mt-12">
            <PlayerAvatar
              name={displayName}
              username={profile.username}
              profilePicture={profile.profilePicture}
              game={currentGame}
              iconId={Number(detail?.iconId ?? 0) || undefined}
              characterId={Number(detail?.characterId ?? 0) || undefined}
              cardId={Number(detail?.cardId ?? 0) || undefined}
              size="xl"
              className="relative z-10 h-[72px] w-[72px] shadow-md ring-4 ring-surface sm:h-24 sm:w-24 sm:text-2xl"
            />
            <div className="flex flex-wrap items-center gap-2 pb-0.5">
              {isSelf ? (
                <>
                  <Button variant="outline" size="sm" onClick={() => setPreview((p) => !p)} aria-pressed={preview}>
                    {preview ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    <span className="hidden sm:inline">{preview ? bi('退出访客视角', 'Exit preview') : bi('访客视角', 'View as visitor')}</span>
                  </Button>
                  <Link to="/settings">
                    <Button variant="outline" size="sm">
                      <Pencil className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">{bi('编辑资料', 'Edit profile')}</span>
                    </Button>
                  </Link>
                  <Button variant="primary" size="sm" onClick={() => setCustomizeOpen(true)}>
                    <Palette className="h-3.5 w-3.5" />
                    {bi('自定义主页', 'Customize')}
                  </Button>
                </>
              ) : isAuthenticated ? (
                <>
                  {rich && typeof summary?.rival === 'boolean' ? (
                    <Button
                      variant={summary.rival ? 'outline' : 'primary'}
                      size="sm"
                      loading={rivalMutation.isPending}
                      onClick={() => rivalMutation.mutate(!summary.rival)}
                    >
                      {summary.rival ? <UserMinus className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
                      {summary.rival ? bi('移除Rivals', 'Remove rival') : bi('加为Rivals', 'Add rival')}
                    </Button>
                  ) : null}
                  <Button variant="outline" size="sm" onClick={() => setReportOpen(true)}>
                    <Flag className="h-3.5 w-3.5" />
                    {bi('举报', 'Report')}
                  </Button>
                </>
              ) : null}
            </div>
          </div>

          <div className="mt-3 space-y-2">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h1 className="truncate text-xl font-bold tracking-tight text-fg sm:text-2xl">{displayName}</h1>
              <span className="text-sm text-fg-subtle">@{profile.username}</span>
              <CountryCode code={profile.country} />
              {summary && tier ? (
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold text-white tabular-nums"
                  style={{ background: tier.color }}
                  title={GAME_MAP[currentGame]?.name}
                >
                  {fmtRating(currentGame, summary.rating)}
                  <span className="opacity-80">· {locale === 'zh' ? tier.zh : tier.en}</span>
                </span>
              ) : null}
            </div>
            {about ? <p className="max-w-2xl whitespace-pre-line text-sm leading-relaxed text-fg-muted">{about}</p> : null}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-subtle tabular-nums">
              {profile.profileLocation ? (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  {profile.profileLocation}
                </span>
              ) : null}
              {profile.region ? (
                <span className="inline-flex items-center gap-1">
                  <Globe className="h-3 w-3" />
                  {profile.region}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {bi(`${fmtDate(profile.regTime)} 加入`, `Joined ${fmtDate(profile.regTime)}`)}
              </span>
              {summary?.name ? (
                <span className="inline-flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: GAME_MAP[currentGame]?.accent }} />
                  {bi('游戏内名', 'In-game')} {summary.name}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {preview ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-[var(--pa)]/40 bg-[color-mix(in_srgb,var(--pa)_8%,transparent)] px-3 py-2 text-xs text-fg">
          <span className="inline-flex items-center gap-1.5">
            <Eye className="h-3.5 w-3.5" />
            {bi('正在以访客视角查看：「仅自己」和「隐藏」的板块不会显示。', 'Previewing as a visitor: "Only me" and hidden sections are not shown.')}
          </span>
          <Button size="xs" variant="ghost" onClick={() => setPreview(false)}>
            {bi('退出', 'Exit')}
          </Button>
        </div>
      ) : null}

      {/* Game Tabs */}
      <Tabs value={currentGame} onValueChange={handleGameChange}>
        <TabList>
          {GAMES.map((g) => {
            const gInfo = gamesQuery.data?.[g.id]
            return (
              <Tab key={g.id} value={g.id} badge={gInfo ? fmtRating(g.id, gInfo.rating) : undefined}>
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: g.accent }} />
                {g.name}
              </Tab>
            )
          })}
        </TabList>
      </Tabs>

      {summaryQuery.isLoading || gamesQuery.isLoading ? (
        <PageSkeleton />
      ) : !summary ? (
        <EmptyState
          title={
            hasSave
              ? bi('暂时无法读取这个游戏的记录', 'Could not load records for this game')
              : bi(`${displayName} 还没玩过这个游戏`, `${displayName} has not played this game yet`, `${displayName} さんはまだこのゲームをプレイしていません`)
          }
        />
      ) : (
        <div className="space-y-4">
          <StatsSection access={access} game={currentGame} summary={summary} />

          {rich ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <ShowcaseSection
                access={access}
                game={currentGame}
                detail={detail}
                collectibles={collectibles}
                favoriteSongs={c.favoriteSongs[currentGame] ?? []}
                favoriteCharacter={c.favoriteCharacter[currentGame]}
                catalog={catalog}
              />
              <RecordsSection access={access} game={currentGame} summary={summary} trend={trend} logs={logs} catalog={catalog} />
            </div>
          ) : (
            <RecordsSection access={access} game={currentGame} summary={summary} trend={trend} logs={logs} catalog={catalog} />
          )}

          {rich ? (
            <PinnedSection
              access={access}
              game={currentGame}
              pinned={pinned}
              bests={bests}
              catalog={catalog}
              onUnpin={editing ? togglePin : undefined}
            />
          ) : null}

          {trendQuery.isLoading ? (
            <Skeleton className="h-72 w-full rounded-xl" />
          ) : (
            <RatingTrendSection
              access={access}
              game={currentGame}
              trend={trend}
              accent={accent}
              ratingHighest={summary.ratingHighest}
            />
          )}

          {rich ? (
            <BestWallSection
              access={access}
              game={currentGame}
              groups={groups}
              catalog={catalog}
              bests={bests}
              playerName={summary.name || displayName}
              rating={summary.rating}
              pinned={pinned}
              onTogglePin={editing ? togglePin : undefined}
            />
          ) : null}

          <div className="grid gap-4 lg:grid-cols-2">
            {rich ? (
              <CompletionSection
                access={access}
                game={currentGame}
                catalog={catalog}
                bests={bests}
                loading={musicQuery.isLoading || catalogQuery.isLoading}
              />
            ) : null}
            <TopSection access={access} game={currentGame} logs={logs} catalog={catalog} />
          </div>

          <ActivityHeatmapSection access={access} trend={trend} accent={accent} />

          <TimelineSection access={access} game={currentGame} logs={logs} catalog={catalog} />
        </div>
      )}

      {customizeOpen ? (
        <CustomizeSheet
          open
          onClose={() => setCustomizeOpen(false)}
          value={c}
          onSave={custom.save}
          saving={custom.isSaving}
          game={currentGame}
          catalog={catalog}
          collectibles={collectibles}
          fallbackAbout={profile.profileBio}
        />
      ) : null}

      {/* Report Dialog */}
      <Dialog
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title={bi('举报用户内容', 'Report Content')}
        size="sm"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setReportOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={reportMutation.isPending}
              disabled={!reportReason.trim()}
              onClick={() => reportMutation.mutate()}
            >
              {bi('提交举报', 'Submit')}
            </Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <Field label={bi('类型', 'Kind')} htmlFor="report-kind">
            <Select
              id="report-kind"
              value={reportKind}
              onChange={(e) => setReportKind(e.target.value as ModerationKind)}
              options={[
                { value: 'user_name', label: bi('昵称 / 用户名', 'Username / Display Name') },
                { value: 'portrait', label: bi('头像', 'Portrait') },
                { value: 'photo', label: bi('照片', 'Photo') },
                { value: 'mai2_circle_name', label: bi('maimai 社团名', 'maimai Circle Name') },
                { value: 'chu3_team_name', label: bi('CHUNITHM 团队名', 'CHUNITHM Team Name') },
              ]}
            />
          </Field>
          <Field label={t('common.reason')} htmlFor="report-reason" required>
            <Textarea
              id="report-reason"
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder={bi('简要说明原因', 'Brief reason')}
            />
          </Field>
        </div>
      </Dialog>
    </div>
  )
}
