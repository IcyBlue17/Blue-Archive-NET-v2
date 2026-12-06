import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { KeyRound, LogOut, Plus, Radio, RefreshCw, Search, Trash2, Zap } from 'lucide-react'
import { apiSdx } from '@/api/client'
import type { PaginatedResp, SdxKeychipItem, SdxSessionItem } from '@/api/types'
import { useI18n } from '@/lib/i18n'
import { fmtDateTime, formatKeychip } from '@/lib/format'
import { PlayerAvatar } from '@/components/Avatar'
import {
  Badge,
  Button,
  Dialog,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Pagination,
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

export function AdminSessionsPage({ initialTab }: { initialTab?: 'sessions' | 'keychips' } = {}) {
  const location = useLocation()
  const { bi, t } = useI18n()
  const qc = useQueryClient()

  const resolvedDefault = initialTab ?? (location.pathname.includes('/keychips') ? 'keychips' : 'sessions')
  const [tab, setTab] = useState<'sessions' | 'keychips'>(resolvedDefault)

  useEffect(() => {
    if (location.pathname.includes('/keychips')) setTab('keychips')
    else if (location.pathname.includes('/sessions')) setTab('sessions')
  }, [location.pathname])

  // Sessions state
  const [sq, setSq] = useState('')
  const [gameFilter, setGameFilter] = useState('')
  const [sPage, setSPage] = useState(0)
  const [kickSession, setKickSession] = useState<SdxSessionItem | null>(null)
  const [massKickOpen, setMassKickOpen] = useState(false)

  // Keychips state
  const [kq, setKq] = useState('')
  const [kPage, setKPage] = useState(0)
  const [assignOpen, setAssignOpen] = useState(false)
  const [newKeychipId, setNewKeychipId] = useState('')
  const [newUsername, setNewUsername] = useState('')
  const [newReason, setNewReason] = useState('')
  const [assigning, setAssigning] = useState(false)
  const [revokeKeychip, setRevokeKeychip] = useState<SdxKeychipItem | null>(null)

  const sessionsQuery = useQuery({
    queryKey: ['admin', 'sessions', sq, gameFilter, sPage],
    queryFn: () =>
      apiSdx<PaginatedResp<SdxSessionItem>>('/api/sdx/admin/sessions', {
        query: {
          q: sq.trim() || undefined,
          gameId: gameFilter.trim() || undefined,
          page: sPage,
          size: 20,
        },
      }),
    enabled: tab === 'sessions',
  })

  const keychipsQuery = useQuery({
    queryKey: ['admin', 'keychips', kq, kPage],
    queryFn: () =>
      apiSdx<PaginatedResp<SdxKeychipItem>>('/api/sdx/admin/keychips', {
        query: { q: kq.trim() || undefined, page: kPage, size: 20 },
      }),
    enabled: tab === 'keychips',
  })

  const handleAssignKeychip = async () => {
    if (!newKeychipId.trim()) {
      toast.error(bi('请输入 Keychip ID', 'Keychip ID is required'))
      return
    }
    setAssigning(true)
    try {
      await apiSdx('/api/sdx/admin/keychips', {
        method: 'POST',
        reason: newReason.trim() || undefined,
        body: {
          keychipId: newKeychipId.trim(),
          username: newUsername.trim() || undefined,
          reason: newReason.trim() || undefined,
        },
      })
      toast.success(bi('已分配 Keychip', 'Keychip assigned'))
      setAssignOpen(false)
      setNewKeychipId('')
      setNewUsername('')
      setNewReason('')
      void qc.invalidateQueries({ queryKey: ['admin', 'keychips'] })
    } catch (err) {
      toast.error(errMsg(err))
    } finally {
      setAssigning(false)
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={bi('会话与 Keychip', 'Sessions & Keychips')}
        actions={
          tab === 'sessions' ? (
            <>
              <Button
                size="sm"
                variant="outline"
                loading={sessionsQuery.isFetching}
                onClick={() => void sessionsQuery.refetch()}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {t('common.refresh')}
              </Button>
              <Button size="sm" variant="danger" onClick={() => setMassKickOpen(true)}>
                <Zap className="h-3.5 w-3.5" />
                {bi('批量踢出', 'Mass Kick')}
              </Button>
            </>
          ) : (
            <>
              <Button
                size="sm"
                variant="outline"
                loading={keychipsQuery.isFetching}
                onClick={() => void keychipsQuery.refetch()}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {t('common.refresh')}
              </Button>
              <Button size="sm" variant="primary" onClick={() => setAssignOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                {bi('分配 Keychip', 'Assign Keychip')}
              </Button>
            </>
          )
        }
      />

      <Tabs value={tab} onValueChange={(v) => setTab(v as 'sessions' | 'keychips')}>
        <TabList>
          <Tab value="sessions" badge={sessionsQuery.data?.total}>
            <Radio className="h-3.5 w-3.5" />
            {t('admin.sessions')}
          </Tab>
          <Tab value="keychips" badge={keychipsQuery.data?.total}>
            <KeyRound className="h-3.5 w-3.5" />
            {t('admin.keychips')}
          </Tab>
        </TabList>

        <TabPanel value="sessions" className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-full sm:w-64">
              <Input
                leadingIcon={<Search className="h-3.5 w-3.5" />}
                placeholder={bi('搜索用户 / Token / 机台...', 'Search user, token, serial...')}
                value={sq}
                onChange={(e) => {
                  setSq(e.target.value)
                  setSPage(0)
                }}
              />
            </div>
            <div className="w-36">
              <Input
                placeholder="Game ID (SDEZ)"
                value={gameFilter}
                onChange={(e) => {
                  setGameFilter(e.target.value)
                  setSPage(0)
                }}
              />
            </div>
          </div>

          {sessionsQuery.isLoading ? (
            <TableSkeleton rows={6} cols={6} />
          ) : !sessionsQuery.data || sessionsQuery.data.items.length === 0 ? (
            <EmptyState title={bi('当前无在线会话', 'No active sessions')} />
          ) : (
            <>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeader>{bi('用户', 'User')}</TableHeader>
                    <TableHeader>{bi('游戏', 'Game')}</TableHeader>
                    <TableHeader>{bi('机厅 / 机台', 'Arcade / Serial')}</TableHeader>
                    <TableHeader>{t('common.status')}</TableHeader>
                    <TableHeader>{bi('最后活跃', 'Last Use')}</TableHeader>
                    <TableHeader className="text-right">{t('common.actions')}</TableHeader>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {sessionsQuery.data.items.map((s) => (
                    <TableRow key={s.token}>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          {s.username ? (
                            <PlayerAvatar
                              name={s.username}
                              username={s.username}
                              profilePicture={s.profilePicture}
                              preferPortrait
                              size="sm"
                            />
                          ) : null}
                          <div className="min-w-0">
                            <div className="font-medium text-xs truncate">{s.username ? `@${s.username}` : '—'}</div>
                            <div className="font-mono text-[11px] text-fg-subtle truncate max-w-[180px]">{s.token}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge tone="info" mono>
                          {s.gameId || '—'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs">
                        <div>{s.arcadeName || '—'}</div>
                        {s.serial ? <div className="font-mono text-[11px] text-fg-subtle">{s.serial}</div> : null}
                      </TableCell>
                      <TableCell>
                        <Badge tone={s.online ? 'success' : 'neutral'}>
                          {s.online ? t('common.online') : t('common.offline')}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-fg-subtle whitespace-nowrap">
                        {fmtDateTime(s.lastUse)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="xs"
                          variant="ghost"
                          title={bi('踢出', 'Kick')}
                          onClick={() => setKickSession(s)}
                        >
                          <LogOut className="h-3.5 w-3.5 text-danger" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination
                page={sessionsQuery.data.page}
                totalPages={sessionsQuery.data.totalPages}
                total={sessionsQuery.data.total}
                onPageChange={setSPage}
              />
            </>
          )}
        </TabPanel>

        <TabPanel value="keychips" className="space-y-4">
          <div className="w-full max-w-sm">
            <Input
              leadingIcon={<Search className="h-3.5 w-3.5" />}
              placeholder={bi('搜索 Keychip / 用户名...', 'Search keychip or username...')}
              value={kq}
              onChange={(e) => {
                setKq(e.target.value)
                setKPage(0)
              }}
            />
          </div>

          {keychipsQuery.isLoading ? (
            <TableSkeleton rows={6} cols={6} />
          ) : !keychipsQuery.data || keychipsQuery.data.items.length === 0 ? (
            <EmptyState title={t('common.empty')} />
          ) : (
            <>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeader>Keychip</TableHeader>
                    <TableHeader>{bi('持有人', 'Owner')}</TableHeader>
                    <TableHeader>{bi('机厅', 'Arcade')}</TableHeader>
                    <TableHeader>{t('common.status')}</TableHeader>
                    <TableHeader>{bi('最近上报', 'Last Seen')}</TableHeader>
                    <TableHeader className="text-right">{t('common.actions')}</TableHeader>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {keychipsQuery.data.items.map((k) => (
                    <TableRow key={k.id}>
                      <TableCell className="font-mono text-xs font-medium">{formatKeychip(k.keychipId)}</TableCell>
                      <TableCell className="text-xs">@{k.username}</TableCell>
                      <TableCell className="text-xs text-fg-muted">{k.arcadeName || '—'}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <Badge tone={k.online ? 'success' : 'neutral'}>
                            {k.online ? t('common.online') : t('common.offline')}
                          </Badge>
                          {k.lastGame ? (
                            <Badge tone="info" mono>
                              {k.lastGame}
                            </Badge>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-fg-subtle whitespace-nowrap">
                        {fmtDateTime(k.lastSeen)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="xs"
                          variant="ghost"
                          title={bi('吊销 Keychip', 'Revoke')}
                          onClick={() => setRevokeKeychip(k)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-danger" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination
                page={keychipsQuery.data.page}
                totalPages={keychipsQuery.data.totalPages}
                total={keychipsQuery.data.total}
                onPageChange={setKPage}
              />
            </>
          )}
        </TabPanel>
      </Tabs>

      {/* Kick single session */}
      <DangerConfirm
        open={kickSession !== null}
        onClose={() => setKickSession(null)}
        title={bi('踢出在线会话', 'Kick Session')}
        action="session.kick"
        target={kickSession?.token}
        summary={kickSession ? `${kickSession.username ?? ''} ${kickSession.gameId ?? ''}`.trim() : undefined}
        onExecute={async ({ confirmToken, reason }) => {
          if (!kickSession) return
          await apiSdx(`/api/sdx/admin/sessions/${encodeURIComponent(kickSession.token)}`, {
            method: 'DELETE',
            reason,
            confirmToken,
            body: { reason, confirmToken },
          })
          toast.success(bi('会话已踢出', 'Session kicked'))
          void qc.invalidateQueries({ queryKey: ['admin', 'sessions'] })
        }}
      />

      {/* Mass Kick */}
      <DangerConfirm
        open={massKickOpen}
        onClose={() => setMassKickOpen(false)}
        title={bi('批量踢出所有会话', 'Mass Kick Sessions')}
        action="session.mass_kick"
        target={gameFilter.trim() || 'all'}
        summary={
          gameFilter.trim()
            ? bi(`仅踢出游戏 ${gameFilter.trim()} 的会话`, `Kick all sessions for ${gameFilter.trim()}`, `${gameFilter.trim()} のセッションのみ切断`)
            : bi('将踢出当前所有在线游戏会话', 'Will disconnect all active game sessions')
        }
        confirmLabel={bi('确认批量踢出', 'Mass Kick')}
        onExecute={async ({ confirmToken, reason }) => {
          await apiSdx('/api/sdx/admin/sessions/mass-kick', {
            method: 'POST',
            reason,
            confirmToken,
            body: { gameId: gameFilter.trim() || undefined, confirmToken, reason },
          })
          toast.success(bi('已完成批量踢出', 'Sessions mass-kicked'))
          void qc.invalidateQueries({ queryKey: ['admin', 'sessions'] })
        }}
      />

      {/* Assign Keychip Dialog */}
      <Dialog
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        title={bi('分配 Keychip', 'Assign Keychip')}
        size="sm"
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setAssignOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button size="sm" variant="primary" loading={assigning} onClick={() => void handleAssignKeychip()}>
              {t('common.confirm')}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Keychip ID" required>
            <Input
              value={newKeychipId}
              onChange={(e) => setNewKeychipId(e.target.value)}
              placeholder="A63E-01A12345678"
              autoFocus
            />
          </Field>
          <Field label={bi('目标用户名', 'Username')}>
            <Input
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder="username"
            />
          </Field>
          <Field label={t('common.reason')}>
            <Input value={newReason} onChange={(e) => setNewReason(e.target.value)} placeholder={bi('备注', 'Note')} />
          </Field>
        </div>
      </Dialog>

      {/* Revoke Keychip */}
      <DangerConfirm
        open={revokeKeychip !== null}
        onClose={() => setRevokeKeychip(null)}
        title={bi(`吊销 Keychip ${revokeKeychip?.keychipId ?? ''}`, `Revoke Keychip ${revokeKeychip?.keychipId ?? ''}`, `キーチップ ${revokeKeychip?.keychipId ?? ''} を失効`)}
        action="keychip.delete"
        target={revokeKeychip ? String(revokeKeychip.id) : undefined}
        onExecute={async ({ confirmToken, reason }) => {
          if (!revokeKeychip) return
          await apiSdx(`/api/sdx/admin/keychips/${revokeKeychip.id}`, {
            method: 'DELETE',
            reason,
            confirmToken,
            body: { confirmToken, reason },
          })
          toast.success(bi('Keychip 已吊销', 'Keychip revoked'))
          void qc.invalidateQueries({ queryKey: ['admin', 'keychips'] })
        }}
      />
    </div>
  )
}
