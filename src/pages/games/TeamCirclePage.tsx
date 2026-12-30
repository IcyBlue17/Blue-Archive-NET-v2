import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Crown, Flame, Inbox, LogOut, Plus, Save, Target, Trash2, Trophy, UserPlus, Users, X } from 'lucide-react'
import { apiSdx } from '@/api/client'
import type {
  Chu3TeamDetail,
  Chu3TeamRankEntry,
  Chu3TeamRequestBox,
  Mai2CircleClass,
  Mai2CircleDetail,
  Mai2CircleRankEntry,
  Mai2CircleRequestBox,
} from '@/api/types'
import type { GameId } from '@/lib/config'
import { useI18n } from '@/lib/i18n'
import { fmtNumber, fmtRating, fmtRelative } from '@/lib/format'
import { usePageEnter } from '@/lib/motion'
import { GameIcon } from '@/components/GameIcon'
import { PlayerAvatar } from '@/components/Avatar'
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  PageHeader,
  PageSkeleton,
  SectionHeader,
  Select,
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
  toast,
} from '@/components/ui'
import { GameSwitcher, getErrMessage } from './shared'
import { TeamCoursePanel } from './TeamCoursePanel'

type SocialGame = 'chu3' | 'mai2'

const CIRCLE_CLASSES: Array<{ value: number; label: string }> = [
  { value: -1, label: 'Auto' },
  { value: 0, label: 'Class 0 (Normal)' },
  { value: 1, label: 'Class 1 (Bronze)' },
  { value: 2, label: 'Class 2 (Silver)' },
  { value: 3, label: 'Class 3 (Gold)' },
  { value: 4, label: 'Class 4 (Platinum)' },
  { value: 5, label: 'Class 5 (Rainbow)' },
  { value: 6, label: 'Class 6 (Master)' },
  { value: 7, label: 'Class 7 (Grand)' },
  { value: 8, label: 'Class 8 (Legend)' },
]

function resolveSocialGame(paramGame?: string, pathname = ''): SocialGame {
  if (paramGame === 'mai2') return 'mai2'
  if (paramGame === 'chu3') return 'chu3'
  if (pathname.includes('/circle') || pathname.includes('/mai2')) return 'mai2'
  return 'chu3'
}

