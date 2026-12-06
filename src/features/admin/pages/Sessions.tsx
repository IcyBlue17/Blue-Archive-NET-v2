import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ArrowsClockwise, Plus } from '@phosphor-icons/react'
import {
  Alert,
  Badge,
  Button,
  DangerConfirmModal,
  DataTable,
  Input,
  Modal,
  NumberInput,
  Select,
  Tabs,
} from '@/components/ui'
import type { ColumnDef } from '@/components/ui'
import * as sdxAdmin from '@/features/admin/api/sdxAdmin'
import type { SdxKeychipItem, SdxSessionItem } from '@/features/admin/api/sdxAdmin'
import { useAppTexts } from '@/content/texts'
import { useAdmin } from '@/hooks/useAdmin'
import { formatDateTime } from '@/lib/datetime'
import { useI18n } from '@/lib/i18n'
import { qk } from '@/lib/query'
import { useToast } from '@/components/ui/toast'

const PAGE_SIZE = 20

const GAME_OPTIONS = ['SDGB', 'SDHD', 'SDDT', 'SDFE', 'SDED', 'SDEZ']

export function AdminSessionsPage() {
  const texts = useAppTexts()
  const { locale } = useI18n()
  const loc = locale === 'en' ? 'en' : 'zh'
  const toast = useToast()
  const qc = useQueryClient()
  const { isSdxAdmin, hasPerm } = useAdmin()

  const sT = texts.sdx.adminOps.sessions
  const canKick = isSdxAdmin && hasPerm('session.kick')
  const canKeychipEdit = isSdxAdmin && hasPerm('keychip.edit')
  const canRead = isSdxAdmin && (canKick || canKeychipEdit || hasPerm('system.read'))

  const [tab, setTab] = useState<'sessions' | 'keychips'>('sessions')

  // Sessions filter state
  const [sessionQInput, setSessionQInput] = useState('')
  const [sessionQ, setSessionQ] = useState('')
  const [gameFilter, setGameFilter] = useState<string>('')
  const [activeMinutes, setActiveMinutes] = useState<number>(15)
  const [sessionPage, setSessionPage] = useState(0)
  const [massKickOpen, setMassKickOpen] = useState(false)

  // Keychips filter & modal state
  const [kcQInput, setKcQInput] = useState('')
  const [kcQ, setKcQ] = useState('')
  const [kcAuIdInput, setKcAuIdInput] = useState<number | null>(null)
  const [kcAuId, setKcAuId] = useState<number | undefined>(undefined)
  const [kcPage, setKcPage] = useState(0)
  const [assignOpen, setAssignOpen] = useState(false)
  const [assignKeychipId, setAssignKeychipId] = useState('')
  const [assignTarget, setAssignTarget] = useState('')
  const [assignReason, setAssignReason] = useState('')
  const [assigning, setAssigning] = useState(false)
  const [revokeTarget, setRevokeTarget] = useState<SdxKeychipItem | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const sessionsParams = {
    q: sessionQ || undefined,
    gameId: gameFilter || undefined,
    activeMinutes: activeMinutes > 0 ? activeMinutes : undefined,
    page: sessionPage,
    size: PAGE_SIZE,
  }

  const sessionsQuery = useQuery({
    queryKey: qk.sdxSessions(sessionsParams),
    queryFn: () => sdxAdmin.listSessions(sessionsParams),
    enabled: canRead && tab === 'sessions',
    refetchInterval: 20_000,
  })

  const kcParams = {
    q: kcQ || undefined,
    auId: kcAuId,
    page: kcPage,
    size: PAGE_SIZE,
  }

  const keychipsQuery = useQuery({
    queryKey: qk.sdxKeychips(kcParams),
    queryFn: () => sdxAdmin.listKeychips(kcParams),
    enabled: canRead && tab === 'keychips',
  })

  async function handleKick(token: string) {
    setErr(null)
    try {
      await sdxAdmin.kickSession(token)
      toast.add({ title: texts.common.saved, variant: 'success' })
      await qc.invalidateQueries({ queryKey: ['sdx-admin-sessions'] })
    } catch (error) {
      setErr(error instanceof Error ? error.message : texts.common.error)
    }
  }

  async function handleAssignKeychip(e: React.FormEvent) {
    e.preventDefault()
    const keychipId = assignKeychipId.trim()
    const target = assignTarget.trim()
    if (!keychipId || !target) return
    setAssigning(true)
    setErr(null)
    try {
      await sdxAdmin.assignKeychip({
        keychipId,
        ...(/^\d+$/.test(target) ? { auId: Number(target) } : { username: target }),
        reason: assignReason.trim() || undefined,
      })
      toast.add({ title: texts.common.saved, variant: 'success' })
      setAssignOpen(false)
      setAssignKeychipId('')
      setAssignTarget('')
      setAssignReason('')
      await qc.invalidateQueries({ queryKey: ['sdx-admin-keychips'] })
    } catch (error) {
      setErr(error instanceof Error ? error.message : texts.common.error)
    } finally {
      setAssigning(false)
    }
  }

  const sessionColumns: ColumnDef<SdxSessionItem>[] = [
    {
      title: texts.admin.downloadOrder.status,
      key: 'online',
      render: (_, r) => (
        <Badge tone={r.online ? 'success' : 'neutral'} dot>
          {r.online ? 'online' : 'idle'}
        </Badge>
      ),
    },
    {
      title: texts.admin.downloadOrder.game,
      key: 'gameId',
      render: (_, r) => <Badge tone="accent">{r.gameId || '—'}</Badge>,
    },
    {
      title: texts.authPages.username,
      key: 'username',
      render: (_, r) =>
        r.auId != null ? (
          <Link to={`/admin/users/${r.auId}`} className="text-app-brand hover:underline">
            {r.username || `#${r.auId}`}
          </Link>
        ) : (
          <span className="text-app-subtle">—</span>
        ),
    },
    {
      title: 'serial / arcade',
      key: 'serial',
      render: (_, r) => (
        <div className="min-w-0 text-xs">
          <div className="font-mono text-app-strong">{r.serial || '—'}</div>
          {r.arcadeId != null ? (
            <Link to={`/arcade/${r.arcadeId}`} className="text-app-brand hover:underline">
              {r.arcadeName || `Arcade #${r.arcadeId}`}
            </Link>
          ) : null}
        </div>
      ),
    },
    {
      title: 'token',
      key: 'token',
      render: (_, r) => <span className="block max-w-[160px] truncate font-mono text-xs">{r.token}</span>,
    },
    {
      title: texts.common.time,
      key: 'lastUse',
      render: (_, r) => <span className="text-xs text-app-subtle tabular-nums">{formatDateTime(r.lastUse, loc)}</span>,
    },
    {
      title: '',
      key: 'action',
      align: 'end',
      render: (_, r) =>
        canKick ? (
          <Button size="sm" danger onClick={() => void handleKick(r.token)}>
            {sT.kick}
          </Button>
        ) : null,
    },
  ]

  const keychipColumns: ColumnDef<SdxKeychipItem>[] = [
    { title: texts.common.id, dataIndex: 'id', key: 'id', width: 72, fixed: 'left' },
    {
      title: 'keychipId',
      key: 'keychipId',
      render: (_, r) => <span className="font-mono text-xs font-medium text-app-strong">{r.keychipId}</span>,
    },
    {
      title: texts.authPages.username,
      key: 'username',
      render: (_, r) => (
        <Link to={`/admin/users/${r.auId}`} className="text-app-brand hover:underline">
          {r.username} (#{r.auId})
        </Link>
      ),
    },
    {
      title: texts.admin.downloadOrder.status,
      key: 'online',
      render: (_, r) => (
        <Badge tone={r.online ? 'success' : 'neutral'} dot>
          {r.online ? 'online' : 'offline'}
        </Badge>
      ),
    },
    {
      title: texts.sdx.arcades.title,
      key: 'arcadeName',
      render: (_, r) =>
        r.arcadeId ? (
          <Link to={`/arcade/${r.arcadeId}`} className="text-app-brand hover:underline">
            {r.arcadeName || `#${r.arcadeId}`}
          </Link>
        ) : (
          <span className="text-app-subtle">—</span>
        ),
    },
    {
      title: 'game / ip',
      key: 'lastGame',
      render: (_, r) => (
        <div className="font-mono text-xs text-app-subtle">
          {[r.lastGame, r.lastVer, r.lastIp].filter(Boolean).join(' · ') || '—'}
        </div>
      ),
    },
    {
      title: texts.common.time,
      key: 'lastSeen',
      render: (_, r) => <span className="text-xs text-app-subtle tabular-nums">{formatDateTime(r.lastSeen, loc)}</span>,
    },
    {
      title: '',
      key: 'action',
      align: 'end',
      render: (_, r) =>
        canKeychipEdit ? (
          <Button size="sm" danger onClick={() => setRevokeTarget(r)}>
            {sT.revokeKeychip}
          </Button>
        ) : null,
    },
  ]

  return (
    <div className="flex flex-col gap-4">
      <Tabs
        activeKey={tab}
        onChange={(k) => setTab(k === 'keychips' ? 'keychips' : 'sessions')}
        items={[
          { key: 'sessions', label: sT.sessionsTab },
          { key: 'keychips', label: sT.keychipsTab },
        ]}
      />

      {err ? <Alert tone="danger" description={err} /> : null}

      {tab === 'sessions' ? (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              setSessionPage(0)
              setSessionQ(sessionQInput.trim())
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <div className="min-w-[200px] flex-1">
              <Input
                value={sessionQInput}
                onChange={(e) => setSessionQInput(e.target.value)}
                placeholder={texts.common.search}
              />
            </div>
            <Select
              className="w-36"
              value={gameFilter}
              onChange={(v) => {
                setGameFilter(v)
                setSessionPage(0)
              }}
              options={[
                { value: '', label: sT.allGames },
                ...GAME_OPTIONS.map((g) => ({ value: g, label: g })),
              ]}
            />
            <div className="flex items-center gap-1.5 text-xs text-app-subtle">
              <span>{sT.activeMinutes}:</span>
              <NumberInput
                className="w-20"
                min={0}
                value={activeMinutes}
                onValueChange={(v) => {
                  setActiveMinutes(v ?? 0)
                  setSessionPage(0)
                }}
              />
            </div>
            <Button type="submit" variant="primary">
              {texts.common.search}
            </Button>
            <Button
              type="button"
              variant="outline"
              loading={sessionsQuery.isFetching}
              icon={<ArrowsClockwise className="size-4" />}
              onClick={() => void sessionsQuery.refetch()}
            >
              {texts.sdx.common.refresh}
            </Button>
            {canKick ? (
              <Button type="button" danger size="sm" onClick={() => setMassKickOpen(true)}>
                {sT.massKick}
              </Button>
            ) : null}
          </form>

          {sessionsQuery.error ? (
            <Alert
              tone="danger"
              description={sessionsQuery.error instanceof Error ? sessionsQuery.error.message : texts.common.error}
            />
          ) : null}

          <DataTable<SdxSessionItem>
            rowKey={(r) => r.token}
            dataSource={sessionsQuery.data?.items ?? []}
            columns={sessionColumns}
            loading={sessionsQuery.isLoading}
            emptyText={texts.common.empty}
            serverPagination={
              sessionsQuery.data
                ? {
                    page: sessionPage,
                    pageSize: PAGE_SIZE,
                    total: sessionsQuery.data.total,
                    onPageChange: setSessionPage,
                  }
                : undefined
            }
          />
        </>
      ) : (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              setKcPage(0)
              setKcQ(kcQInput.trim())
              setKcAuId(kcAuIdInput && kcAuIdInput > 0 ? kcAuIdInput : undefined)
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <div className="min-w-[200px] flex-1">
              <Input
                value={kcQInput}
                onChange={(e) => setKcQInput(e.target.value)}
                placeholder={texts.common.search}
              />
            </div>
            <NumberInput
              className="w-32"
              min={1}
              value={kcAuIdInput}
              onValueChange={setKcAuIdInput}
              placeholder="auId"
            />
            <Button type="submit" variant="primary">
              {texts.common.search}
            </Button>
            <Button
              type="button"
              variant="outline"
              loading={keychipsQuery.isFetching}
              icon={<ArrowsClockwise className="size-4" />}
              onClick={() => void keychipsQuery.refetch()}
            >
              {texts.sdx.common.refresh}
            </Button>
            {canKeychipEdit ? (
              <Button type="button" variant="primary" size="sm" icon={<Plus className="size-4" />} onClick={() => setAssignOpen(true)}>
                {sT.assignKeychip}
              </Button>
            ) : null}
          </form>

          {keychipsQuery.error ? (
            <Alert
              tone="danger"
              description={keychipsQuery.error instanceof Error ? keychipsQuery.error.message : texts.common.error}
            />
          ) : null}

          <DataTable<SdxKeychipItem>
            rowKey={(r) => r.id}
            dataSource={keychipsQuery.data?.items ?? []}
            columns={keychipColumns}
            loading={keychipsQuery.isLoading}
            emptyText={texts.common.empty}
            serverPagination={
              keychipsQuery.data
                ? {
                    page: kcPage,
                    pageSize: PAGE_SIZE,
                    total: keychipsQuery.data.total,
                    onPageChange: setKcPage,
                  }
                : undefined
            }
          />
        </>
      )}

      <Modal open={assignOpen} onClose={() => setAssignOpen(false)} title={sT.assignKeychip} size="sm">
        <form onSubmit={(e) => void handleAssignKeychip(e)} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-sm">
            keychipId
            <Input
              value={assignKeychipId}
              onChange={(e) => setAssignKeychipId(e.target.value)}
              placeholder="A63E01A0000"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {texts.sdx.adminOps.roles.targetPlaceholder}
            <Input
              value={assignTarget}
              onChange={(e) => setAssignTarget(e.target.value)}
              placeholder={texts.sdx.adminOps.roles.targetPlaceholder}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {texts.sdx.adminOps.audit.reason}
            <Input value={assignReason} onChange={(e) => setAssignReason(e.target.value)} />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setAssignOpen(false)}>
              {texts.common.cancel}
            </Button>
            <Button type="submit" variant="primary" loading={assigning}>
              {texts.common.submit}
            </Button>
          </div>
        </form>
      </Modal>

      <DangerConfirmModal
        open={massKickOpen}
        onClose={() => setMassKickOpen(false)}
        title={sT.massKick}
        action="mass_kick_sessions"
        target={gameFilter || 'all'}
        targetSummary={gameFilter || sT.allGames}
        onConfirm={async (guard) => {
          await sdxAdmin.massKickSessions({ gameId: gameFilter || undefined }, guard)
          toast.add({ title: texts.common.saved, variant: 'success' })
          await qc.invalidateQueries({ queryKey: ['sdx-admin-sessions'] })
        }}
      />

      <DangerConfirmModal
        open={revokeTarget !== null}
        onClose={() => setRevokeTarget(null)}
        title={sT.revokeKeychip}
        action="revoke_keychip"
        target={revokeTarget ? String(revokeTarget.id) : ''}
        targetSummary={revokeTarget ? `${revokeTarget.keychipId} (${revokeTarget.username})` : ''}
        onConfirm={async (guard) => {
          if (!revokeTarget) return
          await sdxAdmin.revokeKeychip(revokeTarget.id, guard)
          toast.add({ title: texts.common.saved, variant: 'success' })
          await qc.invalidateQueries({ queryKey: ['sdx-admin-keychips'] })
        }}
      />
    </div>
  )
}
