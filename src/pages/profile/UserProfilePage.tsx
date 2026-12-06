import { useState } from 'react'
import { PlayerAvatar } from '@/components/Avatar'
import { CountryCode } from '@/components/CountryCode'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Flag, Globe, MapPin, Trophy, Calendar, UserMinus, UserPlus } from 'lucide-react'
import { apiSdx, apiStatic, apiV2, ApiError } from '@/api/client'
import type {
  AquaNetUser,
  CardSummary,
  GenericGameSummary,
  ModerationKind,
  ReportResponse,
} from '@/api/types'
import { GAMES, isGameId, type GameId } from '@/lib/config'
import { playedGames } from '@/lib/games'
import { useAuth } from '@/lib/auth'
import { difficultyBadgeBackground, normalizeMusicCatalog } from '@/pages/games/shared'
import { useI18n } from '@/lib/i18n'
import { fmtAccuracy, fmtDate, fmtNumber, fmtRating, fmtRelative, levelLabel } from '@/lib/format'
import {
  Badge,
  Button,
  Dialog,
  EmptyState,
  Field,
  PageSkeleton,
  SectionHeader,
  Select,
  Stat,
  StatGrid,
  Tab,
  TabList,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  Textarea,
  toast,
} from '@/components/ui'

export function UserProfilePage() {
  const { username = '', game: rawGame } = useParams<{ username: string; game?: string }>()
  const navigate = useNavigate()
  const { bi, locale, t } = useI18n()
  const { isAuthenticated, user: me } = useAuth()

  const [selectedGame, setSelectedGame] = useState<GameId | null>(null)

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

  const summaryQuery = useQuery({
    queryKey: ['profile', 'game-summary', username, currentGame],
    queryFn: () =>
      apiV2<GenericGameSummary>(`/api/v2/game/${currentGame}/user-summary`, {
        query: { username },
        noAuth: !isAuthenticated,
      }),
    enabled: Boolean(username) && gamesQuery.isFetched && hasSave,
  })

  const musicCatalogQuery = useQuery({
    queryKey: ['static', currentGame, 'all-music'],
    queryFn: async () => normalizeMusicCatalog(await apiStatic<Record<string, unknown>>(`/d/${currentGame}/00/all-music.json`)),
    staleTime: 600_000,
    enabled: Boolean(username) && hasSave,
  })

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

  if (profileQuery.isLoading) return <PageSkeleton />

  const profile = profileQuery.data
  if (!profile) {
    return <EmptyState title={bi('未找到用户', 'User not found')} />
  }

  const isSelf = me?.username === profile.username
  const gameSummary = summaryQuery.data
  const musicMap = musicCatalogQuery.data ?? {}

  const handleGameChange = (next: string) => {
    if (!isGameId(next)) return
    setSelectedGame(next)
    if (rawGame) {
      navigate(`/u/${encodeURIComponent(username)}/${next}`, { replace: true })
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-border">
        <div className="flex items-start gap-3.5 min-w-0">
          <PlayerAvatar
            name={profile.displayName || profile.username}
            username={profile.username}
            profilePicture={profile.profilePicture}
            size="lg"
          />
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-semibold tracking-tight text-fg truncate">
                {profile.displayName || profile.username}
              </h1>
              <span className="text-xs text-fg-subtle">@{profile.username}</span>
              <CountryCode code={profile.country} />
            </div>
            {profile.profileBio ? (
              <p className="text-xs text-fg-muted max-w-xl">{profile.profileBio}</p>
            ) : null}
            <div className="flex flex-wrap items-center gap-3 text-xs text-fg-subtle tabular-nums">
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
                {fmtDate(profile.regTime)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isSelf ? (
            <Link to="/settings">
              <Button variant="outline" size="sm">
                {bi('编辑资料', 'Edit profile')}
              </Button>
            </Link>
          ) : isAuthenticated ? (
            <>
              {(currentGame === 'chu3' || currentGame === 'mai2' || currentGame === 'ongeki') &&
              typeof gameSummary?.rival === 'boolean' ? (
                <Button
                  variant={gameSummary.rival ? 'outline' : 'primary'}
                  size="sm"
                  loading={rivalMutation.isPending}
                  onClick={() => rivalMutation.mutate(!gameSummary.rival)}
                >
                  {gameSummary.rival ? <UserMinus className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
                  {gameSummary.rival ? bi('移除Rivals', 'Remove rival') : bi('加为Rivals', 'Add rival')}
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

      {/* Game Tabs */}
      <Tabs value={currentGame} onValueChange={handleGameChange}>
        <TabList>
          {GAMES.map((g) => {
            const gInfo = gamesQuery.data?.[g.id]
            return (
              <Tab
                key={g.id}
                value={g.id}
                badge={gInfo ? fmtRating(g.id, gInfo.rating) : undefined}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: g.accent }}
                />
                {g.name}
              </Tab>
            )
          })}
        </TabList>
      </Tabs>

      {/* Game Stats */}
      {summaryQuery.isLoading || gamesQuery.isLoading ? (
        <PageSkeleton />
      ) : !gameSummary ? (
        <EmptyState
          title={
            hasSave
              ? bi('暂时无法读取这个游戏的记录', 'Could not load records for this game')
              : bi(`${profile.displayName || profile.username} 还没玩过这个游戏`, `${profile.displayName || profile.username} has not played this game yet`, `${profile.displayName || profile.username} さんはまだこのゲームをプレイしていません`)
          }
        />
      ) : (
        <div className="space-y-6">
          <StatGrid>
            <Stat
              label={t('metric.rating')}
              value={fmtRating(currentGame, gameSummary.rating)}
              meta={`${t('metric.highest')} ${fmtRating(currentGame, gameSummary.ratingHighest)}`}
              icon={<Trophy className="h-3.5 w-3.5" />}
            />
            <Stat
              label={t('metric.rank')}
              value={gameSummary.serverRank ? `#${gameSummary.serverRank}` : '—'}
              meta={gameSummary.name}
            />
            <Stat
              label={t('metric.plays')}
              value={fmtNumber(gameSummary.plays)}
              meta={
                <span className="inline-flex items-center gap-2">
                  <span>FC {fmtNumber(gameSummary.fullCombo)}</span>
                  <span>AP {fmtNumber(gameSummary.allPerfect)}</span>
                </span>
              }
            />
            <Stat
              label={t('metric.lastSeen')}
              value={fmtRelative(gameSummary.lastSeen, locale)}
              meta={gameSummary.lastVersion || undefined}
            />
          </StatGrid>

          <section className="space-y-3">
            <SectionHeader title={bi('最近成绩', 'Recent Plays')} />
            {(gameSummary.recent ?? []).length === 0 ? (
              <EmptyState title={t('common.empty')} />
            ) : (
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeader>{bi('乐曲', 'Track')}</TableHeader>
                    <TableHeader>{bi('难度', 'Diff')}</TableHeader>
                    <TableHeader className="text-right">{t('metric.score')}</TableHeader>
                    <TableHeader className="text-right">{t('metric.rating')}</TableHeader>
                    <TableHeader className="text-right">{bi('时间', 'Time')}</TableHeader>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {gameSummary.recent.slice(0, 12).map((row, idx) => (
                    <TableRow key={`${row.musicId}-${row.playDate}-${idx}`}>
                      <TableCell className="font-medium max-w-[260px] truncate">
                        {musicMap[String(row.musicId)]?.name ?? `#${row.musicId}`}
                      </TableCell>
                      <TableCell>
                        <Badge
                          mono
                          className="border-transparent font-semibold text-white"
                          style={{ background: difficultyBadgeBackground(currentGame, row.level) }}
                        >
                          {levelLabel(currentGame, row.level)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums">
                        {fmtAccuracy(currentGame, row.achievement)}
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums">
                        {fmtRating(currentGame, row.afterRating)}
                      </TableCell>
                      <TableCell className="text-right text-xs text-fg-subtle tabular-nums whitespace-nowrap">
                        {fmtRelative(row.playDate, locale)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </section>
        </div>
      )}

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