export function TeamCirclePage({
  embedded = false,
  game: propGame,
}: {
  embedded?: boolean
  game?: 'chu3' | 'mai2'
} = {}) {
  const params = useParams<{ game?: string }>()
  const location = useLocation()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { bi, locale, t } = useI18n()

  const derived = propGame ?? resolveSocialGame(params.game, location.pathname)
  const [game, setGame] = useState<SocialGame>(derived)
  const [prevDerived, setPrevDerived] = useState(derived)
  const [tab, setTab] = useState<'my' | 'requests' | 'ranking' | 'course'>('my')
  if (derived !== prevDerived) {
    setPrevDerived(derived)
    setGame(derived)
    if (derived !== 'chu3' && tab === 'course') setTab('my')
  }
  const [editName, setEditName] = useState('')
  const [editEmblem, setEditEmblem] = useState('1')
  const [classOverride, setClassOverride] = useState('-1')
  const [createName, setCreateName] = useState('')
  const [createEmblem, setCreateEmblem] = useState('1')
  const [createTeamId, setCreateTeamId] = useState('')
  const [joinId, setJoinId] = useState('')
  const [confirmAction, setConfirmAction] = useState<'leave' | 'disband' | null>(null)

  const isChu3 = game === 'chu3'

  const chu3DetailQuery = useQuery({
    queryKey: ['chu3', 'team-detail'],
    // 204 (not in a team) becomes null.
    queryFn: async () => (await apiSdx<Chu3TeamDetail | undefined>('/api/sdx/game/chu3/team')) ?? null,
    enabled: isChu3,
  })
  const chu3ReqQuery = useQuery({
    queryKey: ['chu3', 'team-requests'],
    queryFn: () => apiSdx<Chu3TeamRequestBox>('/api/sdx/game/chu3/team/requests'),
    enabled: isChu3,
  })
  const chu3RankQuery = useQuery({
    queryKey: ['chu3', 'team-ranking'],
    queryFn: async () =>
      (await apiSdx<{ items: Chu3TeamRankEntry[] }>('/api/sdx/game/chu3/teams', { query: { limit: 20 } })).items,
    enabled: isChu3,
  })

  const mai2DetailQuery = useQuery({
    queryKey: ['mai2', 'circle-detail'],
    // 204 (not in a circle) becomes null.
    queryFn: async () => (await apiSdx<Mai2CircleDetail | undefined>('/api/sdx/game/mai2/circle')) ?? null,
    enabled: !isChu3,
  })
  const mai2ReqQuery = useQuery({
    queryKey: ['mai2', 'circle-requests'],
    queryFn: () => apiSdx<Mai2CircleRequestBox>('/api/sdx/game/mai2/circle/requests'),
    enabled: !isChu3,
  })
  const mai2RankQuery = useQuery({
    queryKey: ['mai2', 'circle-ranking'],
    queryFn: async () =>
      (await apiSdx<{ items: Mai2CircleRankEntry[] }>('/api/sdx/game/mai2/circles', { query: { limit: 20 } })).items,
    enabled: !isChu3,
  })

  useEffect(() => {
    if (isChu3 && chu3DetailQuery.data) {
      setEditName(chu3DetailQuery.data.teamName ?? '')
      setEditEmblem(String(chu3DetailQuery.data.emblemId ?? 1))
    } else if (!isChu3 && mai2DetailQuery.data) {
      setEditName(mai2DetailQuery.data.circleName ?? '')
      setClassOverride(
        mai2DetailQuery.data.classOverride != null ? String(mai2DetailQuery.data.classOverride) : '-1',
      )
    }
  }, [isChu3, chu3DetailQuery.data, mai2DetailQuery.data])

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: [game] })
  }

  const createMut = useMutation({
    mutationFn: () =>
      isChu3
        ? createTeamId.trim()
          ? // Chusan.kt team-set: create the team under a chosen teamId (old frontend's team settings).
            apiSdx('/api/sdx/game/chu3/team', {
              method: 'PUT',
              body: { teamId: Number(createTeamId), teamName: createName.trim(), emblemId: Number(createEmblem) || 1 },
            })
          : apiSdx('/api/sdx/game/chu3/teams', {
              method: 'POST',
              body: { teamName: createName.trim(), emblemId: Number(createEmblem) || 1 },
            })
        : apiSdx('/api/sdx/game/mai2/circles', {
            method: 'POST',
            body: { circleName: createName.trim() },
          }),
    onSuccess: () => {
      invalidateAll()
      setCreateName('')
      setCreateTeamId('')
      toast.success(isChu3 ? bi('团队已创建', 'Team created') : bi('社团已创建', 'Circle created'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const updateMut = useMutation({
    mutationFn: () =>
      isChu3
        ? apiSdx('/api/sdx/game/chu3/team', {
            method: 'PATCH',
            body: { teamName: editName.trim(), emblemId: Number(editEmblem) || 1 },
          })
        : apiSdx('/api/sdx/game/mai2/circle', {
            method: 'PATCH',
            body: { circleName: editName.trim() },
          }),
    onSuccess: () => {
      invalidateAll()
      toast.success(bi('信息已更新', 'Updated'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const classMut = useMutation({
    mutationFn: (cls: number) =>
      apiSdx<Mai2CircleDetail>('/api/sdx/game/mai2/circle/class', {
        method: 'PUT',
        body: { circleClass: cls },
      }),
    onSuccess: () => {
      invalidateAll()
      toast.success(bi('社团阶级覆盖已更新', 'Circle class updated'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const joinMut = useMutation({
    mutationFn: (id: number) =>
      isChu3
        ? apiSdx(`/api/sdx/game/chu3/teams/${id}/join`, { method: 'POST' })
        : apiSdx(`/api/sdx/game/mai2/circles/${id}/join`, { method: 'POST' }),
    onSuccess: () => {
      invalidateAll()
      setJoinId('')
      toast.success(bi('加入申请已发送', 'Join request sent'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const approveMut = useMutation({
    mutationFn: (requestId: number) =>
      apiSdx(`/api/sdx/game/${game}/${isChu3 ? 'team' : 'circle'}/requests/${requestId}/approve`, { method: 'POST' }),
    onSuccess: () => {
      invalidateAll()
      toast.success(bi('已通过申请', 'Request approved'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const rejectMut = useMutation({
    mutationFn: (requestId: number) =>
      apiSdx(`/api/sdx/game/${game}/${isChu3 ? 'team' : 'circle'}/requests/${requestId}/reject`, { method: 'POST' }),
    onSuccess: () => {
      invalidateAll()
      toast.success(bi('已拒绝申请', 'Request rejected'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const cancelReqMut = useMutation({
    mutationFn: () =>
      apiSdx(`/api/sdx/game/${game}/${isChu3 ? 'team' : 'circle'}/requests/mine`, { method: 'DELETE' }),
    onSuccess: () => {
      invalidateAll()
      toast.success(bi('已取消申请', 'Request cancelled'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const leaveOrDisbandMut = useMutation({
    mutationFn: (mode: 'leave' | 'disband') =>
      mode === 'leave'
        ? apiSdx(`/api/sdx/game/${game}/${isChu3 ? 'team' : 'circle'}/leave`, { method: 'POST' })
        : apiSdx(`/api/sdx/game/${game}/${isChu3 ? 'team' : 'circle'}`, { method: 'DELETE' }),
    onSuccess: () => {
      invalidateAll()
      setConfirmAction(null)
      toast.success(bi('操作已完成', 'Action completed'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const handleGameChange = (next: GameId) => {
    if (next !== 'chu3' && next !== 'mai2') return
    setGame(next)
    if (next !== 'chu3' && tab === 'course') setTab('my')
    if (location.pathname.startsWith('/games/')) {
      navigate(`/games/${next}/social`)
    } else if (location.pathname === '/team' || location.pathname.startsWith('/circle')) {
      navigate(next === 'chu3' ? '/team' : '/circle/mai2')
    }
  }

  const chu3Team = chu3DetailQuery.data
  const mai2Circle = mai2DetailQuery.data
  const hasGroup = isChu3 ? Boolean(chu3Team && chu3Team.teamId > 0) : Boolean(mai2Circle && mai2Circle.circleId > 0)
  const canManage = isChu3 ? Boolean(chu3Team?.canManage || chu3Team?.isLeader) : Boolean(mai2Circle?.canManage || mai2Circle?.isLeader)
  const isLeader = isChu3 ? Boolean(chu3Team?.isLeader) : Boolean(mai2Circle?.isLeader)

  const incomingCount = isChu3
    ? (chu3ReqQuery.data?.incoming.length ?? 0)
    : (mai2ReqQuery.data?.incoming.length ?? 0)

  const isLoading = isChu3 ? chu3DetailQuery.isLoading : mai2DetailQuery.isLoading
  const pageRef = useRef<HTMLDivElement>(null)
  usePageEnter(pageRef, [embedded ? 'embedded' : game, isLoading])

  if (isLoading) return <PageSkeleton />

  return (
    <div ref={pageRef} className="space-y-4">
      {!embedded ? (
        <PageHeader
          title={isChu3 ? bi('CHUNITHM 团队', 'CHUNITHM Team') : bi('maimai DX 社团', 'maimai DX Circle')}
          badge={<GameIcon game={game} size={20} />}
          actions={
            <GameSwitcher
              value={game}
              onChange={handleGameChange}
              allowedGames={['chu3', 'mai2']}
            />
          }
        />
      ) : null}

      <Tabs value={tab} onValueChange={(v) => setTab(v as 'my' | 'requests' | 'ranking' | 'course')}>
        <TabList>
          <Tab value="my">
            <Flame className="h-3.5 w-3.5" />
            {isChu3 ? bi('我的团队', 'My Team') : bi('我的社团', 'My Circle')}
          </Tab>
          {isChu3 ? (
            <Tab value="course">
              <Target className="h-3.5 w-3.5" />
              {bi('队伍课题', 'Team Course')}
            </Tab>
          ) : null}
          <Tab value="requests" badge={incomingCount || undefined}>
            <Inbox className="h-3.5 w-3.5" />
            {bi('加入申请', 'Requests')}
          </Tab>
          <Tab value="ranking">
            <Trophy className="h-3.5 w-3.5" />
            {bi('排行榜', 'Ranking')}
          </Tab>
        </TabList>

        {/* ── MY TEAM / CIRCLE ── */}
        <TabPanel value="my" className="space-y-4">
          {hasGroup ? (
            <>
              <Card className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <PlayerAvatar
                      game={isChu3 ? 'chu3' : 'mai2'}
                      name={
                        isChu3
                          ? chu3Team?.leaderName || chu3Team?.teamName
                          : mai2Circle?.leaderName || mai2Circle?.circleName
                      }
                      username={isChu3 ? chu3Team?.leaderUsername : mai2Circle?.leaderUsername}
                      profilePicture={isChu3 ? chu3Team?.leaderProfilePicture : mai2Circle?.leaderProfilePicture}
                      characterId={isChu3 ? chu3Team?.leaderCharacterId : undefined}
                      iconId={!isChu3 ? mai2Circle?.leaderIconId : undefined}
                      size="sm"
                    />
                    <h2 className="text-base font-semibold tracking-tight text-fg truncate">
                      {isChu3 ? chu3Team?.teamName : mai2Circle?.circleName}
                    </h2>
                    <Badge tone="neutral" mono>
                      #{isChu3 ? chu3Team?.teamId : mai2Circle?.circleId}
                    </Badge>
                    {isLeader ? (
                      <Badge tone="warning">
                        <Crown className="h-3 w-3" />
                        {bi('队长', 'Leader')}
                      </Badge>
                    ) : null}
                    {!isChu3 && mai2Circle?.circleClass != null ? (
                      <Badge tone="info" mono>
                        Class {mai2Circle.circleClass}
                      </Badge>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    {isLeader ? (
                      <Button size="xs" variant="danger" onClick={() => setConfirmAction('disband')}>
                        <Trash2 className="h-3 w-3" />
                        {bi('解散', 'Disband')}
                      </Button>
                    ) : (
                      <Button size="xs" variant="outline" onClick={() => setConfirmAction('leave')}>
                        <LogOut className="h-3 w-3" />
                        {bi('退出', 'Leave')}
                      </Button>
                    )}
                  </div>
                </div>

                <StatGrid>
                  <Stat
                    label={t('metric.rank')}
                    value={`#${fmtNumber(isChu3 ? chu3Team?.teamRank : mai2Circle?.circleRank)}`}
                  />
                  <Stat
                    label={bi('总积分', 'Total Points')}
                    value={fmtNumber(isChu3 ? chu3Team?.teamPoint : mai2Circle?.circlePoint)}
                  />
                  <Stat
                    label={bi('我的贡献', 'My Points')}
                    value={fmtNumber(isChu3 ? chu3Team?.myPoint : mai2Circle?.myPoint)}
                  />
                  <Stat
                    label={bi('成员数', 'Members')}
                    value={fmtNumber(isChu3 ? chu3Team?.memberCount : mai2Circle?.memberCount)}
                  />
                </StatGrid>

                {canManage ? (
                  <div className="border-t border-border pt-4 grid gap-3 sm:grid-cols-3 items-end">
                    <Field label={isChu3 ? bi('团队名称', 'Team Name') : bi('社团名称', 'Circle Name')}>
                      <Input value={editName} onChange={(e) => setEditName(e.target.value)} />
                    </Field>
                    {isChu3 ? (
                      <Field label={bi('徽章 ID', 'Emblem ID')}>
                        <Input
                          type="number"
                          className="font-mono"
                          value={editEmblem}
                          onChange={(e) => setEditEmblem(e.target.value)}
                        />
                      </Field>
                    ) : (
                      <Field label={bi('阶级覆盖', 'Class Override')}>
                        <div className="flex items-center gap-1.5">
                          <Select
                            value={classOverride}
                            onChange={(e) => setClassOverride(e.target.value)}
                          >
                            {CIRCLE_CLASSES.map((c) => (
                              <option key={c.value} value={String(c.value)}>
                                {c.label}
                              </option>
                            ))}
                          </Select>
                          <Button
                            size="sm"
                            variant="outline"
                            loading={classMut.isPending}
                            onClick={() => classMut.mutate(Number(classOverride) as Mai2CircleClass)}
                          >
                            {bi('应用', 'Set')}
                          </Button>
                        </div>
                      </Field>
                    )}
                    <div>
                      <Button
                        size="sm"
                        variant="primary"
                        loading={updateMut.isPending}
                        disabled={!editName.trim()}
                        onClick={() => updateMut.mutate()}
                      >
                        <Save className="h-3.5 w-3.5" />
                        {t('common.save')}
                      </Button>
                    </div>
                  </div>
                ) : null}
              </Card>

              {/* Members Table */}
              <div className="space-y-3">
                <SectionHeader title={bi('成员列表', 'Members')} />
                {isChu3 ? (
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableHeader>{bi('玩家', 'Player')}</TableHeader>
                        <TableHeader className="text-right">Lv</TableHeader>
                        <TableHeader className="text-right">{t('metric.rating')}</TableHeader>
                        <TableHeader className="text-right">{bi('积分', 'Points')}</TableHeader>
                        <TableHeader className="text-right">{t('metric.lastSeen')}</TableHeader>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {(chu3Team?.members ?? []).map((m) => (
                        <TableRow key={m.extId}>
                          <TableCell>
                            <div className="flex items-center gap-2.5">
                              <PlayerAvatar
                                game="chu3"
                                name={m.userName}
                                username={m.username}
                                profilePicture={m.profilePicture}
                                characterId={m.characterId}
                                size="sm"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  {m.username ? (
                                    <Link
                                      to={`/u/${encodeURIComponent(m.username)}`}
                                      className="font-medium text-fg hover:underline truncate"
                                    >
                                      {m.userName}
                                    </Link>
                                  ) : (
                                    <span className="font-medium text-fg truncate">{m.userName}</span>
                                  )}
                                  {m.isLeader ? <Badge tone="warning">Leader</Badge> : null}
                                </div>
                                {m.username ? (
                                  <div className="text-[11px] text-fg-subtle truncate">@{m.username}</div>
                                ) : null}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-right font-mono tabular-nums text-fg-muted">{m.level}</TableCell>
                          <TableCell className="text-right font-mono tabular-nums font-semibold">
                            {fmtRating('chu3', m.playerRating)}
                          </TableCell>
                          <TableCell className="text-right font-mono tabular-nums">{fmtNumber(m.teamPoint)}</TableCell>
                          <TableCell className="text-right text-xs text-fg-subtle tabular-nums">
                            {fmtRelative(m.lastPlayDate, locale)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableHeader>{bi('玩家', 'Player')}</TableHeader>
                        <TableHeader className="text-right">{t('metric.rating')}</TableHeader>
                        <TableHeader className="text-right">{bi('积分', 'Points')}</TableHeader>
                        <TableHeader className="text-right">{t('metric.lastSeen')}</TableHeader>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {(mai2Circle?.members ?? []).map((m) => (
                        <TableRow key={m.extId}>
                          <TableCell>
                            <div className="flex items-center gap-2.5">
                              <PlayerAvatar
                                game="mai2"
                                name={m.userName}
                                username={m.username}
                                profilePicture={m.profilePicture}
                                iconId={m.iconId}
                                size="sm"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  {m.username ? (
                                    <Link
                                      to={`/u/${encodeURIComponent(m.username)}`}
                                      className="font-medium text-fg hover:underline truncate"
                                    >
                                      {m.userName}
                                    </Link>
                                  ) : (
                                    <span className="font-medium text-fg truncate">{m.userName}</span>
                                  )}
                                  {m.isLeader ? <Badge tone="warning">Leader</Badge> : null}
                                </div>
                                {m.username ? (
                                  <div className="text-[11px] text-fg-subtle truncate">@{m.username}</div>
                                ) : null}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-right font-mono tabular-nums font-semibold">
                            {fmtRating('mai2', m.playerRating)}
                          </TableCell>
                          <TableCell className="text-right font-mono tabular-nums">{fmtNumber(m.circlePoint)}</TableCell>
                          <TableCell className="text-right text-xs text-fg-subtle tabular-nums">
                            {fmtRelative(m.lastPlayDate, locale)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>
            </>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              <Card className="space-y-3">
                <SectionHeader
                  title={isChu3 ? bi('创建团队', 'Create Team') : bi('创建社团', 'Create Circle')}
                />
                <Field label={bi('名称', 'Name')} required>
                  <Input
                    value={createName}
                    onChange={(e) => setCreateName(e.target.value)}
                    placeholder={isChu3 ? 'Schale Team' : 'Schale Circle'}
                  />
                </Field>
                {isChu3 ? (
                  <Field label={bi('徽章 ID', 'Emblem ID')}>
                    <Input
                      type="number"
                      className="font-mono"
                      value={createEmblem}
                      onChange={(e) => setCreateEmblem(e.target.value)}
                    />
                  </Field>
                ) : null}
                {isChu3 ? (
                  <Field
                    label={bi('指定 Team ID（可选）', 'Team ID (optional)')}
                    hint={bi('留空自动分配。填了就用这个 ID 建队。', 'Leave empty to auto-assign, or create the team under this ID.')}
                  >
                    <Input
                      type="number"
                      min={1}
                      className="font-mono"
                      value={createTeamId}
                      onChange={(e) => setCreateTeamId(e.target.value)}
                    />
                  </Field>
                ) : null}
                <Button
                  size="sm"
                  variant="primary"
                  loading={createMut.isPending}
                  disabled={!createName.trim()}
                  onClick={() => createMut.mutate()}
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t('common.create')}
                </Button>
              </Card>

              <Card className="space-y-3">
                <SectionHeader
                  title={isChu3 ? bi('加入已有团队', 'Join Existing Team') : bi('加入已有社团', 'Join Existing Circle')}
                />
                <Field label={isChu3 ? 'Team ID' : 'Circle ID'} required>
                  <Input
                    type="number"
                    className="font-mono"
                    value={joinId}
                    onChange={(e) => setJoinId(e.target.value)}
                    placeholder="1001"
                  />
                </Field>
                <Button
                  size="sm"
                  variant="outline"
                  loading={joinMut.isPending}
                  disabled={!Number(joinId)}
                  onClick={() => joinMut.mutate(Number(joinId))}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  {bi('发送加入申请', 'Send Join Request')}
                </Button>
              </Card>
            </div>
          )}
        </TabPanel>

        {/* ── TEAM COURSE TAB ── */}
        {isChu3 ? (
          <TabPanel value="course" className="space-y-4">
            <TeamCoursePanel inTeam={hasGroup} canManage={canManage} />
          </TabPanel>
        ) : null}

        {/* ── REQUESTS TAB ── */}
        <TabPanel value="requests" className="space-y-4">
          {/* Outgoing */}
          {(isChu3 ? chu3ReqQuery.data?.outgoing : mai2ReqQuery.data?.outgoing) ? (
            <Card className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <PlayerAvatar
                  game={isChu3 ? 'chu3' : 'mai2'}
                  name={
                    isChu3
                      ? chu3ReqQuery.data?.outgoing?.leaderName || chu3ReqQuery.data?.outgoing?.teamName
                      : mai2ReqQuery.data?.outgoing?.leaderName || mai2ReqQuery.data?.outgoing?.circleName
                  }
                  username={
                    isChu3
                      ? chu3ReqQuery.data?.outgoing?.leaderUsername
                      : mai2ReqQuery.data?.outgoing?.leaderUsername
                  }
                  profilePicture={
                    isChu3
                      ? chu3ReqQuery.data?.outgoing?.leaderProfilePicture
                      : mai2ReqQuery.data?.outgoing?.leaderProfilePicture
                  }
                  characterId={isChu3 ? chu3ReqQuery.data?.outgoing?.leaderCharacterId : undefined}
                  iconId={!isChu3 ? mai2ReqQuery.data?.outgoing?.leaderIconId : undefined}
                  size="sm"
                />
                <div className="min-w-0">
                  <div className="text-xs text-fg-subtle">{bi('已发出的申请', 'Outgoing Request')}</div>
                  <div className="mt-0.5 text-sm font-semibold text-fg truncate">
                    {isChu3 ? chu3ReqQuery.data?.outgoing?.teamName : mai2ReqQuery.data?.outgoing?.circleName}
                  </div>
                </div>
              </div>
              <Button
                size="xs"
                variant="outline"
                loading={cancelReqMut.isPending}
                onClick={() => cancelReqMut.mutate()}
              >
                <X className="h-3 w-3" />
                {bi('撤回申请', 'Cancel')}
              </Button>
            </Card>
          ) : null}

          {/* Incoming */}
          <SectionHeader title={bi('收到的加入申请', 'Incoming Join Requests')} meta={incomingCount} />
          {incomingCount === 0 ? (
            <EmptyState icon={<Users className="h-6 w-6" />} title={bi('暂无待审批申请', 'No pending requests')} />
          ) : (
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeader>{bi('申请人', 'Applicant')}</TableHeader>
                  <TableHeader className="text-right">{t('metric.rating')}</TableHeader>
                  <TableHeader className="text-right">{bi('时间', 'Time')}</TableHeader>
                  <TableHeader className="text-right">{t('common.actions')}</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {(isChu3 ? chu3ReqQuery.data?.incoming ?? [] : mai2ReqQuery.data?.incoming ?? []).map((req) => (
                  <TableRow key={req.id}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <PlayerAvatar
                          game={isChu3 ? 'chu3' : 'mai2'}
                          name={req.applicantName}
                          username={req.applicantUsername}
                          profilePicture={req.applicantProfilePicture}
                          characterId={isChu3 && 'applicantCharacterId' in req ? req.applicantCharacterId : undefined}
                          iconId={!isChu3 && 'applicantIconId' in req ? req.applicantIconId : undefined}
                          size="sm"
                        />
                        <div className="min-w-0">
                          {req.applicantUsername ? (
                            <Link
                              to={`/u/${encodeURIComponent(req.applicantUsername)}`}
                              className="font-medium text-fg hover:underline truncate block"
                            >
                              {req.applicantName}
                            </Link>
                          ) : (
                            <div className="font-medium text-fg truncate">{req.applicantName}</div>
                          )}
                          <div className="text-[11px] font-mono text-fg-subtle">
                            {req.applicantUsername ? `@${req.applicantUsername}` : `#${req.applicantExtId}`}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums font-semibold">
                      {fmtRating(game, req.applicantRating)}
                    </TableCell>
                    <TableCell className="text-right text-xs text-fg-subtle tabular-nums">
                      {fmtRelative(req.createdAt, locale)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          size="xs"
                          variant="primary"
                          disabled={approveMut.isPending}
                          onClick={() => approveMut.mutate(req.id)}
                        >
                          <Check className="h-3 w-3" />
                          {bi('通过', 'Approve')}
                        </Button>
                        <Button
                          size="xs"
                          variant="outline"
                          disabled={rejectMut.isPending}
                          onClick={() => rejectMut.mutate(req.id)}
                        >
                          <X className="h-3 w-3" />
                          {bi('拒绝', 'Reject')}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TabPanel>

        {/* ── RANKING TAB ── */}
        <TabPanel value="ranking" className="space-y-4">
          {isChu3 ? (
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeader className="w-16">#</TableHeader>
                  <TableHeader>{bi('团队', 'Team')}</TableHeader>
                  <TableHeader>{bi('队长', 'Leader')}</TableHeader>
                  <TableHeader className="text-right">{bi('成员', 'Members')}</TableHeader>
                  <TableHeader className="text-right">{bi('积分', 'Points')}</TableHeader>
                  {!hasGroup ? <TableHeader className="text-right">{t('common.actions')}</TableHeader> : null}
                </TableRow>
              </TableHead>
              <TableBody>
                {(chu3RankQuery.data ?? []).map((row) => (
                  <TableRow key={row.teamId}>
                    <TableCell className="font-mono tabular-nums text-fg-subtle">#{row.rank}</TableCell>
                    <TableCell>
                      <div className="font-medium text-fg">{row.teamName}</div>
                      <div className="text-[11px] font-mono text-fg-subtle">#{row.teamId}</div>
                    </TableCell>
                    <TableCell className="text-xs text-fg-muted">
                      {row.leaderName ? (
                        <div className="flex items-center gap-2">
                          <PlayerAvatar
                            game="chu3"
                            name={row.leaderName}
                            username={row.leaderUsername}
                            profilePicture={row.leaderProfilePicture}
                            characterId={row.leaderCharacterId}
                            size="xs"
                          />
                          {row.leaderUsername ? (
                            <Link
                              to={`/u/${encodeURIComponent(row.leaderUsername)}`}
                              className="hover:text-fg hover:underline truncate"
                            >
                              {row.leaderName}
                            </Link>
                          ) : (
                            <span className="truncate">{row.leaderName}</span>
                          )}
                        </div>
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-fg-muted">
                      {fmtNumber(row.memberCount)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums font-semibold">
                      {fmtNumber(row.teamPoint)}
                    </TableCell>
                    {!hasGroup ? (
                      <TableCell className="text-right">
                        <Button
                          size="xs"
                          variant="outline"
                          disabled={joinMut.isPending}
                          onClick={() => joinMut.mutate(row.teamId)}
                        >
                          {bi('申请加入', 'Join')}
                        </Button>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeader className="w-16">#</TableHeader>
                  <TableHeader>{bi('社团', 'Circle')}</TableHeader>
                  <TableHeader>{bi('阶级', 'Class')}</TableHeader>
                  <TableHeader>{bi('队长', 'Leader')}</TableHeader>
                  <TableHeader className="text-right">{bi('成员', 'Members')}</TableHeader>
                  <TableHeader className="text-right">{bi('积分', 'Points')}</TableHeader>
                  {!hasGroup ? <TableHeader className="text-right">{t('common.actions')}</TableHeader> : null}
                </TableRow>
              </TableHead>
              <TableBody>
                {(mai2RankQuery.data ?? []).map((row) => (
                  <TableRow key={row.circleId}>
                    <TableCell className="font-mono tabular-nums text-fg-subtle">#{row.rank}</TableCell>
                    <TableCell>
                      <div className="font-medium text-fg">{row.circleName}</div>
                      <div className="text-[11px] font-mono text-fg-subtle">#{row.circleId}</div>
                    </TableCell>
                    <TableCell>
                      {row.circleClass != null ? (
                        <Badge tone="info" mono>C{row.circleClass}</Badge>
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-fg-muted">
                      {row.leaderName ? (
                        <div className="flex items-center gap-2">
                          <PlayerAvatar
                            game="mai2"
                            name={row.leaderName}
                            username={row.leaderUsername}
                            profilePicture={row.leaderProfilePicture}
                            iconId={row.leaderIconId}
                            size="xs"
                          />
                          {row.leaderUsername ? (
                            <Link
                              to={`/u/${encodeURIComponent(row.leaderUsername)}`}
                              className="hover:text-fg hover:underline truncate"
                            >
                              {row.leaderName}
                            </Link>
                          ) : (
                            <span className="truncate">{row.leaderName}</span>
                          )}
                        </div>
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-fg-muted">
                      {fmtNumber(row.memberCount)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums font-semibold">
                      {fmtNumber(row.circlePoint)}
                    </TableCell>
                    {!hasGroup ? (
                      <TableCell className="text-right">
                        <Button
                          size="xs"
                          variant="outline"
                          disabled={joinMut.isPending}
                          onClick={() => joinMut.mutate(row.circleId)}
                        >
                          {bi('申请加入', 'Join')}
                        </Button>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TabPanel>
      </Tabs>

      <ConfirmDialog
        open={confirmAction != null}
        onClose={() => setConfirmAction(null)}
        onConfirm={() => {
          if (confirmAction) leaveOrDisbandMut.mutate(confirmAction)
        }}
        title={
          confirmAction === 'disband'
            ? isChu3
              ? bi('解散团队？', 'Disband team?')
              : bi('解散社团？', 'Disband circle?')
            : isChu3
              ? bi('退出团队？', 'Leave team?')
              : bi('退出社团？', 'Leave circle?')
        }
        danger
        loading={leaveOrDisbandMut.isPending}
        confirmLabel={t('common.confirm')}
        cancelLabel={t('common.cancel')}
      >
        <p className="text-xs text-fg-muted">
          {confirmAction === 'disband'
            ? bi('解散后所有成员将被移出，且无法恢复。', 'All members will be removed and this cannot be undone.')
            : bi('确认退出当前组织吗？', 'Are you sure you want to leave?')}
        </p>
      </ConfirmDialog>
    </div>
  )
}
