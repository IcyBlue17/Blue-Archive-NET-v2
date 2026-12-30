import { useState } from 'react'
import { Link } from 'react-router-dom'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleStop, Pencil, Plus, Shuffle } from 'lucide-react'
import { ApiError, apiSdx } from '@/api/client'
import type {
  Chu3TeamCourse,
  Chu3TeamCourseHistory,
  Chu3TeamCourseRanking,
  Chu3TeamCourseTrack,
  MusicMeta,
} from '@/api/types'
import { useI18n } from '@/lib/i18n'
import { fmtDate, fmtDateTime, fmtNumber, fmtRelative } from '@/lib/format'
import { PlayerAvatar } from '@/components/Avatar'
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Dialog,
  EmptyState,
  Pagination,
  SectionHeader,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from '@/components/ui'
import { DifficultyBadge, getErrMessage, getMusicMeta, MusicJacket, useMusicCatalog } from './shared'
import {
  ruleLabel,
  selectLevelLabel,
  TeamCourseEditor,
  trackChartLv,
  trackMusicName,
  trackSummary,
} from './TeamCourseEditor'

type MusicCatalog = Record<string, MusicMeta>

export function TeamCoursePanel({ inTeam, canManage }: { inTeam: boolean; canManage: boolean }) {
  const { bi } = useI18n()
  const qc = useQueryClient()
  const catalogQuery = useMusicCatalog('chu3')
  const catalog = catalogQuery.data

  const currentQuery = useQuery({
    queryKey: ['chu3', 'team-course'],
    // 204 (no active course) becomes null.
    queryFn: async () => (await apiSdx<Chu3TeamCourse | undefined>('/api/sdx/game/chu3/team/course')) ?? null,
    enabled: inTeam,
    retry: false,
  })

  const [historyPage, setHistoryPage] = useState(0)
  const historyQuery = useQuery({
    queryKey: ['chu3', 'team-course-history', historyPage],
    queryFn: () =>
      apiSdx<Chu3TeamCourseHistory>('/api/sdx/game/chu3/team/course/history', {
        query: { page: historyPage, size: 10 },
      }),
    enabled: inTeam && currentQuery.isSuccess,
    placeholderData: keepPreviousData,
  })

  const [detailId, setDetailId] = useState<number | null>(null)
  const detailQuery = useQuery({
    queryKey: ['chu3', 'team-course-history-detail', detailId],
    queryFn: () => apiSdx<Chu3TeamCourse>(`/api/sdx/game/chu3/team/course/history/${detailId}`),
    enabled: detailId != null,
  })

  const [editor, setEditor] = useState<{ course: Chu3TeamCourse | null } | null>(null)
  const [endOpen, setEndOpen] = useState(false)

  const endMut = useMutation({
    mutationFn: () => apiSdx('/api/sdx/game/chu3/team/course', { method: 'DELETE' }),
    onSuccess: () => {
      setEndOpen(false)
      void qc.invalidateQueries({ queryKey: ['chu3'] })
      toast.success(bi('队伍课题已结束', 'Team course ended', 'チームコースを終了しました'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  if (!inTeam) {
    return (
      <EmptyState
        title={bi('还没有加入团队', 'You are not in a team yet', 'まだチームに参加していません')}
        description={bi(
          '加入或创建团队后才能使用队伍课题。',
          'Join or create a team to use team courses.',
          'チームに参加または作成すると、チームコースを利用できます。',
        )}
      />
    )
  }

  if (currentQuery.isLoading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    )
  }

  if (currentQuery.isError) {
    const err = currentQuery.error
    if (err instanceof ApiError && err.status === 404 && err.raw === 'Not found') {
      return (
        <EmptyState
          title={bi(
            '服务器暂不支持队伍课题',
            'Team courses are not supported by this server',
            'このサーバーはチームコースに対応していません',
          )}
        />
      )
    }
    return (
      <EmptyState
        title={bi('读取失败', 'Failed to load')}
        description={getErrMessage(err)}
        action={
          <Button size="xs" variant="outline" onClick={() => void currentQuery.refetch()}>
            {bi('重试', 'Retry')}
          </Button>
        }
      />
    )
  }

  const current = currentQuery.data ?? null

  return (
    <div className="space-y-4">
      {current ? (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-base font-semibold tracking-tight text-fg truncate">{current.courseName}</h2>
              <Badge tone="neutral" mono>
                #{current.orderId}
              </Badge>
            </div>
            {current.canManage ? (
              <div className="flex items-center gap-2">
                <Button size="xs" variant="outline" onClick={() => setEditor({ course: current })}>
                  <Pencil className="h-3 w-3" />
                  {bi('编辑', 'Edit')}
                </Button>
                <Button size="xs" variant="danger" onClick={() => setEndOpen(true)}>
                  <CircleStop className="h-3 w-3" />
                  {bi('结束课题', 'End course', 'コースを終了')}
                </Button>
              </div>
            ) : null}
          </div>
          <CourseInfo course={current} />
          <CourseTracks tracks={current.tracks} catalog={catalog} />
          <CourseRankingTable ranking={current.ranking} />
        </Card>
      ) : (
        <EmptyState
          title={bi('当前没有队伍课题', 'No current team course', '現在のチームコースはありません')}
          description={
            canManage
              ? bi(
                  '设定 3 首曲目，队员就能在机台上一起挑战。',
                  'Set 3 songs and your team can challenge them together at the cabinet.',
                  '3曲を設定すると、メンバーは筐体で一緒に挑戦できます。',
                )
              : bi(
                  '等待队长设定课题。',
                  'Waiting for the leader to set a course.',
                  'リーダーがコースを設定するのをお待ちください。',
                )
          }
          action={
            canManage ? (
              <Button size="sm" variant="primary" onClick={() => setEditor({ course: null })}>
                <Plus className="h-3.5 w-3.5" />
                {bi('新建课题', 'Create course', 'コースを作成')}
              </Button>
            ) : undefined
          }
        />
      )}

      <section className="space-y-3">
        <SectionHeader
          title={bi('往期课题', 'Past courses', '過去のコース')}
          meta={historyQuery.data?.total}
        />
        {historyQuery.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : historyQuery.isError ? (
          <EmptyState
            title={bi('读取失败', 'Failed to load')}
            description={getErrMessage(historyQuery.error)}
            action={
              <Button size="xs" variant="outline" onClick={() => void historyQuery.refetch()}>
                {bi('重试', 'Retry')}
              </Button>
            }
          />
        ) : (historyQuery.data?.items.length ?? 0) === 0 ? (
          <p className="text-xs text-fg-subtle">
            {bi('还没有往期课题。', 'No past courses yet.', '過去のコースはまだありません。')}
          </p>
        ) : (
          <>
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeader>{bi('期号', 'Order', '期')}</TableHeader>
                  <TableHeader>{bi('课题名', 'Course', 'コース名')}</TableHeader>
                  <TableHeader>{bi('曲目', 'Songs', '楽曲')}</TableHeader>
                  <TableHeader>{bi('期间', 'Period', '期間')}</TableHeader>
                  <TableHeader>{bi('操作', 'Actions', '操作')}</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {(historyQuery.data?.items ?? []).map((item) => {
                  const summary = item.tracks.map((tr) => trackSummary(catalog, tr, bi)).join(' / ')
                  return (
                    <TableRow key={item.orderId}>
                      <TableCell className="font-mono tabular-nums text-fg-subtle">#{item.orderId}</TableCell>
                      <TableCell className="font-medium text-fg">{item.courseName}</TableCell>
                      <TableCell>
                        <span className="block max-w-[18rem] truncate text-xs text-fg-muted" title={summary}>
                          {summary}
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-fg-subtle tabular-nums">
                        {fmtDate(item.createdAt)} – {fmtDate(item.closedAt)}
                      </TableCell>
                      <TableCell>
                        <Button size="xs" variant="outline" onClick={() => setDetailId(item.orderId)}>
                          {bi('查看', 'View', '表示')}
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
            {(historyQuery.data?.totalPages ?? 1) > 1 ? (
              <Pagination
                page={historyPage}
                totalPages={historyQuery.data?.totalPages ?? 1}
                total={historyQuery.data?.total}
                onPageChange={setHistoryPage}
                loading={historyQuery.isFetching}
              />
            ) : null}
          </>
        )}
      </section>

      {editor ? (
        <TeamCourseEditor
          key={editor.course ? `edit-${editor.course.orderId}` : 'new'}
          course={editor.course}
          onClose={() => setEditor(null)}
        />
      ) : null}

      <ConfirmDialog
        open={endOpen}
        onClose={() => {
          if (!endMut.isPending) setEndOpen(false)
        }}
        onConfirm={() => endMut.mutate()}
        danger
        loading={endMut.isPending}
        title={bi('结束队伍课题？', 'End this team course?', 'チームコースを終了しますか？')}
        confirmLabel={bi('结束课题', 'End course', 'コースを終了')}
        cancelLabel={bi('取消', 'Cancel', 'キャンセル')}
      >
        <p className="text-sm text-fg-muted">
          {bi(
            '机台上不再显示这个课题，成绩可以在往期里查看。',
            'The course will no longer appear on the cabinet. Scores stay in Past courses.',
            'このコースは筐体に表示されなくなります。スコアは過去のコースで確認できます。',
          )}
        </p>
      </ConfirmDialog>

      <Dialog
        open={detailId != null}
        onClose={() => setDetailId(null)}
        size="xl"
        title={
          detailQuery.data
            ? `#${detailQuery.data.orderId} ${detailQuery.data.courseName}`
            : detailId != null
              ? `#${detailId}`
              : ''
        }
      >
        <div className="space-y-4">
          <p className="text-xs text-fg-subtle">
            {bi(
              '排名只包含目前仍在团队里的成员。',
              'Rankings only include members still in the team.',
              'ランキングには現在チームに所属しているメンバーのみ表示されます。',
            )}
          </p>
          {detailQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-32 w-full" />
            </div>
          ) : detailQuery.isError ? (
            <EmptyState
              title={bi('读取失败', 'Failed to load')}
              description={getErrMessage(detailQuery.error)}
              action={
                <Button size="xs" variant="outline" onClick={() => void detailQuery.refetch()}>
                  {bi('重试', 'Retry')}
                </Button>
              }
            />
          ) : detailQuery.data ? (
            <>
              <CourseInfo course={detailQuery.data} />
              <CourseTracks tracks={detailQuery.data.tracks} catalog={catalog} />
              <CourseRankingTable ranking={detailQuery.data.ranking} />
            </>
          ) : null}
        </div>
      </Dialog>
    </div>
  )
}

function CourseInfo({ course }: { course: Chu3TeamCourse }) {
  const { bi } = useI18n()
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-fg-muted">
      <Badge tone="info">{ruleLabel(course.ruleId, bi)}</Badge>
      <span className="font-mono tabular-nums">LIFE {course.life}</span>
      <span className="text-fg-subtle">
        {bi('开始时间', 'Started', '開始日時')}{' '}
        <span className="font-mono tabular-nums">{fmtDateTime(course.createdAt)}</span>
      </span>
    </div>
  )
}

function CourseTracks({ tracks, catalog }: { tracks: Chu3TeamCourseTrack[]; catalog?: MusicCatalog }) {
  const { bi } = useI18n()
  return (
    <div className="grid gap-2.5 sm:grid-cols-3">
      {tracks.map((track, i) => (
        <div key={track.track ?? i} className="space-y-2 rounded-lg border border-border bg-surface-subtle/40 p-2.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle font-mono">
            TRACK {(track.track ?? i) + 1}
          </div>
          {track.type === 'music' ? (
            <div className="flex items-center gap-2.5 min-w-0">
              <MusicJacket
                musicId={track.musicId ?? 0}
                game="chu3"
                meta={track.musicId != null ? getMusicMeta(catalog, track.musicId) : undefined}
                size="sm"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="truncate text-sm font-medium text-fg">{trackMusicName(catalog, track)}</div>
                {track.level != null ? (
                  <DifficultyBadge game="chu3" level={track.level} chartLv={trackChartLv(catalog, track)} />
                ) : null}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-fg-subtle">
                <Shuffle className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold tracking-tight text-fg font-mono">
                  {selectLevelLabel(track.selectLevel ?? 0)}
                </div>
                <div className="text-xs text-fg-subtle">
                  {bi('随机选曲', 'Random pick', 'ランダム選曲')}
                </div>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

function CourseRankingTable({ ranking }: { ranking?: Chu3TeamCourseRanking[] }) {
  const { bi, locale } = useI18n()
  return (
    <Table>
      <TableHead>
        <TableRow>
          <TableHeader>{bi('名次', 'Rank')}</TableHeader>
          <TableHeader>{bi('玩家', 'Player')}</TableHeader>
          <TableHeader className="text-right">{bi('分数', 'Score', 'スコア')}</TableHeader>
          <TableHeader>{bi('状态', 'Status', '状態')}</TableHeader>
          <TableHeader className="text-right">{bi('游玩次数', 'Plays', 'プレイ回数')}</TableHeader>
          <TableHeader className="text-right">{bi('理论值次数', 'Theory', '理論値回数')}</TableHeader>
          <TableHeader className="text-right">{bi('时间', 'Time')}</TableHeader>
        </TableRow>
      </TableHead>
      <TableBody>
        {(ranking ?? []).map((row) => (
          <TableRow key={row.extId}>
            <TableCell className="font-mono tabular-nums text-fg-subtle">
              {row.isPlayed ? `#${row.rank}` : '—'}
            </TableCell>
            <TableCell>
              <div className="flex items-center gap-2.5">
                <PlayerAvatar
                  game="chu3"
                  name={row.userName}
                  username={row.username}
                  profilePicture={row.profilePicture}
                  size="sm"
                />
                <div className="min-w-0">
                  {row.username ? (
                    <Link
                      to={`/u/${encodeURIComponent(row.username)}`}
                      className="font-medium text-fg hover:underline truncate block"
                    >
                      {row.userName}
                    </Link>
                  ) : (
                    <span className="font-medium text-fg truncate block">{row.userName}</span>
                  )}
                  {row.username ? (
                    <div className="text-[11px] text-fg-subtle truncate">@{row.username}</div>
                  ) : null}
                </div>
              </div>
            </TableCell>
            <TableCell className="text-right font-mono tabular-nums font-semibold">
              {row.isPlayed ? fmtNumber(row.score) : bi('未游玩', 'Not played', '未プレイ')}
            </TableCell>
            <TableCell>
              {!row.isPlayed ? (
                <span className="text-fg-subtle">—</span>
              ) : row.isAllJustice ? (
                <Badge tone="warning">AJ</Badge>
              ) : row.isFullCombo ? (
                <Badge tone="success">FC</Badge>
              ) : row.isClear ? (
                <Badge tone="info">CLEAR</Badge>
              ) : (
                <Badge tone="neutral">{bi('未通关', 'Not cleared', '未クリア')}</Badge>
              )}
            </TableCell>
            <TableCell className="text-right font-mono tabular-nums">{fmtNumber(row.playCount)}</TableCell>
            <TableCell className="text-right font-mono tabular-nums">{fmtNumber(row.theoryCount)}</TableCell>
            <TableCell className="text-right text-xs text-fg-subtle tabular-nums">
              {row.recordDate ? fmtRelative(row.recordDate, locale) : '—'}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
