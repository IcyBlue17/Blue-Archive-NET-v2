import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ArrowsClockwise, Plus, Warning } from '@phosphor-icons/react'
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  DangerConfirmModal,
  DataTable,
  Drawer,
  Input,
  LabeledSwitch,
  Modal,
  NumberInput,
  Select,
  SkeletonBox,
  Tabs,
  Text,
  Textarea,
} from '@/components/ui'
import type { ColumnDef } from '@/components/ui'
import * as sdxPlace from '@/api/sdxPlace'
import type { SdxArcade, SdxArcadeMember, SdxMachine } from '@/api/sdxPlace'
import * as sdxAdmin from '@/features/admin/api/sdxAdmin'
import type { SdxAdminArcadeItem } from '@/features/admin/api/sdxAdmin'
import { AdminSection } from '@/features/admin/components/AdminSection'
import { useAppTexts } from '@/content/texts'
import { useAdmin } from '@/hooks/useAdmin'
import { formatDateTime } from '@/lib/datetime'
import { useI18n } from '@/lib/i18n'
import { qk } from '@/lib/query'
import { useToast } from '@/components/ui/toast'

const PAGE_SIZE = 20

export function AdminArcadesPage() {
  const texts = useAppTexts()
  const { locale } = useI18n()
  const loc = locale === 'en' ? 'en' : 'zh'
  const toast = useToast()
  const qc = useQueryClient()
  const { isSdxAdmin, hasPerm } = useAdmin()

  const aT = texts.sdx.adminOps.arcades
  const arcT = texts.sdx.arcades
  const canRead = isSdxAdmin && hasPerm('arcade.read')
  const canEdit = isSdxAdmin && hasPerm('arcade.edit')

  const [tab, setTab] = useState<'list' | 'conflicts' | 'policies' | 'import'>('list')
  const [err, setErr] = useState<string | null>(null)

  // List filters
  const [qInput, setQInput] = useState('')
  const [submittedQ, setSubmittedQ] = useState('')
  const [countryFilter, setCountryFilter] = useState('')
  const [regionFilterInput, setRegionFilterInput] = useState<number | null>(null)
  const [regionFilter, setRegionFilter] = useState<number | undefined>(undefined)
  const [page, setPage] = useState(0)

  // Detail Drawer & Creation
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [createForm, setCreateForm] = useState({
    name: '',
    nickname: '',
    country: 'JPN',
    regionId: 13,
    regionName0: 'TOKYO',
    timezone: '+09:00',
    ip: '',
  })
  const [creating, setCreating] = useState(false)

  // Arcade edit states
  const [editArcade, setEditArcade] = useState({
    name: '',
    nickname: '',
    country: '',
    regionId: 0,
    regionName0: '',
    timezone: '',
    ip: '',
  })
  const [placeIdInput, setPlaceIdInput] = useState('')
  const [placeIdReason, setPlaceIdReason] = useState('')
  const [forceDeleteArcade, setForceDeleteArcade] = useState(false)
  const [deleteArcadeOpen, setDeleteArcadeOpen] = useState(false)

  // Machine & Member actions
  const [machineForm, setMachineForm] = useState({ serial: '', gameId: 'SDHD', board: '', memo: '' })
  const [moveTarget, setMoveTarget] = useState<SdxMachine | null>(null)
  const [moveToArcadeId, setMoveToArcadeId] = useState<number | null>(null)
  const [moveReason, setMoveReason] = useState('')
  const [deleteMachineTarget, setDeleteMachineTarget] = useState<SdxMachine | null>(null)
  const [memberTarget, setMemberTarget] = useState('')
  const [memberRole, setMemberRole] = useState<'owner' | 'manager' | 'viewer'>('manager')

  // Policy form states
  const [polRequireMachine, setPolRequireMachine] = useState(false)
  const [polCheckIp, setPolCheckIp] = useState(false)
  const [polStrictIp, setPolStrictIp] = useState(false)
  const [polPlaceId, setPolPlaceId] = useState('')
  const [polPlaceName, setPolPlaceName] = useState('')
  const [polCountry, setPolCountry] = useState('')
  const [polRegion0, setPolRegion0] = useState('')
  const [polReason, setPolReason] = useState('')

  // Import state
  const [importFromKeychips, setImportFromKeychips] = useState(true)
  const [importJson, setImportJson] = useState('')
  const [importReason, setImportReason] = useState('')
  const [importResult, setImportResult] = useState<{
    dryRun: boolean
    createdArcades: number
    createdMachines: number
  } | null>(null)

  const [busy, setBusy] = useState(false)

  const regionsQuery = useQuery({
    queryKey: qk.allnetRegions,
    queryFn: () => sdxPlace.getAllNetRegions(),
    staleTime: 600_000,
  })

  const listParams = {
    q: submittedQ || undefined,
    country: countryFilter || undefined,
    regionId: regionFilter,
    page,
    size: PAGE_SIZE,
  }

  const listQuery = useQuery({
    queryKey: qk.sdxAdminArcades(listParams),
    queryFn: () => sdxAdmin.adminListArcades(listParams),
    enabled: canRead && tab === 'list',
  })

  const detailQuery = useQuery({
    queryKey: qk.sdxAdminArcadeDetail(selectedId ?? 0),
    queryFn: () => sdxAdmin.adminGetArcade(selectedId!),
    enabled: canRead && selectedId !== null,
  })

  const conflictsQuery = useQuery({
    queryKey: qk.sdxArcadeConflicts,
    queryFn: () => sdxAdmin.adminGetArcadeConflicts(),
    enabled: canRead && tab === 'conflicts',
  })

  const policiesQuery = useQuery({
    queryKey: qk.sdxPlacePolicies,
    queryFn: () => sdxAdmin.adminGetPlacePolicies(),
    enabled: canRead && tab === 'policies',
  })

  const detail: SdxArcade | undefined = detailQuery.data

  useEffect(() => {
    if (!detail) return
    setEditArcade({
      name: detail.name ?? '',
      nickname: detail.nickname ?? '',
      country: detail.country ?? '',
      regionId: detail.regionId ?? 0,
      regionName0: detail.regionName0 ?? '',
      timezone: detail.timezone ?? '',
      ip: detail.ip ?? '',
    })
    setPlaceIdInput(detail.placeIdOverride || detail.placeId || '')
    setPlaceIdReason('')
  }, [detail])

  useEffect(() => {
    const p = policiesQuery.data
    if (!p) return
    setPolRequireMachine(!!p.policy.requireMachine)
    setPolCheckIp(!!p.policy.checkIp)
    setPolStrictIp(!!p.policy.strictIp)
    setPolPlaceId(p.defaults.placeId ?? '')
    setPolPlaceName(p.defaults.placeName ?? '')
    setPolCountry(p.defaults.country ?? '')
    setPolRegion0(p.defaults.region0 ?? '')
  }, [policiesQuery.data])

  async function refreshListAndDetail() {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['sdx-admin-arcades'] }),
      selectedId !== null
        ? qc.invalidateQueries({ queryKey: qk.sdxAdminArcadeDetail(selectedId) })
        : Promise.resolve(),
    ])
  }

  async function handleCreateArcade(e: React.FormEvent) {
    e.preventDefault()
    if (!createForm.name.trim()) return
    setCreating(true)
    setErr(null)
    try {
      const created = await sdxAdmin.adminCreateArcade(createForm)
      toast.add({ title: texts.common.saved, variant: 'success' })
      setCreateOpen(false)
      setSelectedId(created.id)
      await refreshListAndDetail()
    } catch (error) {
      setErr(error instanceof Error ? error.message : texts.common.error)
    } finally {
      setCreating(false)
    }
  }

  async function handleSaveArcade(e: React.FormEvent) {
    e.preventDefault()
    if (!detail) return
    setBusy(true)
    setErr(null)
    try {
      await sdxAdmin.adminUpdateArcade(detail.id, editArcade)
      toast.add({ title: texts.common.saved, variant: 'success' })
      await refreshListAndDetail()
    } catch (error) {
      setErr(error instanceof Error ? error.message : texts.common.error)
    } finally {
      setBusy(false)
    }
  }

  async function handleForcePlaceId(e: React.FormEvent) {
    e.preventDefault()
    if (!detail) return
    setBusy(true)
    setErr(null)
    try {
      await sdxAdmin.adminForcePlaceId(detail.id, placeIdInput.trim(), placeIdReason.trim() || undefined)
      setPlaceIdReason('')
      toast.add({ title: texts.common.saved, variant: 'success' })
      await refreshListAndDetail()
    } catch (error) {
      setErr(error instanceof Error ? error.message : texts.common.error)
    } finally {
      setBusy(false)
    }
  }

  async function handleAddMachine(e: React.FormEvent) {
    e.preventDefault()
    if (!detail || !machineForm.serial.trim()) return
    setBusy(true)
    setErr(null)
    try {
      await sdxAdmin.adminAddMachine(detail.id, {
        serial: machineForm.serial.trim().toUpperCase(),
        gameId: machineForm.gameId.trim().toUpperCase() || undefined,
        board: machineForm.board.trim() || undefined,
        memo: machineForm.memo.trim() || undefined,
        enabled: true,
      })
      setMachineForm({ serial: '', gameId: 'SDHD', board: '', memo: '' })
      toast.add({ title: texts.common.saved, variant: 'success' })
      await refreshListAndDetail()
    } catch (error) {
      setErr(error instanceof Error ? error.message : texts.common.error)
    } finally {
      setBusy(false)
    }
  }

  async function handleMoveMachine(e: React.FormEvent) {
    e.preventDefault()
    if (!moveTarget || !moveToArcadeId || moveToArcadeId <= 0) return
    setBusy(true)
    setErr(null)
    try {
      await sdxAdmin.adminMoveMachine(moveTarget.id, moveToArcadeId, moveReason.trim() || undefined)
      setMoveTarget(null)
      setMoveToArcadeId(null)
      setMoveReason('')
      toast.add({ title: texts.common.saved, variant: 'success' })
      await refreshListAndDetail()
    } catch (error) {
      setErr(error instanceof Error ? error.message : texts.common.error)
    } finally {
      setBusy(false)
    }
  }

  async function handleSetMember(e: React.FormEvent) {
    e.preventDefault()
    if (!detail || !memberTarget.trim()) return
    const target = memberTarget.trim()
    setBusy(true)
    setErr(null)
    try {
      await sdxAdmin.adminSetArcadeMember(detail.id, {
        ...(/^\d+$/.test(target) ? { auId: Number(target) } : { username: target }),
        role: memberRole,
      })
      setMemberTarget('')
      toast.add({ title: texts.common.saved, variant: 'success' })
      await refreshListAndDetail()
    } catch (error) {
      setErr(error instanceof Error ? error.message : texts.common.error)
    } finally {
      setBusy(false)
    }
  }

  async function handleRemoveMember(auId: number) {
    if (!detail) return
    setBusy(true)
    setErr(null)
    try {
      await sdxAdmin.adminRemoveArcadeMember(detail.id, auId)
      toast.add({ title: texts.common.saved, variant: 'success' })
      await refreshListAndDetail()
    } catch (error) {
      setErr(error instanceof Error ? error.message : texts.common.error)
    } finally {
      setBusy(false)
    }
  }

  async function handleSavePolicies(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    try {
      await sdxAdmin.adminSetPlacePolicies({
        requireMachine: polRequireMachine,
        checkIp: polCheckIp,
        strictIp: polStrictIp,
        placeId: polPlaceId.trim() || undefined,
        placeName: polPlaceName.trim() || undefined,
        country: polCountry.trim() || undefined,
        region0: polRegion0.trim() || undefined,
        reason: polReason.trim() || undefined,
      })
      setPolReason('')
      toast.add({ title: texts.common.saved, variant: 'success' })
      await qc.invalidateQueries({ queryKey: qk.sdxPlacePolicies })
    } catch (error) {
      setErr(error instanceof Error ? error.message : texts.common.error)
    } finally {
      setBusy(false)
    }
  }

  async function runImport(dryRun: boolean) {
    setBusy(true)
    setErr(null)
    setImportResult(null)
    try {
      let parsedArcades: unknown[] | undefined
      if (importJson.trim()) {
        const parsed = JSON.parse(importJson)
        if (!Array.isArray(parsed)) {
          throw new Error('JSON must be an array of arcades')
        }
        parsedArcades = parsed
      }
      const res = await sdxAdmin.adminBatchImportArcades({
        fromKeychips: importFromKeychips,
        dryRun,
        arcades: parsedArcades,
        reason: importReason.trim() || undefined,
      })
      setImportResult(res)
      toast.add({ title: texts.common.saved, variant: 'success' })
      if (!dryRun) await qc.invalidateQueries({ queryKey: ['sdx-admin-arcades'] })
    } catch (error) {
      setErr(error instanceof Error ? error.message : texts.common.error)
    } finally {
      setBusy(false)
    }
  }

  const columns: ColumnDef<SdxAdminArcadeItem>[] = [
    { title: texts.common.id, dataIndex: 'id', key: 'id', width: 72, fixed: 'left' },
    {
      title: arcT.name,
      key: 'name',
      render: (_, r) => (
        <div>
          <div className="font-medium text-app-strong">{r.name}</div>
          {r.nickname ? <div className="text-xs text-app-subtle">{r.nickname}</div> : null}
        </div>
      ),
    },
    {
      title: arcT.placeId,
      key: 'placeId',
      render: (_, r) => (
        <div className="flex flex-wrap items-center gap-1 font-mono text-xs">
          <span>{r.placeId}</span>
          {r.placeIdOverride ? <Badge tone="warning">override: {r.placeIdOverride}</Badge> : null}
        </div>
      ),
    },
    {
      title: `${arcT.country} / ${arcT.region}`,
      key: 'region',
      render: (_, r) => (
        <span className="text-xs">
          {r.country} · {r.regionName0 || `#${r.regionId}`}
        </span>
      ),
    },
    {
      title: arcT.ip,
      key: 'ip',
      render: (_, r) => <span className="font-mono text-xs text-app-subtle">{r.ip || '—'}</span>,
    },
    {
      title: arcT.machinesTab,
      key: 'counts',
      align: 'end',
      render: (_, r) => (
        <span className="font-mono text-xs tabular-nums">
          {r.machineCount ?? 0} / {r.memberCount ?? 0}
        </span>
      ),
    },
    {
      title: '',
      key: 'action',
      align: 'end',
      render: (_, r) => (
        <div className="flex flex-wrap justify-end gap-1">
          <Link to={`/arcade/${r.id}`}>
            <Button size="sm" variant="ghost">
              {arcT.publicLink}
            </Button>
          </Link>
          <Button size="sm" variant="outline" onClick={() => setSelectedId(r.id)}>
            {texts.admin.detail}
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-4">
      <Tabs
        activeKey={tab}
        onChange={(k) => setTab(k as typeof tab)}
        items={[
          { key: 'list', label: aT.listTab },
          {
            key: 'conflicts',
            label: aT.conflictsTab,
            badge: conflictsQuery.data && conflictsQuery.data.totalIssues > 0 ? conflictsQuery.data.totalIssues : undefined,
          },
          { key: 'policies', label: aT.policiesTab },
          { key: 'import', label: aT.importTab },
        ]}
      />

      {err ? <Alert tone="danger" description={err} /> : null}

      {tab === 'list' ? (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              setPage(0)
              setSubmittedQ(qInput.trim())
              setRegionFilter(regionFilterInput && regionFilterInput > 0 ? regionFilterInput : undefined)
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <div className="min-w-[200px] flex-1">
              <Input
                value={qInput}
                onChange={(e) => setQInput(e.target.value)}
                placeholder={texts.common.search}
              />
            </div>
            <Select
              className="w-36"
              value={countryFilter}
              onChange={(v) => {
                setCountryFilter(v)
                setPage(0)
              }}
              options={[
                { value: '', label: arcT.country },
                ...(regionsQuery.data?.countries ?? []).map((c) => ({
                  value: c.code,
                  label: `${c.code} · ${c.name}`,
                })),
              ]}
            />
            <NumberInput
              className="w-28"
              min={0}
              value={regionFilterInput}
              onValueChange={setRegionFilterInput}
              placeholder="regionId"
            />
            <Button type="submit" variant="primary">
              {texts.common.search}
            </Button>
            <Button
              type="button"
              variant="outline"
              loading={listQuery.isFetching}
              icon={<ArrowsClockwise className="size-4" />}
              onClick={() => void listQuery.refetch()}
            >
              {texts.sdx.common.refresh}
            </Button>
            {canEdit ? (
              <Button type="button" variant="primary" size="sm" icon={<Plus className="size-4" />} onClick={() => setCreateOpen(true)}>
                {arcT.createButton}
              </Button>
            ) : null}
          </form>

          {listQuery.error ? (
            <Alert
              tone="danger"
              description={listQuery.error instanceof Error ? listQuery.error.message : texts.common.error}
            />
          ) : null}

          <DataTable<SdxAdminArcadeItem>
            rowKey={(r) => r.id}
            dataSource={listQuery.data?.items ?? []}
            columns={columns}
            loading={listQuery.isLoading}
            emptyText={texts.common.empty}
            serverPagination={
              listQuery.data
                ? {
                    page,
                    pageSize: PAGE_SIZE,
                    total: listQuery.data.total,
                    onPageChange: setPage,
                  }
                : undefined
            }
          />
        </>
      ) : null}

      {tab === 'conflicts' ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Warning className="text-app-warning size-4" />
              <Text tone="strong" className="text-sm font-medium">
                {aT.conflictsTab}: {conflictsQuery.data?.totalIssues ?? 0}
              </Text>
            </div>
            <Button
              size="sm"
              variant="outline"
              loading={conflictsQuery.isFetching}
              icon={<ArrowsClockwise className="size-3.5" />}
              onClick={() => void conflictsQuery.refetch()}
            >
              {texts.sdx.common.refresh}
            </Button>
          </div>
          {conflictsQuery.error ? (
            <Alert
              tone="danger"
              description={conflictsQuery.error instanceof Error ? conflictsQuery.error.message : texts.common.error}
            />
          ) : null}
          <AdminSection title="Place ID Collisions">
            <DataTable
              rowKey={(r) => r.placeId}
              dataSource={conflictsQuery.data?.placeIdCollisions ?? []}
              loading={conflictsQuery.isLoading}
              emptyText={texts.common.empty}
              columns={[
                {
                  title: arcT.placeId,
                  key: 'placeId',
                  render: (_, r) => <span className="font-mono text-xs">{r.placeId}</span>,
                },
                {
                  title: aT.listTab,
                  key: 'arcades',
                  render: (_, r) => (
                    <div className="flex flex-wrap gap-1">
                      {r.arcades.map((a) => (
                        <Button key={a.arcadeId} size="xs" variant="outline" onClick={() => { setTab('list'); setSelectedId(a.arcadeId) }}>
                          {a.name} (#{a.arcadeId})
                        </Button>
                      ))}
                    </div>
                  ),
                },
              ]}
            />
          </AdminSection>
          <AdminSection title="Machine Mismatches">
            <DataTable
              rowKey={(r) => r.machineId}
              dataSource={conflictsQuery.data?.machineMismatches ?? []}
              loading={conflictsQuery.isLoading}
              emptyText={texts.common.empty}
              columns={[
                { title: arcT.serial, key: 'serial', render: (_, r) => <span className="font-mono text-xs">{r.serial}</span> },
                {
                  title: aT.listTab,
                  key: 'arcadeName',
                  render: (_, r) => (
                    <button
                      type="button"
                      className="text-app-brand text-xs hover:underline"
                      onClick={() => {
                        setTab('list')
                        setSelectedId(r.arcadeId)
                      }}
                    >
                      {r.arcadeName} ({r.arcadeIp || '—'})
                    </button>
                  ),
                },
                {
                  title: 'lastGame / lastIp',
                  key: 'last',
                  render: (_, r) => <span className="font-mono text-xs">{r.lastGame} · {r.lastIp}</span>,
                },
                {
                  title: 'owner',
                  key: 'ownerName',
                  render: (_, r) => <span className="text-xs">{r.ownerName}</span>,
                },
                {
                  title: 'issues',
                  key: 'issues',
                  render: (_, r) => (
                    <div className="flex flex-wrap gap-1">
                      {r.issues.map((iss, idx) => (
                        <Badge key={idx} tone="danger">{iss}</Badge>
                      ))}
                    </div>
                  ),
                },
              ]}
            />
          </AdminSection>
        </div>
      ) : null}

      {tab === 'policies' ? (
        <AdminSection title={aT.policiesTab}>
          {policiesQuery.isLoading ? (
            <SkeletonBox className="h-44" />
          ) : (
            <form onSubmit={(e) => void handleSavePolicies(e)} className="flex max-w-2xl flex-col gap-4">
              <div className="border-app-line flex flex-col gap-3 rounded-xl border p-4">
                <LabeledSwitch
                  label={aT.requireMachine}
                  checked={polRequireMachine}
                  onChange={setPolRequireMachine}
                />
                <LabeledSwitch
                  label={aT.checkIp}
                  checked={polCheckIp}
                  onChange={setPolCheckIp}
                />
                <LabeledSwitch
                  label={aT.strictIp}
                  checked={polStrictIp}
                  onChange={setPolStrictIp}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-sm">
                  {arcT.placeId}
                  <Input value={polPlaceId} onChange={(e) => setPolPlaceId(e.target.value)} />
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  {arcT.name}
                  <Input value={polPlaceName} onChange={(e) => setPolPlaceName(e.target.value)} />
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  {arcT.country}
                  <Input maxLength={3} value={polCountry} onChange={(e) => setPolCountry(e.target.value)} />
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  {arcT.region}
                  <Input value={polRegion0} onChange={(e) => setPolRegion0(e.target.value)} />
                </label>
              </div>
              <label className="flex flex-col gap-1 text-sm">
                {texts.sdx.adminOps.audit.reason}
                <Input value={polReason} onChange={(e) => setPolReason(e.target.value)} />
              </label>
              {canEdit ? (
                <div>
                  <Button type="submit" variant="primary" loading={busy}>
                    {texts.common.save}
                  </Button>
                </div>
              ) : null}
              {policiesQuery.data && Object.keys(policiesQuery.data.persistedOverrides ?? {}).length > 0 ? (
                <div className="border-app-line bg-app-recessed/40 rounded-lg border p-3">
                  <Text tone="strong" className="mb-1 text-xs font-medium">Persisted Overrides</Text>
                  <pre className="font-mono text-xs">{JSON.stringify(policiesQuery.data.persistedOverrides, null, 2)}</pre>
                </div>
              ) : null}
            </form>
          )}
        </AdminSection>
      ) : null}

      {tab === 'import' ? (
        <AdminSection title={aT.importTab} bodyClassName="flex max-w-2xl flex-col gap-3">
          <Checkbox checked={importFromKeychips} onChange={setImportFromKeychips} className="text-sm">
            {aT.importFromKeychips}
          </Checkbox>
          <label className="flex flex-col gap-1 text-sm">
            JSON arcades[] (optional)
            <Textarea
              rows={5}
              className="font-mono text-xs"
              value={importJson}
              onChange={(e) => setImportJson(e.target.value)}
              placeholder='[{"name":"Demo Arcade","country":"JPN","regionId":13}]'
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {texts.sdx.adminOps.audit.reason}
            <Input value={importReason} onChange={(e) => setImportReason(e.target.value)} />
          </label>
          {canEdit ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" loading={busy} onClick={() => void runImport(true)}>
                {aT.dryRun}
              </Button>
              <Button variant="primary" loading={busy} onClick={() => void runImport(false)}>
                {aT.runImport}
              </Button>
            </div>
          ) : null}
          {importResult ? (
            <Alert
              tone="success"
              title={importResult.dryRun ? aT.dryRun : aT.runImport}
              description={`createdArcades=${importResult.createdArcades}, createdMachines=${importResult.createdMachines}`}
            />
          ) : null}
        </AdminSection>
      ) : null}

      <Drawer
        open={selectedId !== null}
        onClose={() => setSelectedId(null)}
        title={detail ? `${detail.name} (#${detail.id})` : texts.admin.detail}
        subtitle={detail ? `${arcT.placeId}: ${detail.placeId}` : undefined}
        widthClassName="max-w-2xl"
      >
        {detailQuery.isLoading && !detail ? (
          <SkeletonBox className="h-44" />
        ) : detail ? (
          <div className="flex flex-col gap-5">
            <form onSubmit={(e) => void handleSaveArcade(e)} className="border-app-line flex flex-col gap-3 rounded-xl border p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-xs">
                  {arcT.name}
                  <Input value={editArcade.name} onChange={(e) => setEditArcade({ ...editArcade, name: e.target.value })} />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  {arcT.nickname}
                  <Input value={editArcade.nickname} onChange={(e) => setEditArcade({ ...editArcade, nickname: e.target.value })} />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  {arcT.country}
                  <Input maxLength={3} value={editArcade.country} onChange={(e) => setEditArcade({ ...editArcade, country: e.target.value })} />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  {arcT.region} ID
                  <NumberInput
                    value={editArcade.regionId}
                    onValueChange={(v) => setEditArcade({ ...editArcade, regionId: v ?? 0 })}
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  {arcT.timezone}
                  <Input value={editArcade.timezone} onChange={(e) => setEditArcade({ ...editArcade, timezone: e.target.value })} />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  {arcT.ip}
                  <Input value={editArcade.ip} onChange={(e) => setEditArcade({ ...editArcade, ip: e.target.value })} />
                </label>
              </div>
              {canEdit ? (
                <div>
                  <Button type="submit" size="sm" variant="primary" loading={busy}>
                    {texts.common.save}
                  </Button>
                </div>
              ) : null}
            </form>

            {canEdit ? (
              <form onSubmit={(e) => void handleForcePlaceId(e)} className="border-app-line flex flex-wrap items-end gap-2 rounded-xl border p-4">
                <label className="flex flex-1 flex-col gap-1 text-xs">
                  {aT.forcePlaceId}
                  <Input value={placeIdInput} onChange={(e) => setPlaceIdInput(e.target.value)} />
                </label>
                <label className="flex flex-1 flex-col gap-1 text-xs">
                  {texts.sdx.adminOps.audit.reason}
                  <Input value={placeIdReason} onChange={(e) => setPlaceIdReason(e.target.value)} />
                </label>
                <Button type="submit" size="sm" variant="outline" loading={busy}>
                  {texts.common.submit}
                </Button>
              </form>
            ) : null}

            <div className="flex flex-col gap-2">
              <Text tone="strong" className="text-xs font-semibold uppercase tracking-wide">
                {arcT.machinesTab}
              </Text>
              <DataTable<SdxMachine>
                rowKey={(m) => m.id}
                dataSource={detail.machines ?? []}
                emptyText={arcT.noMachines}
                columns={[
                  { title: arcT.serial, key: 'serial', render: (_, m) => <span className="font-mono text-xs">{m.serial}</span> },
                  { title: arcT.gameId, key: 'gameId', render: (_, m) => <Badge tone="accent">{m.gameId || '—'}</Badge> },
                  {
                    title: texts.admin.downloadOrder.status,
                    key: 'online',
                    render: (_, m) => (
                      <Badge tone={m.online ? 'success' : 'neutral'} dot>
                        {m.online ? 'online' : 'offline'}
                      </Badge>
                    ),
                  },
                  {
                    title: texts.common.time,
                    key: 'lastSeen',
                    render: (_, m) => <span className="text-xs text-app-subtle">{formatDateTime(m.lastSeen, loc)}</span>,
                  },
                  {
                    title: '',
                    key: 'action',
                    align: 'end',
                    render: (_, m) =>
                      canEdit ? (
                        <div className="flex flex-wrap justify-end gap-1">
                          <Button size="xs" variant="outline" onClick={() => setMoveTarget(m)}>
                            {aT.moveMachine}
                          </Button>
                          <Button size="xs" danger onClick={() => setDeleteMachineTarget(m)}>
                            {aT.forceDeleteMachine}
                          </Button>
                        </div>
                      ) : null,
                  },
                ]}
              />
              {canEdit ? (
                <form onSubmit={(e) => void handleAddMachine(e)} className="border-app-line bg-app-recessed/40 flex flex-wrap items-end gap-2 rounded-xl border p-3">
                  <label className="flex flex-1 flex-col gap-1 text-xs">
                    {arcT.serial}
                    <Input value={machineForm.serial} onChange={(e) => setMachineForm({ ...machineForm, serial: e.target.value })} placeholder="A63E..." />
                  </label>
                  <label className="flex w-28 flex-col gap-1 text-xs">
                    {arcT.gameId}
                    <Input value={machineForm.gameId} onChange={(e) => setMachineForm({ ...machineForm, gameId: e.target.value })} />
                  </label>
                  <Button type="submit" size="sm" variant="primary" loading={busy}>
                    {texts.common.add}
                  </Button>
                </form>
              ) : null}
            </div>

            <div className="flex flex-col gap-2">
              <Text tone="strong" className="text-xs font-semibold uppercase tracking-wide">
                {arcT.membersTab}
              </Text>
              <DataTable<SdxArcadeMember>
                rowKey={(m) => m.auId}
                dataSource={detail.members ?? []}
                emptyText={texts.common.empty}
                columns={[
                  {
                    title: texts.authPages.username,
                    key: 'username',
                    render: (_, m) => (
                      <Link to={`/admin/users/${m.auId}`} className="text-app-brand hover:underline">
                        {m.username} (#{m.auId})
                      </Link>
                    ),
                  },
                  {
                    title: texts.sdx.adminOps.roleLabel,
                    key: 'role',
                    render: (_, m) => <Badge tone="neutral">{m.role}</Badge>,
                  },
                  {
                    title: '',
                    key: 'action',
                    align: 'end',
                    render: (_, m) =>
                      canEdit ? (
                        <Button size="xs" danger onClick={() => void handleRemoveMember(m.auId)}>
                          {texts.common.delete}
                        </Button>
                      ) : null,
                  },
                ]}
              />
              {canEdit ? (
                <form onSubmit={(e) => void handleSetMember(e)} className="border-app-line bg-app-recessed/40 flex flex-wrap items-end gap-2 rounded-xl border p-3">
                  <label className="flex flex-1 flex-col gap-1 text-xs">
                    {texts.sdx.adminOps.roles.targetPlaceholder}
                    <Input value={memberTarget} onChange={(e) => setMemberTarget(e.target.value)} />
                  </label>
                  <label className="flex w-32 flex-col gap-1 text-xs">
                    {texts.sdx.adminOps.roleLabel}
                    <Select
                      size="sm"
                      value={memberRole}
                      onChange={(v) => setMemberRole(v as 'owner' | 'manager' | 'viewer')}
                      options={[
                        { value: 'owner', label: 'owner' },
                        { value: 'manager', label: 'manager' },
                        { value: 'viewer', label: 'viewer' },
                      ]}
                    />
                  </label>
                  <Button type="submit" size="sm" variant="primary" loading={busy}>
                    {texts.common.save}
                  </Button>
                </form>
              ) : null}
            </div>

            {canEdit ? (
              <div className="border-app-line flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                <Checkbox checked={forceDeleteArcade} onChange={setForceDeleteArcade} className="text-xs">
                  Force delete (including machines)
                </Checkbox>
                <Button size="sm" danger onClick={() => setDeleteArcadeOpen(true)}>
                  {texts.common.delete}
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}
      </Drawer>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title={arcT.createTitle} size="md">
        <form onSubmit={(e) => void handleCreateArcade(e)} className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm">
              {arcT.name}
              <Input value={createForm.name} onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })} required />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              {arcT.nickname}
              <Input value={createForm.nickname} onChange={(e) => setCreateForm({ ...createForm, nickname: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              {arcT.country}
              <Input maxLength={3} value={createForm.country} onChange={(e) => setCreateForm({ ...createForm, country: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              {arcT.region} ID
              <NumberInput value={createForm.regionId} onValueChange={(v) => setCreateForm({ ...createForm, regionId: v ?? 0 })} />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              {arcT.timezone}
              <Input value={createForm.timezone} onChange={(e) => setCreateForm({ ...createForm, timezone: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              {arcT.ip}
              <Input value={createForm.ip} onChange={(e) => setCreateForm({ ...createForm, ip: e.target.value })} />
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              {texts.common.cancel}
            </Button>
            <Button type="submit" variant="primary" loading={creating}>
              {texts.common.create}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={moveTarget !== null} onClose={() => setMoveTarget(null)} title={aT.moveMachine} size="sm">
        <form onSubmit={(e) => void handleMoveMachine(e)} className="flex flex-col gap-3">
          <Text className="font-mono text-xs">{moveTarget?.serial}</Text>
          <label className="flex flex-col gap-1 text-sm">
            Target Arcade ID
            <NumberInput min={1} value={moveToArcadeId} onValueChange={setMoveToArcadeId} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {texts.sdx.adminOps.audit.reason}
            <Input value={moveReason} onChange={(e) => setMoveReason(e.target.value)} />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setMoveTarget(null)}>
              {texts.common.cancel}
            </Button>
            <Button type="submit" variant="primary" loading={busy}>
              {texts.common.submit}
            </Button>
          </div>
        </form>
      </Modal>

      <DangerConfirmModal
        open={deleteArcadeOpen}
        onClose={() => setDeleteArcadeOpen(false)}
        title={texts.common.delete}
        action="delete_arcade"
        target={detail ? String(detail.id) : ''}
        targetSummary={detail?.name ?? ''}
        onConfirm={async (guard) => {
          if (!detail) return
          await sdxAdmin.adminDeleteArcade(detail.id, forceDeleteArcade, guard)
          setSelectedId(null)
          toast.add({ title: texts.common.saved, variant: 'success' })
          await qc.invalidateQueries({ queryKey: ['sdx-admin-arcades'] })
        }}
      />

      <DangerConfirmModal
        open={deleteMachineTarget !== null}
        onClose={() => setDeleteMachineTarget(null)}
        title={aT.forceDeleteMachine}
        action="delete_machine"
        target={deleteMachineTarget ? String(deleteMachineTarget.id) : ''}
        targetSummary={deleteMachineTarget?.serial ?? ''}
        onConfirm={async (guard) => {
          if (!deleteMachineTarget) return
          await sdxAdmin.adminForceDeleteMachine(deleteMachineTarget.id, guard)
          toast.add({ title: texts.common.saved, variant: 'success' })
          await refreshListAndDetail()
        }}
      />
    </div>
  )
}
