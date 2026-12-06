import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowsClockwise } from '@phosphor-icons/react'
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  DangerConfirmModal,
  DataTable,
  Input,
  Modal,
  NumberInput,
  Select,
  SkeletonBox,
  Text,
  Textarea,
} from '@/components/ui'
import type { ColumnDef } from '@/components/ui'
import * as usersApi from '@/features/admin/api/users'
import type { AdminCard, AdminUserDetail } from '@/features/admin/api/users'
import * as sdxAdmin from '@/features/admin/api/sdxAdmin'
import type { SdxAdminUserDetail, SdxSanction } from '@/features/admin/api/sdxAdmin'
import { AdminSection } from '@/features/admin/components/AdminSection'
import { useAppTexts } from '@/content/texts'
import { useAdmin } from '@/hooks/useAdmin'
import { formatDateTime } from '@/lib/datetime'
import { useI18n } from '@/lib/i18n'
import { qk } from '@/lib/query'
import { useToast } from '@/components/ui/toast'

type SdxCardRow = SdxAdminUserDetail['cards'][number]

function formatEpoch(raw: number | undefined | null, loc: 'zh' | 'en'): string {
  if (!raw) return '—'
  return formatDateTime(raw < 1e12 ? raw * 1000 : raw, loc)
}

export function AdminUserDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const auId = Number(id)
  const validId = Number.isFinite(auId) && auId > 0

  const texts = useAppTexts()
  const { locale } = useI18n()
  const loc = locale === 'en' ? 'en' : 'zh'
  const toast = useToast()
  const qc = useQueryClient()
  const { isSdxAdmin, hasPerm } = useAdmin()

  const u = texts.sdx.adminOps.users
  const modT = texts.sdx.adminOps.moderation
  const sdxEnabled = isSdxAdmin && hasPerm('user.read')
  const canBan = isSdxAdmin && hasPerm('user.ban')
  const canDelete = isSdxAdmin && hasPerm('user.delete')
  const canKick = isSdxAdmin && hasPerm('session.kick')
  const canUnbindCard = isSdxAdmin && hasPerm('card.unbind')
  const canLiftSanction = isSdxAdmin && (hasPerm('user.ban') || hasPerm('moderation.review'))

  // Legacy /api/v2/admin/user/{auId} queries for profile editing & v2 fallback
  const legacyUserQuery = useQuery({
    queryKey: qk.adminUserDetail(auId),
    queryFn: () => usersApi.getUserDetail(auId),
    enabled: validId,
    retry: 0,
  })

  const legacyCardsQuery = useQuery({
    queryKey: qk.adminUserCards(auId),
    queryFn: () => usersApi.listUserCards(auId),
    enabled: validId && !sdxEnabled,
    retry: 0,
  })

  // SorutoDX rich admin detail
  const sdxDetailQuery = useQuery({
    queryKey: qk.sdxUserDetail(auId),
    queryFn: () => sdxAdmin.getUserDetail(auId),
    enabled: validId && sdxEnabled,
  })

  const [displayName, setDisplayName] = useState('')
  const [country, setCountry] = useState('')
  const [region, setRegion] = useState('')
  const [profileLocation, setProfileLocation] = useState('')
  const [profileBio, setProfileBio] = useState('')
  const [emailConfirmed, setEmailConfirmed] = useState(false)
  const [optOut, setOptOut] = useState(false)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const legacyUser: AdminUserDetail | undefined = legacyUserQuery.data
  const sdxDetail = sdxDetailQuery.data

  useEffect(() => {
    const src = legacyUser
      ? {
          displayName: legacyUser.displayName,
          country: legacyUser.country,
          region: legacyUser.region,
          profileLocation: legacyUser.profileLocation ?? '',
          profileBio: legacyUser.profileBio ?? '',
          emailConfirmed: legacyUser.emailConfirmed,
          optOutOfLeaderboard: legacyUser.optOutOfLeaderboard,
        }
      : sdxDetail
        ? {
            displayName: sdxDetail.user.displayName,
            country: sdxDetail.user.country,
            region: sdxDetail.user.region,
            profileLocation: sdxDetail.user.profileLocation ?? '',
            profileBio: sdxDetail.user.profileBio ?? '',
            emailConfirmed: sdxDetail.user.emailConfirmed,
            optOutOfLeaderboard: sdxDetail.user.optOutLeaderboard,
          }
        : null
    if (!src) return
    setDisplayName(src.displayName ?? '')
    setCountry(src.country ?? '')
    setRegion(src.region ?? '')
    setProfileLocation(src.profileLocation ?? '')
    setProfileBio(src.profileBio ?? '')
    setEmailConfirmed(!!src.emailConfirmed)
    setOptOut(!!src.optOutOfLeaderboard)
  }, [legacyUser, sdxDetail])

  // Action modal states
  const [banOpen, setBanOpen] = useState(false)
  const [banKind, setBanKind] = useState('account_ban')
  const [banHours, setBanHours] = useState(0)
  const [banReason, setBanReason] = useState('')
  const [banning, setBanning] = useState(false)

  const [unbanOpen, setUnbanOpen] = useState(false)
  const [unbanReason, setUnbanReason] = useState('')
  const [unbanning, setUnbanning] = useState(false)

  const [kickOpen, setKickOpen] = useState(false)
  const [kickIncludeWeb, setKickIncludeWeb] = useState(true)
  const [kickReason, setKickReason] = useState('')
  const [kicking, setKicking] = useState(false)

  const [deleteOpen, setDeleteOpen] = useState(false)

  const [unbindTarget, setUnbindTarget] = useState<number | null>(null)
  const [unbindReason, setUnbindReason] = useState('')
  const [unbinding, setUnbinding] = useState(false)

  if (!validId) {
    return <Alert tone="danger" description={texts.admin.invalidUser} />
  }

  async function refreshAll() {
    await Promise.all([
      qc.invalidateQueries({ queryKey: qk.adminUserDetail(auId) }),
      sdxEnabled ? qc.invalidateQueries({ queryKey: qk.sdxUserDetail(auId) }) : Promise.resolve(),
      !sdxEnabled ? qc.invalidateQueries({ queryKey: qk.adminUserCards(auId) }) : Promise.resolve(),
    ])
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setErr(null)
    try {
      await usersApi.updateUser(auId, {
        displayName,
        country,
        region,
        profileLocation,
        profileBio,
        emailConfirmed,
        optOutOfLeaderboard: optOut,
      })
      toast.add({ title: texts.common.saved, variant: 'success' })
      await refreshAll()
    } catch (error) {
      setErr(error instanceof Error ? error.message : texts.common.error)
    } finally {
      setSaving(false)
    }
  }

  async function submitBan(e: React.FormEvent) {
    e.preventDefault()
    setBanning(true)
    setErr(null)
    try {
      await sdxAdmin.banUser(auId, {
        kind: banKind,
        reason: banReason.trim() || 'admin action',
        permanent: banHours <= 0,
        durationHours: banHours > 0 ? banHours : undefined,
      })
      toast.add({ title: texts.common.saved, variant: 'success' })
      setBanOpen(false)
      setBanReason('')
      setBanHours(0)
      await refreshAll()
    } catch (error) {
      setErr(error instanceof Error ? error.message : texts.common.error)
    } finally {
      setBanning(false)
    }
  }

  async function submitUnban(e: React.FormEvent) {
    e.preventDefault()
    setUnbanning(true)
    setErr(null)
    try {
      await sdxAdmin.unbanUser(auId, { reason: unbanReason.trim() || 'ban lifted' })
      toast.add({ title: texts.common.saved, variant: 'success' })
      setUnbanOpen(false)
      setUnbanReason('')
      await refreshAll()
    } catch (error) {
      setErr(error instanceof Error ? error.message : texts.common.error)
    } finally {
      setUnbanning(false)
    }
  }

  async function submitKick(e: React.FormEvent) {
    e.preventDefault()
    setKicking(true)
    setErr(null)
    try {
      await sdxAdmin.kickUser(auId, {
        includeWeb: kickIncludeWeb,
        reason: kickReason.trim() || 'admin kick',
      })
      toast.add({ title: texts.common.saved, variant: 'success' })
      setKickOpen(false)
      setKickReason('')
      await refreshAll()
    } catch (error) {
      setErr(error instanceof Error ? error.message : texts.common.error)
    } finally {
      setKicking(false)
    }
  }

  async function toggleCardBan(cardId: number, rankingBanned: boolean) {
    setErr(null)
    try {
      if (sdxEnabled && canBan) {
        await sdxAdmin.banCardRanking(cardId, { rankingBanned, reason: 'admin toggle' })
      } else {
        await usersApi.updateCardBan(cardId, rankingBanned)
      }
      toast.add({ title: texts.common.saved, variant: 'success' })
      await refreshAll()
    } catch (error) {
      setErr(error instanceof Error ? error.message : texts.common.error)
    }
  }

  async function confirmUnbindCard(e: React.FormEvent) {
    e.preventDefault()
    if (!unbindTarget) return
    setUnbinding(true)
    setErr(null)
    try {
      await sdxAdmin.unbindCard(unbindTarget, unbindReason.trim() || 'admin unbind')
      toast.add({ title: texts.common.saved, variant: 'success' })
      setUnbindTarget(null)
      setUnbindReason('')
      await refreshAll()
    } catch (error) {
      setErr(error instanceof Error ? error.message : texts.common.error)
    } finally {
      setUnbinding(false)
    }
  }

  async function handleLiftSanction(sanctionId: number) {
    setErr(null)
    try {
      await sdxAdmin.liftSanction(sanctionId)
      toast.add({ title: texts.common.saved, variant: 'success' })
      await refreshAll()
    } catch (error) {
      setErr(error instanceof Error ? error.message : texts.common.error)
    }
  }

  async function handleKickSession(token: string) {
    setErr(null)
    try {
      await sdxAdmin.kickSession(token)
      toast.add({ title: texts.common.saved, variant: 'success' })
      await refreshAll()
    } catch (error) {
      setErr(error instanceof Error ? error.message : texts.common.error)
    }
  }

  const loading = sdxEnabled ? sdxDetailQuery.isLoading : legacyUserQuery.isLoading
  const headlineUser = sdxDetail?.user ?? legacyUser
  const emailValue = sdxDetail?.user.email ?? legacyUser?.email

  if (loading && !headlineUser) {
    return (
      <div className="flex flex-col gap-4">
        <SkeletonBox className="h-12" />
        <SkeletonBox className="h-56" />
      </div>
    )
  }

  const legacyCards: AdminCard[] = legacyCardsQuery.data ?? []

  const sdxCardColumns: ColumnDef<SdxCardRow>[] = [
    { title: texts.common.id, dataIndex: 'id', key: 'id', width: 72, fixed: 'left' },
    {
      title: 'extId',
      key: 'extId',
      render: (_, c) => <span className="font-mono text-xs tabular-nums">{c.extId}</span>,
    },
    {
      title: 'LUID',
      key: 'luid',
      render: (_, c) => (
        <Link to={`/admin/cards?q=${encodeURIComponent(c.luid)}`} className="font-mono text-xs text-app-brand hover:underline">
          {c.luid}
        </Link>
      ),
    },
    {
      title: texts.sdx.adminOps.cards.statusLabel,
      key: 'status',
      render: (_, c) => (
        <div className="flex flex-wrap items-center gap-1">
          <Badge tone="neutral">{c.status}</Badge>
          {c.isGhost ? <Badge tone="warning">ghost</Badge> : null}
        </div>
      ),
    },
    {
      title: texts.admin.rankingBanned,
      key: 'rankingBanned',
      render: (_, c) => (
        <Badge tone={c.rankingBanned ? 'danger' : 'success'}>
          {c.rankingBanned ? texts.common.yes : texts.common.no}
        </Badge>
      ),
    },
    {
      title: texts.common.time,
      key: 'accessTime',
      render: (_, c) => <span className="text-xs text-app-subtle">{formatDateTime(c.accessTime, loc)}</span>,
    },
    {
      title: '',
      key: 'action',
      align: 'end',
      render: (_, c) => (
        <div className="flex flex-wrap justify-end gap-1">
          <Button
            size="sm"
            danger={!c.rankingBanned}
            variant={c.rankingBanned ? 'outline' : 'danger-outline'}
            onClick={() => void toggleCardBan(c.id, !c.rankingBanned)}
          >
            {c.rankingBanned ? texts.admin.unbanRanking : texts.admin.banRanking}
          </Button>
          {canUnbindCard ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setUnbindTarget(c.id)
                setUnbindReason('')
              }}
            >
              {texts.sdx.adminOps.cards.unbind}
            </Button>
          ) : null}
        </div>
      ),
    },
  ]

  const legacyCardColumns: ColumnDef<AdminCard>[] = [
    { title: texts.common.id, dataIndex: 'id', key: 'id', width: 72, fixed: 'left' },
    { title: 'extId', dataIndex: 'extId', key: 'extId' },
    { title: 'LUID', key: 'luid', render: (_, c) => <span className="font-mono text-xs">{c.luid}</span> },
    {
      title: texts.admin.rankingBanned,
      key: 'rankingBanned',
      render: (_, c) => (c.rankingBanned ? texts.common.yes : texts.common.no),
    },
    {
      title: '',
      key: 'action',
      align: 'end',
      render: (_, c) => (
        <Button
          size="sm"
          danger={!c.rankingBanned}
          variant={c.rankingBanned ? 'outline' : 'danger-outline'}
          onClick={() => void toggleCardBan(c.id, !c.rankingBanned)}
        >
          {c.rankingBanned ? texts.admin.unbanRanking : texts.admin.banRanking}
        </Button>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/admin/users">
            <Button size="sm" variant="outline" icon={<ArrowLeft className="size-3.5" />}>
              {texts.admin.backToList}
            </Button>
          </Link>
          {sdxDetail?.role ? <Badge tone="accent">{sdxDetail.role}</Badge> : null}
          {sdxDetail ? (
            sdxDetail.user.banned ? (
              <Badge tone="danger" dot>{u.banned}{sdxDetail.user.banReason ? `: ${sdxDetail.user.banReason}` : ''}</Badge>
            ) : (
              <Badge tone="success" dot>{u.normal}</Badge>
            )
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            icon={<ArrowsClockwise className="size-3.5" />}
            onClick={() => void refreshAll()}
          >
            {texts.sdx.common.refresh}
          </Button>
          {canKick ? (
            <Button size="sm" variant="outline" onClick={() => setKickOpen(true)}>
              {u.kickSessions}
            </Button>
          ) : null}
          {canBan ? (
            <>
              <Button size="sm" danger onClick={() => setBanOpen(true)}>
                {u.banUser}
              </Button>
              {sdxDetail?.user.banned ? (
                <Button size="sm" variant="outline" onClick={() => setUnbanOpen(true)}>
                  {u.unbanUser}
                </Button>
              ) : null}
            </>
          ) : null}
          {canDelete ? (
            <Button size="sm" variant="danger-outline" onClick={() => setDeleteOpen(true)}>
              {u.softDelete}
            </Button>
          ) : null}
        </div>
      </div>

      {err ? <Alert tone="danger" description={err} /> : null}
      {sdxDetailQuery.error ? (
        <Alert
          tone="danger"
          description={sdxDetailQuery.error instanceof Error ? sdxDetailQuery.error.message : texts.common.error}
        />
      ) : null}

      {headlineUser ? (
        <div className="border-app-line bg-app-base grid gap-3 rounded-xl border p-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="text-app-subtle">{texts.authPages.username}</div>
            <div className="text-app-strong mt-0.5 text-sm font-medium">{headlineUser.username}</div>
          </div>
          <div>
            <div className="text-app-subtle">{texts.admin.email}</div>
            <div className="text-app-default mt-0.5 text-sm">{emailValue || '—'}</div>
          </div>
          <div>
            <div className="text-app-subtle">{texts.homePage.lastLogin}</div>
            <div className="text-app-default mt-0.5 font-mono tabular-nums">{formatEpoch(headlineUser.lastLogin, loc)}</div>
          </div>
          <div>
            <div className="text-app-subtle">regTime</div>
            <div className="text-app-default mt-0.5 font-mono tabular-nums">{formatEpoch(headlineUser.regTime, loc)}</div>
          </div>
        </div>
      ) : null}

      <AdminSection title={texts.admin.editUser(auId)}>
        <form onSubmit={(e) => void saveProfile(e)} className="flex max-w-2xl flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm">
              {texts.admin.displayName}
              <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              {texts.admin.place}
              <Input value={profileLocation} onChange={(e) => setProfileLocation(e.target.value)} />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              {texts.admin.country}
              <Input maxLength={3} value={country} onChange={(e) => setCountry(e.target.value)} />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              {texts.admin.region}
              <Input maxLength={2} value={region} onChange={(e) => setRegion(e.target.value)} />
            </label>
          </div>
          <label className="flex flex-col gap-1 text-sm">
            {texts.admin.bio}
            <Textarea rows={3} value={profileBio} onChange={(e) => setProfileBio(e.target.value)} />
          </label>
          <div className="flex flex-wrap gap-4">
            <Checkbox checked={emailConfirmed} onChange={setEmailConfirmed} className="text-sm">
              {texts.admin.emailVerified}
            </Checkbox>
            <Checkbox checked={optOut} onChange={setOptOut} className="text-sm">
              {texts.admin.rankingDisabled}
            </Checkbox>
          </div>
          <Text className="text-xs text-app-subtle">{texts.admin.emailReadonly(emailValue)}</Text>
          <div>
            <Button type="submit" variant="primary" loading={saving}>
              {texts.common.save}
            </Button>
          </div>
        </form>
      </AdminSection>

      <AdminSection title={texts.nav.cards}>
        {sdxDetail ? (
          <DataTable<SdxCardRow>
            rowKey={(c) => c.id}
            dataSource={sdxDetail.cards}
            columns={sdxCardColumns}
            emptyText={texts.common.empty}
          />
        ) : (
          <DataTable<AdminCard>
            rowKey={(c) => c.id}
            dataSource={legacyCards}
            columns={legacyCardColumns}
            emptyText={texts.common.empty}
          />
        )}
      </AdminSection>

      {sdxDetail ? (
        <>
          <AdminSection title={u.sanctionsHistory}>
            <DataTable<SdxSanction>
              rowKey={(s) => s.id}
              dataSource={sdxDetail.sanctions}
              emptyText={texts.common.empty}
              columns={[
                { title: texts.common.id, dataIndex: 'id', key: 'id', width: 72 },
                { title: u.sanctionKind, key: 'kind', render: (_, s) => <Badge tone="neutral">{s.kind}</Badge> },
                { title: u.banReason, dataIndex: 'reason', key: 'reason' },
                {
                  title: texts.admin.downloadOrder.status,
                  key: 'active',
                  render: (_, s) =>
                    s.active ? (
                      <Badge tone="danger" dot>active</Badge>
                    ) : s.expired ? (
                      <Badge tone="neutral">expired</Badge>
                    ) : (
                      <Badge tone="success">revoked</Badge>
                    ),
                },
                {
                  title: texts.common.time,
                  key: 'createdAt',
                  render: (_, s) => (
                    <span className="text-xs text-app-subtle tabular-nums">{formatDateTime(s.createdAt, loc)}</span>
                  ),
                },
                {
                  title: '',
                  key: 'action',
                  align: 'end',
                  render: (_, s) =>
                    s.active && canLiftSanction ? (
                      <Button size="sm" variant="outline" onClick={() => void handleLiftSanction(s.id)}>
                        {modT.lift}
                      </Button>
                    ) : null,
                },
              ]}
            />
          </AdminSection>

          <AdminSection title={u.sessionsTitle}>
            <DataTable<SdxAdminUserDetail['onlineSessions'][number]>
              rowKey={(s) => s.token}
              dataSource={sdxDetail.onlineSessions}
              emptyText={texts.common.empty}
              columns={[
                {
                  title: texts.admin.downloadOrder.game,
                  key: 'gameId',
                  render: (_, s) => <Badge tone="accent">{s.gameId}</Badge>,
                },
                {
                  title: 'token',
                  key: 'token',
                  render: (_, s) => <span className="font-mono text-xs">{s.token}</span>,
                },
                {
                  title: texts.common.time,
                  key: 'lastUse',
                  render: (_, s) => <span className="text-xs text-app-subtle tabular-nums">{formatDateTime(s.lastUse, loc)}</span>,
                },
                {
                  title: '',
                  key: 'action',
                  align: 'end',
                  render: (_, s) =>
                    canKick ? (
                      <Button size="sm" danger onClick={() => void handleKickSession(s.token)}>
                        {texts.sdx.adminOps.sessions.kick}
                      </Button>
                    ) : null,
                },
              ]}
            />
          </AdminSection>

          <div className="grid gap-4 lg:grid-cols-2">
            <AdminSection title={u.keychipsTitle}>
              <DataTable<SdxAdminUserDetail['keychips'][number]>
                rowKey={(k) => k.id}
                dataSource={sdxDetail.keychips}
                emptyText={texts.common.empty}
                columns={[
                  { title: texts.common.id, dataIndex: 'id', key: 'id', width: 72 },
                  {
                    title: 'keychipId',
                    key: 'keychipId',
                    render: (_, k) => <span className="font-mono text-xs">{k.keychipId}</span>,
                  },
                ]}
              />
            </AdminSection>

            <AdminSection title={u.arcadesTitle}>
              <DataTable<SdxAdminUserDetail['arcades'][number]>
                rowKey={(a) => a.arcadeId}
                dataSource={sdxDetail.arcades}
                emptyText={texts.common.empty}
                columns={[
                  {
                    title: texts.common.name,
                    key: 'name',
                    render: (_, a) => (
                      <Link to={`/arcade/${a.arcadeId}`} className="text-app-brand hover:underline">
                        {a.name}
                      </Link>
                    ),
                  },
                  {
                    title: texts.sdx.adminOps.roleLabel,
                    key: 'role',
                    render: (_, a) => <Badge tone="neutral">{a.role}</Badge>,
                  },
                ]}
              />
            </AdminSection>
          </div>

          <AdminSection title={u.gameOverviewsTitle}>
            {Object.keys(sdxDetail.games ?? {}).length === 0 ? (
              <Text className="text-xs text-app-subtle">{texts.homePage.noGameData}</Text>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {Object.entries(sdxDetail.games).map(([gameKey, info]) => (
                  <div key={gameKey} className="border-app-line bg-app-recessed/40 rounded-lg border p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <Badge tone="accent">{gameKey}</Badge>
                    </div>
                    <pre className="text-app-default max-h-48 overflow-auto font-mono text-xs">
                      {JSON.stringify(info, null, 2)}
                    </pre>
                  </div>
                ))}
              </div>
            )}
          </AdminSection>
        </>
      ) : null}

      <Modal open={banOpen} onClose={() => setBanOpen(false)} title={u.banUser} size="sm">
        <form onSubmit={(e) => void submitBan(e)} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-sm">
            {u.sanctionKind}
            <Select
              value={banKind}
              onChange={(v) => setBanKind(v)}
              options={[
                { value: 'account_ban', label: 'account_ban' },
                { value: 'warn', label: 'warn' },
                { value: 'upload_ban', label: 'upload_ban' },
                { value: 'forced_rename', label: 'forced_rename' },
              ]}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {u.durationHours}
            <NumberInput min={0} value={banHours} onValueChange={(v) => setBanHours(v ?? 0)} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {u.banReason}
            <Textarea rows={2} value={banReason} onChange={(e) => setBanReason(e.target.value)} />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setBanOpen(false)}>
              {texts.common.cancel}
            </Button>
            <Button type="submit" danger loading={banning}>
              {texts.common.submit}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={unbanOpen} onClose={() => setUnbanOpen(false)} title={u.unbanUser} size="sm">
        <form onSubmit={(e) => void submitUnban(e)} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-sm">
            {u.banReason}
            <Textarea rows={2} value={unbanReason} onChange={(e) => setUnbanReason(e.target.value)} />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setUnbanOpen(false)}>
              {texts.common.cancel}
            </Button>
            <Button type="submit" variant="primary" loading={unbanning}>
              {texts.common.submit}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={kickOpen} onClose={() => setKickOpen(false)} title={u.kickSessions} size="sm">
        <form onSubmit={(e) => void submitKick(e)} className="flex flex-col gap-3">
          <Checkbox checked={kickIncludeWeb} onChange={setKickIncludeWeb} className="text-sm">
            {u.includeWeb}
          </Checkbox>
          <label className="flex flex-col gap-1 text-sm">
            {u.banReason}
            <Input value={kickReason} onChange={(e) => setKickReason(e.target.value)} />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setKickOpen(false)}>
              {texts.common.cancel}
            </Button>
            <Button type="submit" variant="primary" loading={kicking}>
              {texts.common.submit}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={unbindTarget !== null}
        onClose={() => setUnbindTarget(null)}
        title={texts.sdx.adminOps.cards.unbind}
        size="sm"
      >
        <form onSubmit={(e) => void confirmUnbindCard(e)} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-sm">
            {u.banReason}
            <Input value={unbindReason} onChange={(e) => setUnbindReason(e.target.value)} />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setUnbindTarget(null)}>
              {texts.common.cancel}
            </Button>
            <Button type="submit" danger loading={unbinding}>
              {texts.sdx.adminOps.cards.unbind}
            </Button>
          </div>
        </form>
      </Modal>

      <DangerConfirmModal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title={u.softDelete}
        action="delete_user"
        target={String(auId)}
        targetSummary={headlineUser?.username ?? String(auId)}
        onConfirm={async (guard) => {
          await sdxAdmin.softDeleteUser(auId, guard)
          toast.add({ title: texts.common.saved, variant: 'success' })
          await qc.invalidateQueries({ queryKey: ['sdx-admin-users'] })
          navigate('/admin/users')
        }}
      />
    </div>
  )
}
