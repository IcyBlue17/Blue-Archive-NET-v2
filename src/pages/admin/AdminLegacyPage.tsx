import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Calendar,
  Download,
  FileCode2,
  Gamepad2,
  Gift,
  Plus,
  RefreshCw,
  Shield,
  Sparkles,
  Trash2,
  Trophy,
  Unlock,
} from 'lucide-react'
import { apiSdx, apiV2Admin } from '@/api/client'
import type {
  Chu3RankingEntry,
  DownloadAssignment,
  DownloadIni,
  DownloadReport,
  LoaderState,
  LoginBonusEntry,
  LoginBonusPreset,
  OngekiEventEntry,
  OngekiRankingEntry,
  UnlockChallengeRow,
} from '@/api/types'
import { useI18n } from '@/lib/i18n'
import { fmtDateTime } from '@/lib/format'
import {
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Input,
  PageHeader,
  SectionHeader,
  Select,
  Switch,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
  toast,
} from '@/components/ui'
import { DangerConfirm, errMsg } from './_shared'

type LegacySection = 'allnet' | 'chusan' | 'ongeki'

type PendingDelete = {
  title: string
  action: string
  target: string
  run: () => Promise<void>
} | null

export function AdminLegacyPage({ initialTab }: { initialTab?: LegacySection } = {}) {
  const location = useLocation()
  const { bi, t } = useI18n()
  const qc = useQueryClient()

  const inferTab = (): LegacySection => {
    if (initialTab) return initialTab
    if (location.pathname.includes('/chusan')) return 'chusan'
    if (location.pathname.includes('/ongeki')) return 'ongeki'
    return 'allnet'
  }

  const [section, setSection] = useState<LegacySection>(inferTab)
  const [allnetSub, setAllnetSub] = useState<'tls' | 'ini' | 'assign' | 'reports'>('tls')
  const [chusanSub, setChusanSub] = useState<'bonus' | 'challenge' | 'ranking'>('bonus')
  const [ongekiSub, setOngekiSub] = useState<'events' | 'ranking'>('events')
  const [pendingDel, setPendingDel] = useState<PendingDelete>(null)

  useEffect(() => {
    if (location.pathname.includes('/chusan')) setSection('chusan')
    else if (location.pathname.includes('/ongeki')) setSection('ongeki')
    else if (location.pathname.includes('/allnet')) setSection('allnet')
  }, [location.pathname])

  // ── ALL.Net Queries ──
  const tlsQuery = useQuery({
    queryKey: ['legacy', 'title-tls'],
    queryFn: () => apiSdx<{ games: Record<string, boolean> }>('/api/sdx/admin/allnet/title-tls'),
    enabled: section === 'allnet' && allnetSub === 'tls',
  })
  const iniQuery = useQuery({
    queryKey: ['legacy', 'download-ini'],
    queryFn: async () => (await apiSdx<{ items: DownloadIni[] }>('/api/sdx/admin/allnet/download-order/inis')).items,
    enabled: section === 'allnet' && (allnetSub === 'ini' || allnetSub === 'assign'),
  })
  const assignQuery = useQuery({
    queryKey: ['legacy', 'download-assign'],
    queryFn: async () =>
      (await apiSdx<{ items: DownloadAssignment[] }>('/api/sdx/admin/allnet/download-order/assignments')).items,
    enabled: section === 'allnet' && allnetSub === 'assign',
  })
  const reportsQuery = useQuery({
    queryKey: ['legacy', 'download-reports'],
    queryFn: async () => (await apiSdx<{ items: DownloadReport[] }>('/api/sdx/admin/allnet/download-order/reports')).items,
    enabled: section === 'allnet' && allnetSub === 'reports',
  })
  const loaderQuery = useQuery({
    queryKey: ['legacy', 'loader-state'],
    queryFn: async () => (await apiSdx<{ items: LoaderState[] }>('/api/sdx/admin/allnet/download-order/loader-states')).items,
    enabled: section === 'allnet' && allnetSub === 'reports',
  })

  // ── CHUNITHM Queries ──
  const presetsQuery = useQuery({
    queryKey: ['legacy', 'chu3-presets'],
    queryFn: async () => (await apiSdx<{ items: LoginBonusPreset[] }>('/api/sdx/admin/chu3/login-bonus/presets')).items,
    enabled: section === 'chusan' && chusanSub === 'bonus',
  })
  const [selectedPresetId, setSelectedPresetId] = useState<number | null>(null)
  const activePresetId = selectedPresetId ?? presetsQuery.data?.[0]?.id ?? null

  const entriesQuery = useQuery({
    queryKey: ['legacy', 'chu3-entries', activePresetId],
    queryFn: async () =>
      (await apiSdx<{ items: LoginBonusEntry[] }>(`/api/sdx/admin/chu3/login-bonus/presets/${activePresetId}/entries`)).items,
    enabled: section === 'chusan' && chusanSub === 'bonus' && activePresetId !== null,
  })
  const challengeQuery = useQuery({
    queryKey: ['legacy', 'chu3-challenges'],
    queryFn: async () => (await apiSdx<{ items: UnlockChallengeRow[] }>('/api/sdx/admin/chu3/unlock-challenges')).items,
    enabled: section === 'chusan' && chusanSub === 'challenge',
  })
  const chu3RankQuery = useQuery({
    queryKey: ['legacy', 'chu3-ranking'],
    queryFn: async () => (await apiSdx<{ items: Chu3RankingEntry[] }>('/api/sdx/admin/chu3/music-ranking')).items,
    enabled: section === 'chusan' && chusanSub === 'ranking',
  })

  // ── ONGEKI Queries ──
  const on9EventsQuery = useQuery({
    queryKey: ['legacy', 'on9-events'],
    queryFn: () => apiV2Admin<OngekiEventEntry[]>('/api/v2/admin/ongeki/events'),
    enabled: section === 'ongeki' && ongekiSub === 'events',
  })
  const on9UnschedQuery = useQuery({
    queryKey: ['legacy', 'on9-unsched'],
    queryFn: () => apiV2Admin<number[]>('/api/v2/admin/ongeki/events/unscheduled-ids'),
    enabled: section === 'ongeki' && ongekiSub === 'events',
  })
  const on9RankQuery = useQuery({
    queryKey: ['legacy', 'on9-ranking'],
    queryFn: () => apiV2Admin<OngekiRankingEntry[]>('/api/v2/admin/ongeki/music-ranking'),
    enabled: section === 'ongeki' && ongekiSub === 'ranking',
  })

  // ── Modals State ──
  const [iniModalOpen, setIniModalOpen] = useState(false)
  const [iniForm, setIniForm] = useState({ fileName: '', title: '', gameId: 'SDEZ', optVersion: '1.00.00', imageUrl: '' })
  const [iniPreview, setIniPreview] = useState<string | null>(null)

  const [assignModalOpen, setAssignModalOpen] = useState(false)
  const [assignForm, setAssignForm] = useState({ serial: '', gameId: 'SDEZ', version: '1.45', iniId: '' })

  const [presetModalOpen, setPresetModalOpen] = useState(false)
  const [presetName, setPresetName] = useState('')

  const [entryModalOpen, setEntryModalOpen] = useState(false)
  const [entryForm, setEntryForm] = useState({ loginBonusName: '', presentId: '1001', presentName: '', itemNum: '1', needLoginDayCount: '1' })

  const [challengeModalOpen, setChallengeModalOpen] = useState(false)
  const [challengeForm, setChallengeForm] = useState({ unlockChallengeId: '101', challengeName: '', courseId1: '1', borderScore: '975000', rewardId: '2041' })

  const [rankModal, setRankModal] = useState<'chu3' | 'ongeki' | null>(null)
  const [rankForm, setRankForm] = useState({ musicId: '', point: '100', type: '1', sortOrder: '1', userName: '' })

  const [eventModalOpen, setEventModalOpen] = useState(false)
  const [eventForm, setEventForm] = useState({ id: '', type: '1', startDate: '2026-01-01 00:00:00', endDate: '2026-12-31 23:59:59' })

  const handleToggleTls = async (gameId: string, enabled: boolean) => {
    try {
      await apiSdx('/api/sdx/admin/allnet/title-tls', {
        method: 'PUT',
        body: { gameId, enabled },
      })
      toast.success(`${gameId} TLS ${enabled ? 'ON' : 'OFF'}`)
      void qc.invalidateQueries({ queryKey: ['legacy', 'title-tls'] })
    } catch (err) {
      toast.error(errMsg(err))
    }
  }

  const handleCreateIni = async () => {
    try {
      await apiSdx('/api/sdx/admin/allnet/download-order/inis', {
        method: 'POST',
        body: { ...iniForm, gameDesc: iniForm.title, partSize: '1048576', reportUrl: '', reportInterval: 300, releaseType: 1, immediatelyRelease: 1 },
      })
      toast.success(bi('已创建 INI', 'INI created'))
      setIniModalOpen(false)
      setIniPreview(null)
      void qc.invalidateQueries({ queryKey: ['legacy', 'download-ini'] })
    } catch (err) {
      toast.error(errMsg(err))
    }
  }

  const handlePreviewIni = async () => {
    try {
      const res = await apiSdx<{ content: string }>('/api/sdx/admin/allnet/download-order/inis/preview', {
        method: 'POST',
        body: iniForm,
      })
      setIniPreview(res.content)
    } catch (err) {
      toast.error(errMsg(err))
    }
  }

  const handleCreateAssign = async () => {
    try {
      await apiSdx('/api/sdx/admin/allnet/download-order/assignments', {
        method: 'POST',
        body: {
          serial: assignForm.serial.trim(),
          gameId: assignForm.gameId.trim(),
          version: assignForm.version.trim(),
          iniId: Number(assignForm.iniId || iniQuery.data?.[0]?.id || 1),
          enabled: true,
        },
      })
      toast.success(bi('已创建分配规则', 'Assignment created'))
      setAssignModalOpen(false)
      void qc.invalidateQueries({ queryKey: ['legacy', 'download-assign'] })
    } catch (err) {
      toast.error(errMsg(err))
    }
  }

  const handleCreatePreset = async () => {
    if (!presetName.trim()) return
    try {
      await apiSdx('/api/sdx/admin/chu3/login-bonus/presets', {
        method: 'POST',
        body: { presetName: presetName.trim(), isEnabled: true, isRepeatable: false },
      })
      toast.success(bi('已创建预设', 'Preset created'))
      setPresetModalOpen(false)
      setPresetName('')
      void qc.invalidateQueries({ queryKey: ['legacy', 'chu3-presets'] })
    } catch (err) {
      toast.error(errMsg(err))
    }
  }

  const handleCreateEntry = async () => {
    if (activePresetId === null) return
    try {
      await apiSdx(`/api/sdx/admin/chu3/login-bonus/presets/${activePresetId}/entries`, {
        method: 'POST',
        body: {
          loginBonusName: entryForm.loginBonusName.trim() || 'Day Bonus',
          presentId: Number(entryForm.presentId),
          presentName: entryForm.presentName.trim() || 'Item',
          itemNum: Number(entryForm.itemNum),
          needLoginDayCount: Number(entryForm.needLoginDayCount),
          loginBonusCategoryType: 1,
        },
      })
      toast.success(bi('已添加奖励项', 'Entry added'))
      setEntryModalOpen(false)
      void qc.invalidateQueries({ queryKey: ['legacy', 'chu3-entries', activePresetId] })
    } catch (err) {
      toast.error(errMsg(err))
    }
  }

  const handleCreateChallenge = async () => {
    try {
      await apiSdx('/api/sdx/admin/chu3/unlock-challenges', {
        method: 'POST',
        body: {
          unlockChallengeId: Number(challengeForm.unlockChallengeId),
          challengeName: challengeForm.challengeName.trim() || 'Challenge',
          courseId1: Number(challengeForm.courseId1),
          courseId2: 0,
          courseId3: 0,
          courseId4: 0,
          courseId5: 0,
          borderScore: Number(challengeForm.borderScore),
          rewardId: Number(challengeForm.rewardId),
          rewardType: 1,
          version: 225,
        },
      })
      toast.success(bi('已添加解锁挑战', 'Unlock challenge created'))
      setChallengeModalOpen(false)
      void qc.invalidateQueries({ queryKey: ['legacy', 'chu3-challenges'] })
    } catch (err) {
      toast.error(errMsg(err))
    }
  }

  const handleCreateRank = async () => {
    if (!rankModal) return
    const body = {
      musicId: Number(rankForm.musicId),
      point: Number(rankForm.point),
      type: Number(rankForm.type),
      sortOrder: Number(rankForm.sortOrder),
      userName: rankModal === 'ongeki' ? rankForm.userName.trim() || null : undefined,
      enable: true,
    }
    try {
      if (rankModal === 'chu3') {
        await apiSdx('/api/sdx/admin/chu3/music-ranking', { method: 'POST', body })
      } else {
        await apiV2Admin('/api/v2/admin/ongeki/music-ranking', { method: 'POST', body })
      }
      toast.success(bi('已添加榜单曲目', 'Ranking entry added'))
      setRankModal(null)
      void qc.invalidateQueries({ queryKey: ['legacy', rankModal === 'chu3' ? 'chu3-ranking' : 'on9-ranking'] })
    } catch (err) {
      toast.error(errMsg(err))
    }
  }

  const handleCreateEvent = async () => {
    try {
      await apiV2Admin('/api/v2/admin/ongeki/events', {
        method: 'POST',
        body: {
          id: eventForm.id ? Number(eventForm.id) : undefined,
          type: Number(eventForm.type),
          startDate: eventForm.startDate,
          endDate: eventForm.endDate,
          enable: true,
        },
      })
      toast.success(bi('已创建活动', 'Event created'))
      setEventModalOpen(false)
      void qc.invalidateQueries({ queryKey: ['legacy', 'on9-events'] })
    } catch (err) {
      toast.error(errMsg(err))
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={bi('AquaDX 兼容管理工具', 'AquaDX Legacy Tools')}
        badge={<Badge tone="neutral" mono>/api/v2/admin</Badge>}
      />

      <Tabs value={section} onValueChange={(v) => setSection(v as LegacySection)}>
        <TabList>
          <Tab value="allnet">
            <Shield className="h-3.5 w-3.5" />
            ALL.Net
          </Tab>
          <Tab value="chusan">
            <Gamepad2 className="h-3.5 w-3.5" />
            CHUNITHM
          </Tab>
          <Tab value="ongeki">
            <Sparkles className="h-3.5 w-3.5" />
            O.N.G.E.K.I.
          </Tab>
        </TabList>

        {/* ── ALL.Net Section ── */}
        <TabPanel value="allnet" className="space-y-4">
          <Tabs value={allnetSub} onValueChange={(v) => setAllnetSub(v as typeof allnetSub)} variant="pill">
            <TabList>
              <Tab value="tls">Title TLS</Tab>
              <Tab value="ini">Download INI</Tab>
              <Tab value="assign">{bi('机台分配', 'Assignments')}</Tab>
              <Tab value="reports">{bi('上报与加载状态', 'Reports & Loader')}</Tab>
            </TabList>

            <TabPanel value="tls">
              {tlsQuery.isLoading ? (
                <TableSkeleton rows={4} cols={2} />
              ) : (
                <Card className="max-w-lg divide-y divide-border" padding="sm">
                  {Object.entries(tlsQuery.data?.games ?? {}).map(([gameId, enabled]) => (
                    <div key={gameId} className="flex items-center justify-between px-2 py-2.5">
                      <div className="flex items-center gap-2">
                        <Badge tone="info" mono>{gameId}</Badge>
                        <span className="text-xs text-fg-muted">
                          {enabled ? 'HTTPS (TLS)' : 'HTTP'}
                        </span>
                      </div>
                      <Switch checked={enabled} onCheckedChange={(v) => void handleToggleTls(gameId, v)} label={`${gameId} HTTPS`} />
                    </div>
                  ))}
                </Card>
              )}
            </TabPanel>

            <TabPanel value="ini" className="space-y-3">
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="outline" onClick={() => void iniQuery.refetch()}>
                  <RefreshCw className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant="primary" onClick={() => setIniModalOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  {bi('新建 INI', 'New INI')}
                </Button>
              </div>
              {iniQuery.isLoading ? (
                <TableSkeleton rows={4} cols={5} />
              ) : !iniQuery.data?.length ? (
                <EmptyState title={t('common.empty')} />
              ) : (
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeader>{bi('文件名', 'File')}</TableHeader>
                      <TableHeader>{bi('标题', 'Title')}</TableHeader>
                      <TableHeader>Game / Ver</TableHeader>
                      <TableHeader>{bi('更新时间', 'Updated')}</TableHeader>
                      <TableHeader className="text-right">{t('common.actions')}</TableHeader>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {iniQuery.data.map((ini) => (
                      <TableRow key={ini.id}>
                        <TableCell className="font-mono text-xs">{ini.fileName}</TableCell>
                        <TableCell className="text-xs font-medium">{ini.title}</TableCell>
                        <TableCell className="font-mono text-xs">
                          <Badge tone="info" mono>{ini.gameId}</Badge>{' '}
                          <span className="text-fg-muted">{ini.optVersion}</span>
                        </TableCell>
                        <TableCell className="font-mono text-xs text-fg-subtle">{fmtDateTime(ini.updatedAt)}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="xs"
                            variant="ghost"
                            onClick={() =>
                              setPendingDel({
                                title: bi(`删除 INI ${ini.fileName}`, `Delete INI ${ini.fileName}`, `INI ${ini.fileName} を削除`),
                                action: 'legacy.ini.delete',
                                target: String(ini.id),
                                run: async () => {
                                  await apiSdx(`/api/sdx/admin/allnet/download-order/inis/${ini.id}`, { method: 'DELETE' })
                                  toast.success(bi('已删除 INI', 'INI deleted'))
                                  void qc.invalidateQueries({ queryKey: ['legacy', 'download-ini'] })
                                },
                              })
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5 text-danger" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </TabPanel>

            <TabPanel value="assign" className="space-y-3">
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="primary" onClick={() => setAssignModalOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  {bi('新建分配', 'New Assignment')}
                </Button>
              </div>
              {assignQuery.isLoading ? (
                <TableSkeleton rows={4} cols={5} />
              ) : !assignQuery.data?.length ? (
                <EmptyState title={t('common.empty')} />
              ) : (
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeader>Serial</TableHeader>
                      <TableHeader>Game / Ver</TableHeader>
                      <TableHeader>INI</TableHeader>
                      <TableHeader>{t('common.status')}</TableHeader>
                      <TableHeader className="text-right">{t('common.actions')}</TableHeader>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {assignQuery.data.map((a) => (
                      <TableRow key={a.id}>
                        <TableCell className="font-mono text-xs">{a.serial}</TableCell>
                        <TableCell className="font-mono text-xs">
                          {a.gameId} {a.version}
                        </TableCell>
                        <TableCell className="text-xs">
                          <span className="font-medium">{a.iniTitle}</span>{' '}
                          <span className="font-mono text-fg-subtle">({a.iniFileName})</span>
                        </TableCell>
                        <TableCell>
                          <Badge tone={a.enabled ? 'success' : 'neutral'}>
                            {a.enabled ? t('common.enabled') : t('common.disabled')}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="xs"
                            variant="ghost"
                            onClick={() =>
                              setPendingDel({
                                title: bi(`删除分配 #${a.id}`, `Delete Assignment #${a.id}`, `割り当て #${a.id} を削除`),
                                action: 'legacy.assignment.delete',
                                target: String(a.id),
                                run: async () => {
                                  await apiSdx(`/api/sdx/admin/allnet/download-order/assignments/${a.id}`, {
                                    method: 'DELETE',
                                  })
                                  toast.success(bi('已删除分配', 'Assignment deleted'))
                                  void qc.invalidateQueries({ queryKey: ['legacy', 'download-assign'] })
                                },
                              })
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5 text-danger" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </TabPanel>

            <TabPanel value="reports" className="space-y-4">
              <div className="space-y-2">
                <SectionHeader
                  title={bi('下载上报', 'Download Reports')}
                  meta={reportsQuery.data?.length}
                  action={<Download className="h-3.5 w-3.5 text-fg-subtle" />}
                />
                {!reportsQuery.data?.length ? (
                  <EmptyState title={t('common.empty')} />
                ) : (
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableHeader>Serial</TableHeader>
                        <TableHeader>Game</TableHeader>
                        <TableHeader>{bi('进度', 'Progress')}</TableHeader>
                        <TableHeader>IP</TableHeader>
                        <TableHeader>{bi('时间', 'Time')}</TableHeader>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {reportsQuery.data.map((r) => (
                        <TableRow key={r.id}>
                          <TableCell className="font-mono text-xs">{r.serial || '—'}</TableCell>
                          <TableCell className="font-mono text-xs">{r.gameId} ({r.imageType})</TableCell>
                          <TableCell className="font-mono text-xs">
                            {r.downloadedSegmentCount ?? '0'} / {r.totalSegmentCount ?? '0'}
                          </TableCell>
                          <TableCell className="font-mono text-xs text-fg-subtle">{r.clientIp || '—'}</TableCell>
                          <TableCell className="font-mono text-xs text-fg-subtle">{fmtDateTime(r.createdAt)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>

              <div className="space-y-2">
                <SectionHeader title="Loader State" meta={loaderQuery.data?.length} />
                {!loaderQuery.data?.length ? (
                  <EmptyState title={t('common.empty')} />
                ) : (
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableHeader>Serial</TableHeader>
                        <TableHeader>{bi('文件数', 'Files')}</TableHeader>
                        <TableHeader>{t('common.status')}</TableHeader>
                        <TableHeader>{bi('时间', 'Time')}</TableHeader>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {loaderQuery.data.map((l) => (
                        <TableRow key={l.id}>
                          <TableCell className="font-mono text-xs">{l.serial || '—'}</TableCell>
                          <TableCell className="font-mono text-xs">
                            {l.numFilesDownloaded ?? '0'} / {l.numFilesToDownload ?? '0'}
                          </TableCell>
                          <TableCell className="font-mono text-xs">{l.downloadState || '—'}</TableCell>
                          <TableCell className="font-mono text-xs text-fg-subtle">{fmtDateTime(l.createdAt)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>
            </TabPanel>
          </Tabs>
        </TabPanel>

        {/* ── CHUNITHM Section ── */}
        <TabPanel value="chusan" className="space-y-4">
          <Tabs value={chusanSub} onValueChange={(v) => setChusanSub(v as typeof chusanSub)} variant="pill">
            <TabList>
              <Tab value="bonus">
                <Gift className="h-3.5 w-3.5" />
                {bi('登录奖励', 'Login Bonus')}
              </Tab>
              <Tab value="challenge">
                <Unlock className="h-3.5 w-3.5" />
                {bi('解锁挑战', 'Unlock Challenge')}
              </Tab>
              <Tab value="ranking">
                <Trophy className="h-3.5 w-3.5" />
                {bi('乐曲排行', 'Music Ranking')}
              </Tab>
            </TabList>

            <TabPanel value="bonus" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(presetsQuery.data ?? []).map((p) => (
                    <Button
                      key={p.id}
                      size="xs"
                      variant={activePresetId === p.id ? 'primary' : 'outline'}
                      onClick={() => setSelectedPresetId(p.id)}
                    >
                      #{p.id} {p.presetName}
                    </Button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => setPresetModalOpen(true)}>
                    <Plus className="h-3.5 w-3.5" />
                    {bi('新预设', 'New Preset')}
                  </Button>
                  <Button size="sm" variant="primary" disabled={activePresetId === null} onClick={() => setEntryModalOpen(true)}>
                    <Plus className="h-3.5 w-3.5" />
                    {bi('添加天数奖励', 'Add Entry')}
                  </Button>
                </div>
              </div>

              {entriesQuery.isLoading ? (
                <TableSkeleton rows={4} cols={5} />
              ) : !entriesQuery.data?.length ? (
                <EmptyState title={t('common.empty')} />
              ) : (
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeader>{bi('天数', 'Day')}</TableHeader>
                      <TableHeader>{bi('名称', 'Name')}</TableHeader>
                      <TableHeader>{bi('奖励', 'Present')}</TableHeader>
                      <TableHeader className="text-right">{bi('数量', 'Qty')}</TableHeader>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {entriesQuery.data.map((e) => (
                      <TableRow key={e.id}>
                        <TableCell className="font-mono text-xs">Day {e.needLoginDayCount}</TableCell>
                        <TableCell className="text-xs font-medium">{e.loginBonusName}</TableCell>
                        <TableCell className="text-xs text-fg-muted">
                          {e.presentName} <span className="font-mono text-fg-subtle">(#{e.presentId})</span>
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs">{e.itemNum}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </TabPanel>

            <TabPanel value="challenge" className="space-y-3">
              <div className="flex justify-end">
                <Button size="sm" variant="primary" onClick={() => setChallengeModalOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  {bi('新建挑战', 'New Challenge')}
                </Button>
              </div>
              {challengeQuery.isLoading ? (
                <TableSkeleton rows={4} cols={5} />
              ) : !challengeQuery.data?.length ? (
                <EmptyState title={t('common.empty')} />
              ) : (
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeader>ID</TableHeader>
                      <TableHeader>{bi('挑战名', 'Challenge')}</TableHeader>
                      <TableHeader>{bi('过关分', 'Border')}</TableHeader>
                      <TableHeader>{bi('奖励 ID', 'Reward')}</TableHeader>
                      <TableHeader className="text-right">{t('common.actions')}</TableHeader>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {challengeQuery.data.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell className="font-mono text-xs">{c.unlockChallengeId}</TableCell>
                        <TableCell className="text-xs font-medium">{c.challengeName}</TableCell>
                        <TableCell className="font-mono text-xs">{c.borderScore}</TableCell>
                        <TableCell className="font-mono text-xs">#{c.rewardId}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="xs"
                            variant="ghost"
                            onClick={() =>
                              setPendingDel({
                                title: bi(`删除挑战 ${c.challengeName}`, `Delete Challenge ${c.challengeName}`, `チャレンジ ${c.challengeName} を削除`),
                                action: 'legacy.challenge.delete',
                                target: String(c.id),
                                run: async () => {
                                  await apiSdx(`/api/sdx/admin/chu3/unlock-challenges/${c.id}`, { method: 'DELETE' })
                                  toast.success(bi('已删除挑战', 'Challenge deleted'))
                                  void qc.invalidateQueries({ queryKey: ['legacy', 'chu3-challenges'] })
                                },
                              })
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5 text-danger" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </TabPanel>

            <TabPanel value="ranking" className="space-y-3">
              <div className="flex justify-end gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setPendingDel({
                      title: bi('清空 CHU3 乐曲排行', 'Clear all CHU3 music rankings'),
                      action: 'legacy.chu3_ranking.clear',
                      target: 'all',
                      run: async () => {
                        await apiSdx('/api/sdx/admin/chu3/music-ranking', { method: 'DELETE' })
                        toast.success(bi('已清空排行', 'Rankings cleared'))
                        void qc.invalidateQueries({ queryKey: ['legacy', 'chu3-ranking'] })
                      },
                    })
                  }
                >
                  <Trash2 className="h-3.5 w-3.5 text-danger" />
                  {bi('清空', 'Clear All')}
                </Button>
                <Button size="sm" variant="primary" onClick={() => setRankModal('chu3')}>
                  <Plus className="h-3.5 w-3.5" />
                  {t('common.add')}
                </Button>
              </div>
              {chu3RankQuery.isLoading ? (
                <TableSkeleton rows={4} cols={5} />
              ) : !chu3RankQuery.data?.length ? (
                <EmptyState title={t('common.empty')} />
              ) : (
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeader>#</TableHeader>
                      <TableHeader>Music ID</TableHeader>
                      <TableHeader>Point</TableHeader>
                      <TableHeader>Type</TableHeader>
                      <TableHeader className="text-right">{t('common.actions')}</TableHeader>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {chu3RankQuery.data.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="font-mono text-xs">{r.sortOrder}</TableCell>
                        <TableCell className="font-mono text-xs font-medium">{r.musicId}</TableCell>
                        <TableCell className="font-mono text-xs">{r.point}</TableCell>
                        <TableCell className="font-mono text-xs">{r.type}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="xs"
                            variant="ghost"
                            onClick={() =>
                              setPendingDel({
                                title: bi(`删除排行项 #${r.id}`, `Delete Ranking #${r.id}`, `ランキング項目 #${r.id} を削除`),
                                action: 'legacy.chu3_ranking.delete',
                                target: String(r.id),
                                run: async () => {
                                  await apiSdx(`/api/sdx/admin/chu3/music-ranking/${r.id}`, { method: 'DELETE' })
                                  toast.success(bi('已删除', 'Deleted'))
                                  void qc.invalidateQueries({ queryKey: ['legacy', 'chu3-ranking'] })
                                },
                              })
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5 text-danger" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </TabPanel>
          </Tabs>
        </TabPanel>

        {/* ── O.N.G.E.K.I. Section ── */}
        <TabPanel value="ongeki" className="space-y-4">
          <Tabs value={ongekiSub} onValueChange={(v) => setOngekiSub(v as typeof ongekiSub)} variant="pill">
            <TabList>
              <Tab value="events">
                <Calendar className="h-3.5 w-3.5" />
                {bi('活动排期', 'Events')}
              </Tab>
              <Tab value="ranking">
                <Trophy className="h-3.5 w-3.5" />
                {bi('乐曲排行', 'Music Ranking')}
              </Tab>
            </TabList>

            <TabPanel value="events" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs text-fg-muted">
                  <span>{bi('未排期 ID:', 'Unscheduled IDs:')}</span>
                  {(on9UnschedQuery.data ?? []).slice(0, 8).map((id) => (
                    <Badge key={id} tone="neutral" mono>{id}</Badge>
                  ))}
                </div>
                <Button size="sm" variant="primary" onClick={() => setEventModalOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  {bi('新建活动', 'New Event')}
                </Button>
              </div>

              {on9EventsQuery.isLoading ? (
                <TableSkeleton rows={4} cols={5} />
              ) : !on9EventsQuery.data?.length ? (
                <EmptyState title={t('common.empty')} />
              ) : (
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeader>ID</TableHeader>
                      <TableHeader>Type</TableHeader>
                      <TableHeader>{bi('起止时间', 'Window')}</TableHeader>
                      <TableHeader>{t('common.status')}</TableHeader>
                      <TableHeader className="text-right">{t('common.actions')}</TableHeader>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {on9EventsQuery.data.map((ev) => (
                      <TableRow key={ev.id}>
                        <TableCell className="font-mono text-xs font-medium">#{ev.id}</TableCell>
                        <TableCell className="font-mono text-xs">{ev.type}</TableCell>
                        <TableCell className="font-mono text-xs text-fg-muted">
                          {ev.startDate} → {ev.endDate}
                        </TableCell>
                        <TableCell>
                          <Badge tone={ev.enable ? 'success' : 'neutral'}>
                            {ev.enable ? t('common.enabled') : t('common.disabled')}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="xs"
                            variant="ghost"
                            onClick={() =>
                              setPendingDel({
                                title: bi(`删除活动 #${ev.id}`, `Delete Event #${ev.id}`, `イベント #${ev.id} を削除`),
                                action: 'legacy.on9_event.delete',
                                target: String(ev.id),
                                run: async () => {
                                  await apiV2Admin(`/api/v2/admin/ongeki/events/${ev.id}`, { method: 'DELETE' })
                                  toast.success(bi('已删除活动', 'Event deleted'))
                                  void qc.invalidateQueries({ queryKey: ['legacy', 'on9-events'] })
                                },
                              })
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5 text-danger" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </TabPanel>

            <TabPanel value="ranking" className="space-y-3">
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="primary" onClick={() => setRankModal('ongeki')}>
                  <Plus className="h-3.5 w-3.5" />
                  {t('common.add')}
                </Button>
              </div>
              {on9RankQuery.isLoading ? (
                <TableSkeleton rows={4} cols={5} />
              ) : !on9RankQuery.data?.length ? (
                <EmptyState title={t('common.empty')} />
              ) : (
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeader>#</TableHeader>
                      <TableHeader>Music ID</TableHeader>
                      <TableHeader>Point</TableHeader>
                      <TableHeader>{bi('玩家', 'Player')}</TableHeader>
                      <TableHeader className="text-right">{t('common.actions')}</TableHeader>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {on9RankQuery.data.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="font-mono text-xs">{r.sortOrder}</TableCell>
                        <TableCell className="font-mono text-xs font-medium">{r.musicId}</TableCell>
                        <TableCell className="font-mono text-xs">{r.point}</TableCell>
                        <TableCell className="text-xs text-fg-muted">{r.userName || '—'}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="xs"
                            variant="ghost"
                            onClick={() =>
                              setPendingDel({
                                title: bi(`删除排行项 #${r.id}`, `Delete Ranking #${r.id}`, `ランキング項目 #${r.id} を削除`),
                                action: 'legacy.on9_ranking.delete',
                                target: String(r.id),
                                run: async () => {
                                  await apiV2Admin(`/api/v2/admin/ongeki/music-ranking/${r.id}`, { method: 'DELETE' })
                                  toast.success(bi('已删除', 'Deleted'))
                                  void qc.invalidateQueries({ queryKey: ['legacy', 'on9-ranking'] })
                                },
                              })
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5 text-danger" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </TabPanel>
          </Tabs>
        </TabPanel>
      </Tabs>

      {/* ── Create INI Dialog ── */}
      <Dialog
        open={iniModalOpen}
        onClose={() => setIniModalOpen(false)}
        title={bi('新建 Download INI', 'New Download INI')}
        footer={
          <>
            <Button size="sm" variant="outline" onClick={() => void handlePreviewIni()}>
              <FileCode2 className="h-3.5 w-3.5" />
              {bi('预览', 'Preview')}
            </Button>
            <Button size="sm" variant="primary" onClick={() => void handleCreateIni()}>
              {t('common.create')}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label={bi('文件名', 'File Name')} required>
              <Input value={iniForm.fileName} onChange={(e) => setIniForm((f) => ({ ...f, fileName: e.target.value }))} placeholder="SDEZ_145.ini" />
            </Field>
            <Field label={bi('标题', 'Title')} required>
              <Input value={iniForm.title} onChange={(e) => setIniForm((f) => ({ ...f, title: e.target.value }))} placeholder="PRiSM Opt" />
            </Field>
            <Field label="Game ID">
              <Input value={iniForm.gameId} onChange={(e) => setIniForm((f) => ({ ...f, gameId: e.target.value }))} />
            </Field>
            <Field label="Opt Version">
              <Input value={iniForm.optVersion} onChange={(e) => setIniForm((f) => ({ ...f, optVersion: e.target.value }))} />
            </Field>
          </div>
          <Field label="Image URL">
            <Input value={iniForm.imageUrl} onChange={(e) => setIniForm((f) => ({ ...f, imageUrl: e.target.value }))} placeholder="https://..." />
          </Field>
          {iniPreview ? (
            <pre className="rounded-md border border-border bg-surface-subtle/50 p-2.5 font-mono text-[11px] overflow-x-auto">
              {iniPreview}
            </pre>
          ) : null}
        </div>
      </Dialog>

      {/* ── Create Assignment Dialog ── */}
      <Dialog
        open={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
        title={bi('新建机台分配', 'New Assignment')}
        size="sm"
        footer={
          <Button size="sm" variant="primary" onClick={() => void handleCreateAssign()}>
            {t('common.create')}
          </Button>
        }
      >
        <div className="space-y-3">
          <Field label="Serial" required>
            <Input value={assignForm.serial} onChange={(e) => setAssignForm((f) => ({ ...f, serial: e.target.value }))} placeholder="A63E-01A..." />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Game ID">
              <Input value={assignForm.gameId} onChange={(e) => setAssignForm((f) => ({ ...f, gameId: e.target.value }))} />
            </Field>
            <Field label="Version">
              <Input value={assignForm.version} onChange={(e) => setAssignForm((f) => ({ ...f, version: e.target.value }))} />
            </Field>
          </div>
          <Field label="INI">
            <Select
              value={assignForm.iniId}
              onChange={(e) => setAssignForm((f) => ({ ...f, iniId: e.target.value }))}
              options={(iniQuery.data ?? []).map((i) => ({ value: String(i.id), label: `${i.fileName} (${i.title})` }))}
            />
          </Field>
        </div>
      </Dialog>

      {/* ── Create Preset Dialog ── */}
      <Dialog
        open={presetModalOpen}
        onClose={() => setPresetModalOpen(false)}
        title={bi('新建登录奖励预设', 'New Login Bonus Preset')}
        size="sm"
        footer={
          <Button size="sm" variant="primary" onClick={() => void handleCreatePreset()}>
            {t('common.create')}
          </Button>
        }
      >
        <Field label={bi('预设名称', 'Preset Name')} required>
          <Input value={presetName} onChange={(e) => setPresetName(e.target.value)} autoFocus />
        </Field>
      </Dialog>

      {/* ── Create Entry Dialog ── */}
      <Dialog
        open={entryModalOpen}
        onClose={() => setEntryModalOpen(false)}
        title={bi('添加登录奖励项', 'Add Login Bonus Entry')}
        size="sm"
        footer={
          <Button size="sm" variant="primary" onClick={() => void handleCreateEntry()}>
            {t('common.add')}
          </Button>
        }
      >
        <div className="space-y-3">
          <Field label={bi('名称', 'Bonus Name')}>
            <Input value={entryForm.loginBonusName} onChange={(e) => setEntryForm((f) => ({ ...f, loginBonusName: e.target.value }))} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Present ID">
              <Input type="number" value={entryForm.presentId} onChange={(e) => setEntryForm((f) => ({ ...f, presentId: e.target.value }))} />
            </Field>
            <Field label={bi('天数', 'Day')}>
              <Input type="number" value={entryForm.needLoginDayCount} onChange={(e) => setEntryForm((f) => ({ ...f, needLoginDayCount: e.target.value }))} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={bi('物品名', 'Present Name')}>
              <Input value={entryForm.presentName} onChange={(e) => setEntryForm((f) => ({ ...f, presentName: e.target.value }))} />
            </Field>
            <Field label={bi('数量', 'Quantity')}>
              <Input type="number" value={entryForm.itemNum} onChange={(e) => setEntryForm((f) => ({ ...f, itemNum: e.target.value }))} />
            </Field>
          </div>
        </div>
      </Dialog>

      {/* ── Create Challenge Dialog ── */}
      <Dialog
        open={challengeModalOpen}
        onClose={() => setChallengeModalOpen(false)}
        title={bi('新建解锁挑战', 'New Unlock Challenge')}
        size="sm"
        footer={
          <Button size="sm" variant="primary" onClick={() => void handleCreateChallenge()}>
            {t('common.create')}
          </Button>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Challenge ID">
              <Input type="number" value={challengeForm.unlockChallengeId} onChange={(e) => setChallengeForm((f) => ({ ...f, unlockChallengeId: e.target.value }))} />
            </Field>
            <Field label={bi('名称', 'Name')}>
              <Input value={challengeForm.challengeName} onChange={(e) => setChallengeForm((f) => ({ ...f, challengeName: e.target.value }))} />
            </Field>
            <Field label="Course ID 1">
              <Input type="number" value={challengeForm.courseId1} onChange={(e) => setChallengeForm((f) => ({ ...f, courseId1: e.target.value }))} />
            </Field>
            <Field label="Border Score">
              <Input type="number" value={challengeForm.borderScore} onChange={(e) => setChallengeForm((f) => ({ ...f, borderScore: e.target.value }))} />
            </Field>
          </div>
          <Field label="Reward ID">
            <Input type="number" value={challengeForm.rewardId} onChange={(e) => setChallengeForm((f) => ({ ...f, rewardId: e.target.value }))} />
          </Field>
        </div>
      </Dialog>

      {/* ── Create Ranking Entry Dialog ── */}
      <Dialog
        open={rankModal !== null}
        onClose={() => setRankModal(null)}
        title={rankModal === 'chu3' ? bi('添加 CHU3 乐曲排行', 'Add CHU3 Ranking') : bi('添加 ON9 乐曲排行', 'Add ON9 Ranking')}
        size="sm"
        footer={
          <Button size="sm" variant="primary" onClick={() => void handleCreateRank()}>
            {t('common.add')}
          </Button>
        }
      >
        <div className="grid grid-cols-2 gap-3">
          <Field label="Music ID" required>
            <Input type="number" value={rankForm.musicId} onChange={(e) => setRankForm((f) => ({ ...f, musicId: e.target.value }))} autoFocus />
          </Field>
          <Field label="Point">
            <Input type="number" value={rankForm.point} onChange={(e) => setRankForm((f) => ({ ...f, point: e.target.value }))} />
          </Field>
          <Field label="Type">
            <Input type="number" value={rankForm.type} onChange={(e) => setRankForm((f) => ({ ...f, type: e.target.value }))} />
          </Field>
          <Field label="Sort Order">
            <Input type="number" value={rankForm.sortOrder} onChange={(e) => setRankForm((f) => ({ ...f, sortOrder: e.target.value }))} />
          </Field>
          {rankModal === 'ongeki' ? (
            <Field label={bi('玩家名', 'User Name')} className="col-span-2">
              <Input value={rankForm.userName} onChange={(e) => setRankForm((f) => ({ ...f, userName: e.target.value }))} />
            </Field>
          ) : null}
        </div>
      </Dialog>

      {/* ── Create ON9 Event Dialog ── */}
      <Dialog
        open={eventModalOpen}
        onClose={() => setEventModalOpen(false)}
        title={bi('新建 ON9 活动', 'New ON9 Event')}
        size="sm"
        footer={
          <Button size="sm" variant="primary" onClick={() => void handleCreateEvent()}>
            {t('common.create')}
          </Button>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Event ID">
              <Input type="number" value={eventForm.id} onChange={(e) => setEventForm((f) => ({ ...f, id: e.target.value }))} placeholder="1003" />
            </Field>
            <Field label="Type">
              <Input type="number" value={eventForm.type} onChange={(e) => setEventForm((f) => ({ ...f, type: e.target.value }))} />
            </Field>
          </div>
          <Field label="Start Date">
            <Input value={eventForm.startDate} onChange={(e) => setEventForm((f) => ({ ...f, startDate: e.target.value }))} />
          </Field>
          <Field label="End Date">
            <Input value={eventForm.endDate} onChange={(e) => setEventForm((f) => ({ ...f, endDate: e.target.value }))} />
          </Field>
        </div>
      </Dialog>

      {/* ── Shared Danger Confirm for Legacy Deletions ── */}
      <DangerConfirm
        open={pendingDel !== null}
        onClose={() => setPendingDel(null)}
        title={pendingDel?.title ?? ''}
        action={pendingDel?.action ?? 'legacy.delete'}
        target={pendingDel?.target}
        requireReason={false}
        onExecute={async () => {
          if (pendingDel) await pendingDel.run()
        }}
      />
    </div>
  )
}
