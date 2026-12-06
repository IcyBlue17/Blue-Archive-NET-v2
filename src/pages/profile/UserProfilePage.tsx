import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Flag, Globe, MapPin, Trophy, Calendar } from 'lucide-react'
import { apiSdx, apiStatic, apiV2, ApiError } from '@/api/client'
import type {
  AquaNetUser,
  CardSummary,
  GenericGameSummary,
  ModerationKind,
  MusicMeta,
  ReportResponse,
} from '@/api/types'
import { GAMES, isGameId, type GameId } from '@/lib/config'
import { useAuth } from '@/lib/auth'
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

  const activeGame: GameId = isGameId(rawGame) ? rawGame : 'mai2'
  const [selectedGame, setSelectedGame] = useState<GameId>(activeGame)
  const currentGame = isGameId(rawGame) ? rawGame : selectedGame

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

  const summaryQuery = useQuery({
    queryKey: ['profile', 'game-summary', username, currentGame],
    queryFn: () =>
      apiV2<GenericGameSummary>(`/api/v2/game/${currentGame}/user-summary`, {
        query: { username },
        noAuth: !isAuthenticated,
      }),
    enabled: Boolean(username),
  })

  const musicCatalogQuery = useQuery({
    queryKey: ['static', currentGame, 'all-music'],
    queryFn: () => apiStatic<Record<string, MusicMeta>>(`/d/${currentGame}/00/all-music.json`),
    staleTime: 600_000,
    enabled: Boolean(username),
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
          {profile.profilePicture ? (
            <img
              src={profile.profilePicture}
              alt={profile.displayName}
              className="h-12 w-12 rounded-full object-cover border border-border shrink-0"
            />
          ) : (
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-subtle border border-border text-sm font-semibold uppercase text-fg shrink-0">
              {profile.displayName.slice(0, 2)}
            </span>
          )}
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-semibold tracking-tight text-fg truncate">
                {profile.displayName}
              </h1>
              <span className="text-xs font-mono text-fg-subtle">@{profile.username}</span>
              {profile.country ? <Badge tone="neutral">{profile.country}</Badge> : null}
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
            <Button variant="outline" size="sm" onClick={() => setReportOpen(true)}>
              <Flag className="h-3.5 w-3.5" />
              {bi('举报', 'Report')}
            </Button>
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
      {summaryQuery.isLoading ? (
        <PageSkeleton />
      ) : !gameSummary ? (
        <EmptyState title={bi('暂无该游戏记录', 'No records for this game')} />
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
              meta={`FC ${fmtNumber(gameSummary.fullCombo)} · AP ${fmtNumber(gameSummary.allPerfect)}`}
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
                        <Badge mono>{levelLabel(currentGame, row.level)}</Badge>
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
