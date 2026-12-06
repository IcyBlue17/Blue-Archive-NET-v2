import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowSquareOut,
  Buildings,
  Copy,
  DesktopTower,
  PencilSimple,
  Plus,
  Trash,
  UserPlus,
} from '@phosphor-icons/react'
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Input,
  Modal,
  NumberInput,
  PageHeader,
  ResponsiveTable,
  SectionCard,
  Select,
  SkeletonBox,
  Switch,
  Tabs,
  useToast,
} from '@/components/ui'
import * as sdxPlace from '@/api/sdxPlace'
import type {
  ArcadeWritePayload,
  MachineWritePayload,
  SdxArcade,
  SdxArcadeMember,
  SdxMachine,
} from '@/api/sdxPlace'
import * as userApi from '@/api/user'
import { useAppTexts } from '@/content/texts'
import { useI18n } from '@/lib/i18n'
import { formatDateTimeMaybe } from '@/lib/format'
import { qk } from '@/lib/query'

function hasUnsafePowerOnChars(s: string) {
  return /[&=\r\n\0]/.test(s)
}

function ArcadeFormFields({
  draft,
  onChange,
  regionsData,
  showRegionOverrides = false,
}: {
  draft: ArcadeWritePayload
  onChange: (next: ArcadeWritePayload) => void
  regionsData?: sdxPlace.AllNetRegionsResp
  showRegionOverrides?: boolean
}) {
  const texts = useAppTexts()
  const t = texts.sdx.arcades

  const countryOpts = useMemo(
    () =>
      (regionsData?.countries ?? [{ code: 'JPN', name: 'Japan' }]).map((c) => ({
        value: c.code,
        label: `${c.code} · ${c.name}`,
      })),
    [regionsData],
  )

  const regionOpts = useMemo(() => {
    const regionList = regionsData?.regions?.[draft.country ?? 'JPN'] ?? []
    return regionList.map((r) => ({
      value: r.id,
      label: `${r.id}. ${r.name}`,
    }))
  }, [regionsData, draft.country])

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="flex flex-col gap-1">
        <span className="text-app-subtle text-xs font-medium">{t.name} *</span>
        <Input
          value={draft.name}
          maxLength={128}
          invalid={hasUnsafePowerOnChars(draft.name)}
          onChange={(e) => onChange({ ...draft, name: e.target.value })}
        />
        <span className="text-app-muted text-[11px]">{t.powerOnSafeHint}</span>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-app-subtle text-xs font-medium">{t.nickname}</span>
        <Input
          value={draft.nickname ?? ''}
          maxLength={128}
          invalid={hasUnsafePowerOnChars(draft.nickname ?? '')}
          onChange={(e) => onChange({ ...draft, nickname: e.target.value })}
        />
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-app-subtle text-xs font-medium">{t.country}</span>
        <Select
          options={countryOpts}
          value={draft.country || 'JPN'}
          searchable
          onChange={(val) => onChange({ ...draft, country: String(val) })}
        />
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-app-subtle text-xs font-medium">{t.region}</span>
        {regionOpts.length > 0 ? (
          <Select
            options={regionOpts}
            value={draft.regionId ?? 1}
            searchable
            onChange={(val) => onChange({ ...draft, regionId: Number(val) })}
          />
        ) : (
          <NumberInput
            min={1}
            value={draft.regionId ?? 1}
            onValueChange={(v) => onChange({ ...draft, regionId: v ?? 1 })}
          />
        )}
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-app-subtle text-xs font-medium">{t.timezone}</span>
        <Input
          value={draft.timezone ?? '+0900'}
          className="font-mono"
          onChange={(e) => onChange({ ...draft, timezone: e.target.value })}
          placeholder="+0900"
        />
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-app-subtle text-xs font-medium">{t.ip}</span>
        <Input
          value={draft.ip ?? ''}
          className="font-mono"
          onChange={(e) => onChange({ ...draft, ip: e.target.value })}
          placeholder="203.0.113.10"
        />
      </label>

      {showRegionOverrides ? (
        <>
          <label className="flex flex-col gap-1">
            <span className="text-app-subtle text-xs font-medium">{t.regionName0}</span>
            <Input
              value={draft.regionName0 ?? ''}
              onChange={(e) => onChange({ ...draft, regionName0: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-app-subtle text-xs font-medium">{t.regionName1}</span>
            <Input
              value={draft.regionName1 ?? ''}
              onChange={(e) => onChange({ ...draft, regionName1: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-app-subtle text-xs font-medium">{t.regionName2}</span>
            <Input
              value={draft.regionName2 ?? ''}
              onChange={(e) => onChange({ ...draft, regionName2: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-app-subtle text-xs font-medium">{t.regionName3}</span>
            <Input
              value={draft.regionName3 ?? ''}
              onChange={(e) => onChange({ ...draft, regionName3: e.target.value })}
            />
          </label>
        </>
      ) : null}
    </div>
  )
}

function ArcadeDetailView({
  arcadeId,
  regionsData,
}: {
  arcadeId: number
  regionsData?: sdxPlace.AllNetRegionsResp
}) {
  const { locale } = useI18n()
  const loc = locale === 'en' ? 'en' : 'zh'
  const texts = useAppTexts()
  const t = texts.sdx.arcades
  const toast = useToast()
  const nav = useNavigate()
  const qc = useQueryClient()

  const [tab, setTab] = useState<'machines' | 'members' | 'settings'>('machines')
  const [form, setForm] = useState<ArcadeWritePayload>({ name: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  // Add / Edit machine modal
  const [addMachOpen, setAddMachOpen] = useState(false)
  const [machDraft, setMachDraft] = useState<MachineWritePayload>({
    serial: '',
    gameId: '',
    board: '',
    memo: '',
    otaEnable: true,
    enabled: true,
  })
  const [editMachine, setEditMachine] = useState<SdxMachine | null>(null)

  // Member add state
  const [memberUsername, setMemberUsername] = useState('')
  const [memberRole, setMemberRole] = useState<'owner' | 'manager' | 'viewer'>('manager')

  const detailQuery = useQuery<SdxArcade>({
    queryKey: qk.arcadeDetail(arcadeId),
    queryFn: () => sdxPlace.getArcade(arcadeId),
  })
  const myKeychipsQuery = useQuery({
    queryKey: qk.keychips,
    queryFn: () => userApi.listKeychips(),
  })

  const arcade = detailQuery.data ?? null

  useEffect(() => {
    if (!arcade) return
    setForm({
      name: arcade.name,
      nickname: arcade.nickname ?? '',
      country: arcade.country || 'JPN',
      regionId: arcade.regionId || 1,
      regionName0: arcade.regionName0 ?? '',
      regionName1: arcade.regionName1 ?? '',
      regionName2: arcade.regionName2 ?? '',
      regionName3: arcade.regionName3 ?? '',
      timezone: arcade.timezone || '+0900',
      ip: arcade.ip ?? '',
    })
  }, [arcade])

  const isOwner = arcade?.role === 'owner' || !!arcade?.isAdminAccess
  const canEditShop = isOwner || arcade?.role === 'manager'

  async function refreshAll() {
    await Promise.all([
      qc.invalidateQueries({ queryKey: qk.arcadeDetail(arcadeId) }),
      qc.invalidateQueries({ queryKey: qk.myArcades }),
    ])
  }

  async function saveSettings() {
    setErr(null)
    setBusy(true)
    try {
      await sdxPlace.updateArcade(arcadeId, form)
      await refreshAll()
      toast.add({ title: texts.common.saved, variant: 'success' })
    } catch (e) {
      setErr(e instanceof Error ? e.message : texts.common.failed)
    } finally {
      setBusy(false)
    }
  }

  async function handleDeleteArcade() {
    if (!window.confirm(t.deleteConfirm)) return
    setBusy(true)
    try {
      await sdxPlace.deleteArcade(arcadeId)
      await qc.invalidateQueries({ queryKey: qk.myArcades })
      toast.add({ title: texts.common.saved, variant: 'success' })
      nav('/arcades')
    } catch (e) {
      toast.add({
        title: texts.common.failed,
        description: e instanceof Error ? e.message : undefined,
        variant: 'error',
      })
    } finally {
      setBusy(false)
    }
  }

  async function submitAddMachine() {
    setBusy(true)
    setErr(null)
    try {
      await sdxPlace.registerArcadeMachine(arcadeId, machDraft)
      setAddMachOpen(false)
      setMachDraft({ serial: '', gameId: '', board: '', memo: '', otaEnable: true, enabled: true })
      await refreshAll()
      toast.add({ title: texts.common.saved, variant: 'success' })
    } catch (e) {
      setErr(e instanceof Error ? e.message : texts.common.failed)
    } finally {
      setBusy(false)
    }
  }

  async function submitEditMachine() {
    if (!editMachine) return
    setBusy(true)
    setErr(null)
    try {
      await sdxPlace.updateArcadeMachine(arcadeId, editMachine.id, {
        gameId: editMachine.gameId ?? '',
        board: editMachine.board ?? '',
        memo: editMachine.memo ?? '',
        otaEnable: editMachine.otaEnable,
        enabled: editMachine.enabled,
      })
      setEditMachine(null)
      await refreshAll()
      toast.add({ title: texts.common.saved, variant: 'success' })
    } catch (e) {
      setErr(e instanceof Error ? e.message : texts.common.failed)
    } finally {
      setBusy(false)
    }
  }

  async function removeMachine(mid: number) {
    setBusy(true)
    try {
      await sdxPlace.deleteArcadeMachine(arcadeId, mid)
      await refreshAll()
      toast.add({ title: texts.common.saved, variant: 'success' })
    } catch (e) {
      toast.add({
        title: texts.common.failed,
        description: e instanceof Error ? e.message : undefined,
        variant: 'error',
      })
    } finally {
      setBusy(false)
    }
  }

  async function submitAddMember() {
    if (!memberUsername.trim()) return
    setBusy(true)
    setErr(null)
    try {
      await sdxPlace.setArcadeMember(arcadeId, {
        username: memberUsername.trim(),
        role: memberRole,
      })
      setMemberUsername('')
      await refreshAll()
      toast.add({ title: texts.common.saved, variant: 'success' })
    } catch (e) {
      setErr(e instanceof Error ? e.message : texts.common.failed)
    } finally {
      setBusy(false)
    }
  }

  async function removeMember(auId: number) {
    setBusy(true)
    try {
      await sdxPlace.removeArcadeMember(arcadeId, auId)
      await refreshAll()
      toast.add({ title: texts.common.saved, variant: 'success' })
    } catch (e) {
      toast.add({
        title: texts.common.failed,
        description: e instanceof Error ? e.message : undefined,
        variant: 'error',
      })
    } finally {
      setBusy(false)
    }
  }

  if (detailQuery.isPending && !arcade) {
    return (
      <div className="space-y-4">
        <SkeletonBox className="h-10 w-56 rounded-lg" />
        <SkeletonBox className="h-64 w-full rounded-xl" />
      </div>
    )
  }

  if (detailQuery.error || !arcade) {
    return (
      <div className="space-y-4">
        <Link to="/arcades">
          <Button size="sm" icon={<ArrowLeft className="size-3.5" />}>
            {t.backToList}
          </Button>
        </Link>
        <Alert
          tone="danger"
          description={detailQuery.error instanceof Error ? detailQuery.error.message : texts.common.error}
        />
      </div>
    )
  }

  const publicUrl = `${window.location.origin}/arcade/${arcade.id}`
  const machines = arcade.machines ?? []
  const members = arcade.members ?? []
  const keychipOpts = (myKeychipsQuery.data ?? []).map((k) => ({ value: k, label: k }))

  return (
    <div className="space-y-6">
      <PageHeader
        title={arcade.name}
        subtitle={
          <span className="inline-flex flex-wrap items-center gap-2 text-xs">
            <span className="font-mono">Place ID: {arcade.placeId}</span>
            <span>·</span>
            <span>{arcade.country}</span>
            <span>·</span>
            <span className="font-mono">Region {arcade.regionId}</span>
            <span>·</span>
            <span className="font-mono">{arcade.timezone}</span>
          </span>
        }
        crumbs={[
          { label: texts.nav.home, href: '/home' },
          { label: t.title, href: '/arcades' },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/arcades">
              <Button size="sm" icon={<ArrowLeft className="size-3.5" />}>
                {t.backToList}
              </Button>
            </Link>
            <Button
              size="sm"
              icon={<Copy className="size-3.5" />}
              onClick={() => {
                void navigator.clipboard.writeText(publicUrl)
                toast.add({ title: texts.common.saved, variant: 'success' })
              }}
            >
              {t.copyPublicLink}
            </Button>
            <Link to={`/arcade/${arcade.id}`} target="_blank">
              <Button size="sm" variant="secondary" icon={<ArrowSquareOut className="size-3.5" />}>
                {t.publicLink}
              </Button>
            </Link>
          </div>
        }
      />

      <Tabs
        activeKey={tab}
        onChange={(k) => setTab(k as typeof tab)}
        items={[
          {
            key: 'machines',
            label: t.machinesTab,
            badge: <Badge tone="neutral">{machines.length}</Badge>,
          },
          {
            key: 'members',
            label: t.membersTab,
            badge: <Badge tone="neutral">{members.length}</Badge>,
          },
          { key: 'settings', label: t.settingsTab },
        ]}
      />

      {err ? <Alert tone="danger" description={err} /> : null}

      {tab === 'machines' ? (
        <SectionCard
          title={t.machinesTab}
          padding="none"
          extra={
            isOwner ? (
              <Button
                size="xs"
                variant="primary"
                icon={<Plus className="size-3.5" />}
                onClick={() => setAddMachOpen(true)}
              >
                {t.addMachine}
              </Button>
            ) : null
          }
        >
          <ResponsiveTable<SdxMachine>
            className="border-0 rounded-none"
            rowKey={(m) => m.id}
            dataSource={machines}
            emptyText={t.noMachines}
            columns={[
              {
                title: 'ALL.Net ID',
                dataIndex: 'id',
                key: 'id',
                render: (v) => <span className="font-mono text-xs tabular-nums">#{String(v)}</span>,
              },
              {
                title: t.serial,
                dataIndex: 'serial',
                key: 'serial',
                render: (v) => <span className="font-mono text-xs tabular-nums">{String(v)}</span>,
              },
              {
                title: t.gameId,
                key: 'game',
                render: (_, m) => (
                  <span className="font-mono text-xs">
                    {m.gameId || m.lastGame || '—'}
                    {m.lastVer ? ` (${m.lastVer})` : ''}
                  </span>
                ),
              },
              {
                title: texts.linkCard.status,
                key: 'status',
                render: (_, m) => (
                  <div className="flex flex-wrap gap-1">
                    <Badge tone={m.online ? 'success' : 'neutral'} dot>
                      {m.online ? t.online : t.offline}
                    </Badge>
                    {!m.enabled ? <Badge tone="danger">OFF</Badge> : null}
                    {m.otaEnable ? <Badge tone="accent">OTA</Badge> : null}
                  </div>
                ),
              },
              {
                title: t.lastSeen,
                key: 'lastSeen',
                render: (_, m) => (
                  <span className="font-mono text-xs tabular-nums">
                    {m.lastSeen ? formatDateTimeMaybe(m.lastSeen, loc) : '—'}
                  </span>
                ),
              },
              { title: t.memo, dataIndex: 'memo', key: 'memo' },
              {
                title: '',
                key: 'act',
                align: 'end',
                render: (_, m) =>
                  canEditShop ? (
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        size="xs"
                        icon={<PencilSimple className="size-3.5" />}
                        onClick={() => setEditMachine({ ...m })}
                      >
                        {texts.common.edit}
                      </Button>
                      {isOwner ? (
                        <Button
                          size="xs"
                          danger
                          icon={<Trash className="size-3.5" />}
                          onClick={() => void removeMachine(m.id)}
                        />
                      ) : null}
                    </div>
                  ) : null,
              },
            ]}
          />
        </SectionCard>
      ) : null}

      {tab === 'members' ? (
        <div className="space-y-4">
          {isOwner ? (
            <SectionCard title={t.addMember}>
              <div className="flex max-w-2xl flex-wrap items-end gap-3">
                <label className="flex min-w-44 flex-1 flex-col gap-1">
                  <span className="text-app-subtle text-xs font-medium">{t.memberUsername}</span>
                  <Input
                    value={memberUsername}
                    onChange={(e) => setMemberUsername(e.target.value)}
                    placeholder="username"
                  />
                </label>
                <label className="flex w-36 flex-col gap-1">
                  <span className="text-app-subtle text-xs font-medium">{t.memberRole}</span>
                  <Select
                    value={memberRole}
                    options={[
                      { value: 'owner', label: 'owner' },
                      { value: 'manager', label: 'manager' },
                      { value: 'viewer', label: 'viewer' },
                    ]}
                    onChange={(v) => setMemberRole(v as 'owner' | 'manager' | 'viewer')}
                  />
                </label>
                <Button
                  variant="primary"
                  loading={busy}
                  disabled={!memberUsername.trim()}
                  icon={<UserPlus className="size-4" />}
                  onClick={() => void submitAddMember()}
                >
                  {texts.common.save}
                </Button>
              </div>
            </SectionCard>
          ) : null}

          <SectionCard title={t.membersTab} padding="none">
            <ResponsiveTable<SdxArcadeMember>
              className="border-0 rounded-none"
              rowKey={(m) => m.auId}
              dataSource={members}
              columns={[
                {
                  title: 'auId',
                  dataIndex: 'auId',
                  key: 'auId',
                  render: (v) => <span className="font-mono text-xs tabular-nums">#{String(v)}</span>,
                },
                {
                  title: t.memberUsername,
                  key: 'username',
                  render: (_, m) => (
                    <span className="font-medium">
                      {m.displayName ? `${m.displayName} (@${m.username})` : m.username}
                    </span>
                  ),
                },
                {
                  title: t.memberRole,
                  dataIndex: 'role',
                  key: 'role',
                  render: (v) => (
                    <Badge tone={v === 'owner' ? 'accent' : v === 'manager' ? 'success' : 'neutral'}>
                      {String(v)}
                    </Badge>
                  ),
                },
                {
                  title: '',
                  key: 'act',
                  align: 'end',
                  render: (_, m) =>
                    isOwner ? (
                      <Button
                        size="xs"
                        danger
                        onClick={() => void removeMember(m.auId)}
                      >
                        {t.removeMember}
                      </Button>
                    ) : null,
                },
              ]}
            />
          </SectionCard>
        </div>
      ) : null}

      {tab === 'settings' ? (
        <SectionCard
          title={t.editTitle}
          extra={
            isOwner ? (
              <Button size="xs" danger onClick={() => void handleDeleteArcade()} disabled={busy}>
                {t.deleteArcade}
              </Button>
            ) : null
          }
        >
          <div className="space-y-4">
            <ArcadeFormFields
              draft={form}
              onChange={setForm}
              regionsData={regionsData}
              showRegionOverrides
            />
            {canEditShop ? (
              <div>
                <Button variant="primary" loading={busy} onClick={() => void saveSettings()}>
                  {texts.common.save}
                </Button>
              </div>
            ) : null}
          </div>
        </SectionCard>
      ) : null}

      {/* Add Machine Modal */}
      <Modal
        open={addMachOpen}
        onClose={() => !busy && setAddMachOpen(false)}
        title={t.addMachine}
        footer={
          <>
            <Button variant="ghost" onClick={() => setAddMachOpen(false)} disabled={busy}>
              {texts.common.cancel}
            </Button>
            <Button
              variant="primary"
              loading={busy}
              disabled={!machDraft.serial?.trim()}
              onClick={() => void submitAddMachine()}
            >
              {texts.common.save}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {keychipOpts.length > 0 ? (
            <label className="flex flex-col gap-1">
              <span className="text-app-subtle text-xs font-medium">{t.selectMyKeychip}</span>
              <Select
                options={keychipOpts}
                value={machDraft.serial || undefined}
                allowClear
                onClear={() => setMachDraft((d) => ({ ...d, serial: '' }))}
                onChange={(v) => setMachDraft((d) => ({ ...d, serial: String(v) }))}
              />
            </label>
          ) : null}
          <label className="flex flex-col gap-1">
            <span className="text-app-subtle text-xs font-medium">{t.serial} *</span>
            <Input
              value={machDraft.serial ?? ''}
              className="font-mono"
              onChange={(e) => setMachDraft((d) => ({ ...d, serial: e.target.value }))}
              placeholder="A39E-01R94432534"
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-app-subtle text-xs font-medium">{t.gameId}</span>
              <Input
                value={machDraft.gameId ?? ''}
                className="font-mono"
                onChange={(e) => setMachDraft((d) => ({ ...d, gameId: e.target.value }))}
                placeholder="SDEZ / SDHD"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-app-subtle text-xs font-medium">{t.board}</span>
              <Input
                value={machDraft.board ?? ''}
                onChange={(e) => setMachDraft((d) => ({ ...d, board: e.target.value }))}
              />
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="text-app-subtle text-xs font-medium">{t.memo}</span>
            <Input
              value={machDraft.memo ?? ''}
              onChange={(e) => setMachDraft((d) => ({ ...d, memo: e.target.value }))}
            />
          </label>
          <div className="flex flex-wrap gap-5 pt-1">
            <label className="flex items-center gap-2 text-xs">
              <Switch
                size="sm"
                checked={machDraft.otaEnable !== false}
                onChange={(v) => setMachDraft((d) => ({ ...d, otaEnable: v }))}
              />
              <span>{t.otaEnable}</span>
            </label>
            <label className="flex items-center gap-2 text-xs">
              <Switch
                size="sm"
                checked={machDraft.enabled !== false}
                onChange={(v) => setMachDraft((d) => ({ ...d, enabled: v }))}
              />
              <span>{t.enabled}</span>
            </label>
          </div>
        </div>
      </Modal>

      {/* Edit Machine Modal */}
      <Modal
        open={!!editMachine}
        onClose={() => !busy && setEditMachine(null)}
        title={editMachine ? `${t.serial}: ${editMachine.serial}` : ''}
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditMachine(null)} disabled={busy}>
              {texts.common.cancel}
            </Button>
            <Button variant="primary" loading={busy} onClick={() => void submitEditMachine()}>
              {texts.common.save}
            </Button>
          </>
        }
      >
        {editMachine ? (
          <div className="space-y-3">
            {isOwner ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1">
                  <span className="text-app-subtle text-xs font-medium">{t.gameId}</span>
                  <Input
                    value={editMachine.gameId ?? ''}
                    className="font-mono"
                    onChange={(e) => setEditMachine({ ...editMachine, gameId: e.target.value })}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-app-subtle text-xs font-medium">{t.board}</span>
                  <Input
                    value={editMachine.board ?? ''}
                    onChange={(e) => setEditMachine({ ...editMachine, board: e.target.value })}
                  />
                </label>
              </div>
            ) : null}
            <label className="flex flex-col gap-1">
              <span className="text-app-subtle text-xs font-medium">{t.memo}</span>
              <Input
                value={editMachine.memo ?? ''}
                onChange={(e) => setEditMachine({ ...editMachine, memo: e.target.value })}
              />
            </label>
            <div className="flex flex-wrap gap-5 pt-1">
              <label className="flex items-center gap-2 text-xs">
                <Switch
                  size="sm"
                  checked={editMachine.otaEnable}
                  onChange={(v) => setEditMachine({ ...editMachine, otaEnable: v })}
                />
                <span>{t.otaEnable}</span>
              </label>
              <label className="flex items-center gap-2 text-xs">
                <Switch
                  size="sm"
                  checked={editMachine.enabled}
                  onChange={(v) => setEditMachine({ ...editMachine, enabled: v })}
                />
                <span>{t.enabled}</span>
              </label>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  )
}

export function MyArcadesPage() {
  const { id } = useParams<{ id?: string }>()
  const texts = useAppTexts()
  const t = texts.sdx.arcades
  const toast = useToast()
  const nav = useNavigate()
  const qc = useQueryClient()

  const [createOpen, setCreateOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [createDraft, setCreateDraft] = useState<ArcadeWritePayload>({
    name: '',
    nickname: '',
    country: 'JPN',
    regionId: 1,
    timezone: '+0900',
    ip: '',
  })

  const regionsQuery = useQuery({
    queryKey: qk.allnetRegions,
    queryFn: () => sdxPlace.getAllNetRegions(),
  })

  const listQuery = useQuery({
    queryKey: qk.myArcades,
    queryFn: () => sdxPlace.listMyArcades(),
    enabled: !id,
  })

  const arcadeId = id ? Number(id) : NaN
  if (id && Number.isFinite(arcadeId) && arcadeId > 0) {
    return <ArcadeDetailView arcadeId={arcadeId} regionsData={regionsQuery.data} />
  }

  async function submitCreate() {
    if (!createDraft.name.trim()) return
    setErr(null)
    setBusy(true)
    try {
      const created = await sdxPlace.createArcade(createDraft)
      setCreateOpen(false)
      setCreateDraft({ name: '', nickname: '', country: 'JPN', regionId: 1, timezone: '+0900', ip: '' })
      await qc.invalidateQueries({ queryKey: qk.myArcades })
      toast.add({ title: texts.common.saved, variant: 'success' })
      nav(`/arcades/${created.id}`)
    } catch (e) {
      setErr(e instanceof Error ? e.message : texts.common.failed)
    } finally {
      setBusy(false)
    }
  }

  const arcades = listQuery.data ?? []

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.title}
        subtitle={t.subtitle}
        crumbs={[{ label: texts.nav.home, href: '/home' }]}
        actions={
          <Button
            variant="primary"
            size="sm"
            icon={<Plus className="size-4" />}
            onClick={() => setCreateOpen(true)}
          >
            {t.createButton}
          </Button>
        }
      />

      {listQuery.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <SkeletonBox key={i} className="h-36 rounded-xl" />
          ))}
        </div>
      ) : listQuery.error ? (
        <Alert
          tone="danger"
          description={listQuery.error instanceof Error ? listQuery.error.message : texts.common.error}
        />
      ) : arcades.length === 0 ? (
        <EmptyState
          icon={<Buildings className="size-4" weight="duotone" />}
          title={t.emptyTitle}
          description={t.emptyDesc}
          action={
            <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
              {t.createButton}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {arcades.map((arc) => (
            <Link
              key={arc.id}
              to={`/arcades/${arc.id}`}
              className="border-app-line bg-app-base hover:border-app-border hover:bg-app-recessed/40 flex flex-col justify-between gap-3 rounded-xl border p-4 transition-colors"
              style={{ boxShadow: 'var(--app-shadow-sm)' }}
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-app-strong truncate text-base font-semibold">{arc.name}</span>
                  {arc.role ? <Badge tone="accent">{arc.role}</Badge> : null}
                </div>
                {arc.nickname ? (
                  <p className="text-app-subtle truncate text-xs">{arc.nickname}</p>
                ) : null}
              </div>
              <div className="border-app-line flex items-center justify-between border-t pt-3 text-xs">
                <span className="text-app-muted font-mono tabular-nums">
                  {arc.placeId} · {arc.country} #{arc.regionId}
                </span>
                <span className="text-app-default inline-flex items-center gap-1 font-mono tabular-nums">
                  <DesktopTower className="text-app-muted size-3.5" />
                  {arc.machineCount ?? 0}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => !busy && setCreateOpen(false)}
        title={t.createTitle}
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreateOpen(false)} disabled={busy}>
              {texts.common.cancel}
            </Button>
            <Button
              variant="primary"
              loading={busy}
              disabled={!createDraft.name.trim() || hasUnsafePowerOnChars(createDraft.name)}
              onClick={() => void submitCreate()}
            >
              {t.createButton}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <ArcadeFormFields draft={createDraft} onChange={setCreateDraft} regionsData={regionsQuery.data} />
          {err ? <Alert tone="danger" description={err} /> : null}
        </div>
      </Modal>
    </div>
  )
}
