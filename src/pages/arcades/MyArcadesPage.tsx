import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Building2,
  Copy,
  Cpu,
  ExternalLink,
  KeyRound,
  Link2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react'
import { apiSdx, apiV2, ApiError } from '@/api/client'
import type {
  AllNetRegionsResp,
  ArcadeWritePayload,
  MachineWritePayload,
  SdxArcade,
  SdxArcadeMember,
  SdxMachine,
} from '@/api/types'
import { useI18n } from '@/lib/i18n'
import { fmtRelative, formatKeychip, normalizeKeychip } from '@/lib/format'
import { usePageEnter, useStaggerReveal } from '@/lib/motion'
import { PlayerAvatar } from '@/components/Avatar'
import { CountryCode } from '@/components/CountryCode'
import {
  Badge,
  Button,
  ConfirmDialog,
  Dialog,
  EmptyState,
  Field,
  Input,
  PageHeader,
  PageSkeleton,
  SectionHeader,
  Select,
  Switch,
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

const DEFAULT_ARCADE_FORM: ArcadeWritePayload = {
  name: '',
  nickname: '',
  country: 'JPN',
  regionId: 13,
  timezone: 'Asia/Tokyo',
  ip: '',
}

const DEFAULT_MACHINE_FORM: MachineWritePayload = {
  serial: '',
  gameId: 'SDEZ',
  board: 'ALLS UX',
  otaEnable: true,
  enabled: true,
  memo: '',
}

export function MyArcadesPage() {
  const { bi, locale, t } = useI18n()
  const qc = useQueryClient()
  const pageRef = useRef<HTMLDivElement>(null)
  const cardsRef = useRef<HTMLDivElement>(null)

  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [detailTab, setDetailTab] = useState('machines')

  // Edit assigned arcade modal (edit only — creation/deletion is admin-only)
  const [arcadeDialogOpen, setArcadeDialogOpen] = useState(false)
  const [editingArcade, setEditingArcade] = useState<SdxArcade | null>(null)
  const [arcadeForm, setArcadeForm] = useState<ArcadeWritePayload>(DEFAULT_ARCADE_FORM)

  // Machine / Keychip bind modal
  const [machineDialogOpen, setMachineDialogOpen] = useState(false)
  const [editingMachine, setEditingMachine] = useState<SdxMachine | null>(null)
  const [machineForm, setMachineForm] = useState<MachineWritePayload>(DEFAULT_MACHINE_FORM)
  const [deleteMachineTarget, setDeleteMachineTarget] = useState<SdxMachine | null>(null)
  const [deleteKeychipTarget, setDeleteKeychipTarget] = useState<string | null>(null)

  // Member modal
  const [memberDialogOpen, setMemberDialogOpen] = useState(false)
  const [memberUsername, setMemberUsername] = useState('')
  const [memberRole, setMemberRole] = useState<'owner' | 'manager' | 'viewer'>('manager')
  const [removeMemberTarget, setRemoveMemberTarget] = useState<SdxArcadeMember | null>(null)

  const regionsQuery = useQuery({
    queryKey: ['allnet', 'regions'],
    queryFn: () => apiSdx<AllNetRegionsResp>('/api/sdx/allnet/regions', { noAuth: true }),
    staleTime: 600_000,
  })

  const arcadesQuery = useQuery({
    queryKey: ['arcades', 'mine'],
    queryFn: async () => {
      const res = await apiSdx<{ arcades?: SdxArcade[] }>('/api/sdx/arcade/mine')
      return res.arcades ?? []
    },
  })

  const keychipsQuery = useQuery({
    queryKey: ['settings', 'keychips'],
    queryFn: () => apiV2<{ keychips?: string[] }>('/api/v2/user/keychip'),
  })

  const arcades = useMemo(() => arcadesQuery.data ?? [], [arcadesQuery.data])
  const activeArcade = useMemo(
    () => arcades.find((a) => a.id === selectedId) ?? arcades[0] ?? null,
    [arcades, selectedId],
  )
  const activeId = activeArcade?.id ?? null

  usePageEnter(pageRef, [arcadesQuery.isLoading])
  useStaggerReveal(cardsRef, '[data-animate]', [arcades.length])

  const machinesQuery = useQuery({
    queryKey: ['arcades', activeId, 'machines'],
    queryFn: async () => {
      const res = await apiSdx<{ machines?: SdxMachine[] }>(`/api/sdx/arcade/${activeId}/machines`)
      return res.machines ?? []
    },
    enabled: Boolean(activeId),
  })

  const membersQuery = useQuery({
    queryKey: ['arcades', activeId, 'members'],
    queryFn: async () => {
      const res = await apiSdx<{ members?: SdxArcadeMember[] }>(
        `/api/sdx/arcade/${activeId}/members`,
      )
      return res.members ?? []
    },
    enabled: Boolean(activeId),
  })

  const saveArcadeMutation = useMutation({
    mutationFn: () => {
      if (!editingArcade) throw new Error('No arcade selected')
      return apiSdx<SdxArcade>(`/api/sdx/arcade/${editingArcade.id}`, {
        method: 'PUT',
        body: arcadeForm,
      })
    },
    onSuccess: (saved) => {
      void qc.invalidateQueries({ queryKey: ['arcades'] })
      setSelectedId(saved.id)
      setArcadeDialogOpen(false)
      toast.success(bi('机厅已更新', 'Arcade updated'))
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('保存失败', 'Save failed'))
    },
  })

  const allocateKeychipMutation = useMutation({
    // Append-only: /api/v2 allocate (AquaDX) deletes every existing keychip,
    // which silently unbinds cabinets registered with an earlier one.
    mutationFn: () =>
      apiSdx<{ keychipId: string }>('/api/sdx/keychip/generate', { method: 'POST' }),
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ['settings', 'keychips'] })
      toast.success(`${bi('已生成 Keychip', 'Keychip generated')}: ${formatKeychip(res.keychipId)}`)
      if (activeId) {
        setEditingMachine(null)
        setMachineForm({ ...DEFAULT_MACHINE_FORM, serial: formatKeychip(res.keychipId) })
        setMachineDialogOpen(true)
      }
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('分配失败', 'Allocate failed'))
    },
  })

  const deleteKeychipMutation = useMutation({
    mutationFn: (keychipId: string) =>
      apiV2('/api/v2/user/keychip/delete', { query: { keychipId } }),
    onSuccess: () => {
      setDeleteKeychipTarget(null)
      void qc.invalidateQueries({ queryKey: ['settings', 'keychips'] })
      toast.success(bi('Keychip 已删除', 'Keychip deleted'))
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('删除失败', 'Delete failed'))
    },
  })

  const saveMachineMutation = useMutation({
    mutationFn: () => {
      if (!activeId) throw new Error('No arcade selected')
      return editingMachine
        ? apiSdx<SdxMachine>(`/api/sdx/arcade/${activeId}/machines/${editingMachine.id}`, {
            method: 'PATCH',
            body: machineForm,
          })
        : apiSdx<SdxMachine>(`/api/sdx/arcade/${activeId}/machines`, {
            method: 'POST',
            body: machineForm,
          })
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['arcades', activeId, 'machines'] })
      void qc.invalidateQueries({ queryKey: ['arcades', 'mine'] })
      setMachineDialogOpen(false)
      toast.success(editingMachine ? bi('机台已更新', 'Machine updated') : bi('机台已绑定', 'Keychip bound'))
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('保存失败', 'Save failed'))
    },
  })

  const toggleMachineMutation = useMutation({
    mutationFn: ({ mid, patch }: { mid: number; patch: Partial<MachineWritePayload> }) =>
      apiSdx<SdxMachine>(`/api/sdx/arcade/${activeId}/machines/${mid}`, {
        method: 'PATCH',
        body: patch,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['arcades', activeId, 'machines'] })
      toast.success(bi('已更新', 'Updated'))
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('更新失败', 'Update failed'))
    },
  })

  const deleteMachineMutation = useMutation({
    mutationFn: (mid: number) =>
      apiSdx(`/api/sdx/arcade/${activeId}/machines/${mid}`, { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['arcades', activeId, 'machines'] })
      void qc.invalidateQueries({ queryKey: ['arcades', 'mine'] })
      setDeleteMachineTarget(null)
      toast.success(bi('机台已解绑', 'Machine removed'))
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('删除失败', 'Delete failed'))
    },
  })

  const addMemberMutation = useMutation({
    mutationFn: () =>
      apiSdx(`/api/sdx/arcade/${activeId}/members`, {
        method: 'POST',
        body: { username: memberUsername.trim(), role: memberRole },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['arcades', activeId, 'members'] })
      setMemberDialogOpen(false)
      setMemberUsername('')
      toast.success(bi('成员已添加', 'Member added'))
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('添加失败', 'Add failed'))
    },
  })

  const removeMemberMutation = useMutation({
    mutationFn: (auId: number) =>
      apiSdx(`/api/sdx/arcade/${activeId}/members/${auId}`, { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['arcades', activeId, 'members'] })
      setRemoveMemberTarget(null)
      toast.success(bi('成员已移除', 'Member removed'))
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('移除失败', 'Remove failed'))
    },
  })

  if (arcadesQuery.isLoading) return <PageSkeleton />

  const openEditArcade = (a: SdxArcade) => {
    setEditingArcade(a)
    setArcadeForm({
      name: a.name,
      nickname: a.nickname,
      country: a.country,
      regionId: a.regionId,
      timezone: a.timezone,
      ip: a.ip ?? '',
    })
    setArcadeDialogOpen(true)
  }

  const openBindMachine = (prefillSerial = '') => {
    setEditingMachine(null)
    setMachineForm({ ...DEFAULT_MACHINE_FORM, serial: prefillSerial })
    setMachineDialogOpen(true)
  }

  const openEditMachine = (m: SdxMachine) => {
    setEditingMachine(m)
    setMachineForm({
      serial: m.serial,
      gameId: m.gameId ?? 'SDEZ',
      board: m.board ?? '',
      otaEnable: m.otaEnable,
      enabled: m.enabled,
      memo: m.memo ?? '',
    })
    setMachineDialogOpen(true)
  }

  const copySerial = (serial: string) => {
    void navigator.clipboard?.writeText(formatKeychip(serial))
    toast.success(t('common.copied'))
  }

  const countryOptions = (regionsQuery.data?.countries ?? [{ code: 'JPN', name: 'Japan' }]).map(
    (c) => ({ value: c.code, label: `${c.name} (${c.code})` }),
  )
  const regionList = regionsQuery.data?.regions?.[arcadeForm.country ?? 'JPN'] ?? []
  const machines = machinesQuery.data ?? activeArcade?.machines ?? []
  const members = membersQuery.data ?? activeArcade?.members ?? []
  const keychips = keychipsQuery.data?.keychips ?? []

  const machineBySerial = new Map<string, SdxMachine>()
  for (const m of machines) {
    machineBySerial.set(normalizeKeychip(m.serial), m)
  }
  const unboundKeychips = keychips.filter((kc) => !machineBySerial.has(normalizeKeychip(kc)))

  const canManageArcade =
    activeArcade?.role === 'owner' ||
    activeArcade?.role === 'manager' ||
    Boolean(activeArcade?.isAdminAccess)

  return (
    <div ref={pageRef} className="space-y-6">
      <PageHeader
        title={t('nav.arcades')}
        badge={<Badge mono>{arcades.length}</Badge>}
      />

      {arcades.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-6 w-6" />}
          title={bi('暂无已分配机厅', 'No assigned arcades')}
          description={bi('机厅由管理员创建并分配', 'Arcades are created and assigned by admins')}
        />
      ) : (
        <div className="space-y-6">
          {/* Assigned Arcade selector strip */}
          <div ref={cardsRef} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {arcades.map((arcade) => {
              const selected = arcade.id === activeId
              const unitCount = arcade.machineCount ?? arcade.machines?.length ?? 0
              const onlineCount = (arcade.machines ?? []).filter((m) => m.online).length
              return (
                <button
                  key={arcade.id}
                  data-animate
                  type="button"
                  onClick={() => setSelectedId(arcade.id)}
                  className={`text-left rounded-lg border p-3.5 transition-colors cursor-pointer ${
                    selected
                      ? 'border-fg bg-surface-subtle/70'
                      : 'border-border bg-surface hover:border-border-strong'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold tracking-tight text-fg truncate">
                      {arcade.name}
                    </span>
                    <Badge mono>#{arcade.placeId}</Badge>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-fg-subtle">
                    <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                      <CountryCode code={arcade.country} textClassName="font-normal tracking-normal" />
                      {arcade.regionName0 ? <span className="truncate">{arcade.regionName0}</span> : null}
                    </span>
                    <span className="inline-flex items-center gap-1.5 tabular-nums shrink-0">
                      {onlineCount > 0 ? (
                        <span className="h-1.5 w-1.5 rounded-full bg-success" />
                      ) : null}
                      {unitCount} {bi('台', 'units')}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>

          {/* Active Assigned Arcade Detail */}
          {activeArcade ? (
            <div className="space-y-4 pt-2 border-t border-border">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <h2 className="text-base font-semibold tracking-tight text-fg truncate">
                    {activeArcade.name}
                  </h2>
                  <Badge mono>#{activeArcade.placeId}</Badge>
                  {activeArcade.role ? <Badge tone="info">{activeArcade.role}</Badge> : null}
                  <span className="text-xs text-fg-subtle">{activeArcade.timezone}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Link to={`/arcades/${activeArcade.id}`}>
                    <Button variant="outline" size="xs">
                      <ExternalLink className="h-3.5 w-3.5" />
                      {bi('公开页', 'Public')}
                    </Button>
                  </Link>
                  {canManageArcade ? (
                    <Button variant="outline" size="xs" onClick={() => openEditArcade(activeArcade)}>
                      <Pencil className="h-3.5 w-3.5" />
                      {t('common.edit')}
                    </Button>
                  ) : null}
                </div>
              </div>

              <Tabs value={detailTab} onValueChange={setDetailTab}>
                <TabList>
                  <Tab value="machines" badge={machines.length}>
                    <Cpu className="h-3.5 w-3.5" />
                    {bi('机台', 'Machines')}
                  </Tab>
                  <Tab value="keychips" badge={keychips.length}>
                    <KeyRound className="h-3.5 w-3.5" />
                    Keychips
                  </Tab>
                  <Tab value="members" badge={members.length}>
                    <Users className="h-3.5 w-3.5" />
                    {bi('成员', 'Members')}
                  </Tab>
                </TabList>

                <TabPanel value="machines" className="space-y-3">
                  <SectionHeader
                    title={bi('已绑定机台', 'Bound Machines')}
                    action={
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="xs"
                          loading={allocateKeychipMutation.isPending}
                          onClick={() => allocateKeychipMutation.mutate()}
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          {bi('新建 Keychip', 'New Keychip')}
                        </Button>
                        <Button variant="primary" size="xs" onClick={() => openBindMachine()}>
                          <Plus className="h-3.5 w-3.5" />
                          {bi('绑定 Keychip', 'Bind Keychip')}
                        </Button>
                      </div>
                    }
                  />

                  {machines.length === 0 ? (
                    <EmptyState
                      icon={<Cpu className="h-5 w-5" />}
                      title={bi('暂无绑定机台', 'No bound machines')}
                      action={
                        <Button
                          variant="primary"
                          size="xs"
                          loading={allocateKeychipMutation.isPending}
                          onClick={() => allocateKeychipMutation.mutate()}
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          {bi('新建 Keychip', 'New Keychip')}
                        </Button>
                      }
                    />
                  ) : (
                    <Table>
                      <TableHead>
                        <TableRow>
                          <TableHeader>{t('common.status')}</TableHeader>
                          <TableHeader>Keychip</TableHeader>
                          <TableHeader>{bi('游戏 / 主板', 'Game / Board')}</TableHeader>
                          <TableHeader>OTA</TableHeader>
                          <TableHeader>{bi('启用', 'Enabled')}</TableHeader>
                          <TableHeader>{bi('最近在线', 'Last Seen')}</TableHeader>
                          <TableHeader className="text-right">{t('common.actions')}</TableHeader>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {machines.map((m) => (
                          <TableRow key={m.id}>
                            <TableCell>
                              <span className="inline-flex items-center gap-1.5 text-xs">
                                <span
                                  className={`h-2 w-2 rounded-full ${
                                    m.online ? 'bg-success' : 'bg-fg-subtle/40'
                                  }`}
                                />
                                {m.online ? t('common.online') : t('common.offline')}
                              </span>
                            </TableCell>
                            <TableCell>
                              <div className="inline-flex items-center gap-1.5">
                                <span className="font-mono text-xs tabular-nums">{formatKeychip(m.serial)}</span>
                                <Button
                                  variant="ghost"
                                  size="xs"
                                  onClick={() => copySerial(m.serial)}
                                  title={t('common.copy')}
                                >
                                  <Copy className="h-3 w-3 text-fg-subtle" />
                                </Button>
                              </div>
                            </TableCell>
                            <TableCell className="text-xs">
                              <span className="font-mono font-medium">
                                {m.lastGame || m.gameId || '—'}
                              </span>
                              {m.board ? (
                                <span className="ml-1.5 text-fg-subtle">{m.board}</span>
                              ) : null}
                            </TableCell>
                            <TableCell>
                              <Switch
                                checked={m.otaEnable}
                                onCheckedChange={(v) =>
                                  toggleMachineMutation.mutate({ mid: m.id, patch: { otaEnable: v } })
                                }
                                label={`OTA ${m.serial}`}
                              />
                            </TableCell>
                            <TableCell>
                              <Switch
                                checked={m.enabled}
                                onCheckedChange={(v) =>
                                  toggleMachineMutation.mutate({ mid: m.id, patch: { enabled: v } })
                                }
                                label={`${t('common.enabled')} ${m.serial}`}
                              />
                            </TableCell>
                            <TableCell className="text-xs text-fg-subtle tabular-nums whitespace-nowrap">
                              {fmtRelative(m.lastSeen, locale)}
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="inline-flex items-center gap-1">
                                <Button
                                  variant="ghost"
                                  size="xs"
                                  onClick={() => openEditMachine(m)}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="xs"
                                  className="text-danger hover:text-danger"
                                  onClick={() => setDeleteMachineTarget(m)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </TabPanel>

                <TabPanel value="keychips" className="space-y-3">
                  <SectionHeader
                    title={bi('我的 Keychip', 'My Keychips')}
                    action={
                      <Button
                        variant="primary"
                        size="xs"
                        loading={allocateKeychipMutation.isPending}
                        onClick={() => allocateKeychipMutation.mutate()}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        {bi('新建 Keychip', 'New Keychip')}
                      </Button>
                    }
                  />

                  {keychips.length === 0 ? (
                    <EmptyState
                      icon={<KeyRound className="h-5 w-5" />}
                      title={bi('暂无 Keychip', 'No keychips')}
                      action={
                        <Button
                          variant="primary"
                          size="xs"
                          loading={allocateKeychipMutation.isPending}
                          onClick={() => allocateKeychipMutation.mutate()}
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          {bi('新建 Keychip', 'New Keychip')}
                        </Button>
                      }
                    />
                  ) : (
                    <Table>
                      <TableHead>
                        <TableRow>
                          <TableHeader>Keychip ID</TableHeader>
                          <TableHeader>{bi('绑定状态', 'Binding')}</TableHeader>
                          <TableHeader className="text-right">{t('common.actions')}</TableHeader>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {keychips.map((kc) => {
                          const bound = machineBySerial.get(normalizeKeychip(kc))
                          return (
                            <TableRow key={kc}>
                              <TableCell className="font-mono text-xs tabular-nums">{formatKeychip(kc)}</TableCell>
                              <TableCell>
                                {bound ? (
                                  <span className="inline-flex items-center gap-1.5 text-xs">
                                    <span
                                      className={`h-2 w-2 rounded-full ${
                                        bound.online ? 'bg-success' : 'bg-fg-subtle/40'
                                      }`}
                                    />
                                    <span className="font-medium text-fg">
                                      {bound.gameId || '—'}
                                    </span>
                                    <span className="text-fg-subtle">
                                      {bound.online ? t('common.online') : t('common.offline')}
                                    </span>
                                  </span>
                                ) : (
                                  <Badge tone="neutral">{bi('未绑定', 'Unbound')}</Badge>
                                )}
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="inline-flex items-center gap-1">
                                  {!bound ? (
                                    <Button
                                      variant="outline"
                                      size="xs"
                                      onClick={() => openBindMachine(kc)}
                                    >
                                      <Link2 className="h-3.5 w-3.5" />
                                      {bi('绑定', 'Bind')}
                                    </Button>
                                  ) : null}
                                  <Button
                                    variant="ghost"
                                    size="xs"
                                    onClick={() => copySerial(kc)}
                                    title={t('common.copy')}
                                  >
                                    <Copy className="h-3.5 w-3.5" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="xs"
                                    className="text-danger hover:text-danger"
                                    onClick={() => setDeleteKeychipTarget(kc)}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          )
                        })}
                      </TableBody>
                    </Table>
                  )}
                </TabPanel>

                <TabPanel value="members" className="space-y-3">
                  <SectionHeader
                    title={bi('机厅成员', 'Members')}
                    action={
                      canManageArcade ? (
                        <Button variant="primary" size="xs" onClick={() => setMemberDialogOpen(true)}>
                          <UserPlus className="h-3.5 w-3.5" />
                          {bi('添加成员', 'Add Member')}
                        </Button>
                      ) : undefined
                    }
                  />

                  {members.length === 0 ? (
                    <EmptyState title={t('common.empty')} />
                  ) : (
                    <Table>
                      <TableHead>
                        <TableRow>
                          <TableHeader>{t('auth.username')}</TableHeader>
                          <TableHeader>{bi('角色', 'Role')}</TableHeader>
                          <TableHeader className="text-right">{t('common.actions')}</TableHeader>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {members.map((mem) => (
                          <TableRow key={mem.auId}>
                            <TableCell>
                              <div className="flex items-center gap-2.5">
                                <PlayerAvatar
                                  name={mem.displayName || mem.username}
                                  username={mem.username}
                                  profilePicture={mem.profilePicture}
                                  preferPortrait
                                  size="xs"
                                />
                                <span className="font-medium text-fg">
                                  {mem.displayName || mem.username}
                                </span>
                                <span className="text-xs font-mono text-fg-subtle">
                                  @{mem.username}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge tone={mem.role === 'owner' ? 'accent' : 'neutral'}>
                                {mem.role}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              {canManageArcade && mem.role !== 'owner' ? (
                                <Button
                                  variant="ghost"
                                  size="xs"
                                  className="text-danger hover:text-danger"
                                  onClick={() => setRemoveMemberTarget(mem)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  {t('common.remove')}
                                </Button>
                              ) : null}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </TabPanel>
              </Tabs>
            </div>
          ) : null}
        </div>
      )}

      {/* Edit Assigned Arcade Dialog */}
      <Dialog
        open={arcadeDialogOpen}
        onClose={() => setArcadeDialogOpen(false)}
        title={bi('编辑机厅', 'Edit Arcade')}
        size="md"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setArcadeDialogOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={saveArcadeMutation.isPending}
              disabled={!arcadeForm.name.trim()}
              onClick={() => saveArcadeMutation.mutate()}
            >
              {t('common.save')}
            </Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label={bi('名称', 'Name')} htmlFor="arc-name" required>
              <Input
                id="arc-name"
                value={arcadeForm.name}
                onChange={(e) => setArcadeForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Akiba Game Center"
              />
            </Field>
            <Field label={bi('简称', 'Nickname')} htmlFor="arc-nick">
              <Input
                id="arc-nick"
                value={arcadeForm.nickname ?? ''}
                onChange={(e) => setArcadeForm((f) => ({ ...f, nickname: e.target.value }))}
                placeholder="AKIBA"
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label={bi('国家', 'Country')} htmlFor="arc-country">
              <Select
                id="arc-country"
                value={arcadeForm.country ?? 'JPN'}
                onChange={(e) => {
                  const country = e.target.value
                  const firstReg = regionsQuery.data?.regions?.[country]?.[0]?.id ?? 1
                  setArcadeForm((f) => ({ ...f, country, regionId: firstReg }))
                }}
                options={countryOptions}
              />
            </Field>
            <Field label={bi('地区', 'Region')} htmlFor="arc-region">
              {regionList.length > 0 ? (
                <Select
                  id="arc-region"
                  value={String(arcadeForm.regionId ?? regionList[0].id)}
                  onChange={(e) =>
                    setArcadeForm((f) => ({ ...f, regionId: Number(e.target.value) }))
                  }
                  options={regionList.map((r) => ({ value: String(r.id), label: r.name }))}
                />
              ) : (
                <Input
                  id="arc-region"
                  type="number"
                  value={String(arcadeForm.regionId ?? 1)}
                  onChange={(e) =>
                    setArcadeForm((f) => ({ ...f, regionId: Number(e.target.value) }))
                  }
                />
              )}
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label={bi('时区', 'Timezone')} htmlFor="arc-tz">
              <Input
                id="arc-tz"
                value={arcadeForm.timezone ?? ''}
                onChange={(e) => setArcadeForm((f) => ({ ...f, timezone: e.target.value }))}
                placeholder="Asia/Tokyo"
              />
            </Field>
            <Field label="IP" htmlFor="arc-ip">
              <Input
                id="arc-ip"
                className="font-mono"
                value={arcadeForm.ip ?? ''}
                onChange={(e) => setArcadeForm((f) => ({ ...f, ip: e.target.value }))}
                placeholder="203.0.113.10"
              />
            </Field>
          </div>
        </div>
      </Dialog>

      {/* Bind / Edit Machine Dialog */}
      <Dialog
        open={machineDialogOpen}
        onClose={() => setMachineDialogOpen(false)}
        title={editingMachine ? bi('编辑机台', 'Edit Machine') : bi('绑定 Keychip 到机厅', 'Bind Keychip')}
        size="md"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setMachineDialogOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={saveMachineMutation.isPending}
              disabled={!machineForm.serial?.trim()}
              onClick={() => saveMachineMutation.mutate()}
            >
              {t('common.save')}
            </Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <Field label="Keychip / Serial" htmlFor="mach-serial" required>
            <Input
              id="mach-serial"
              className="font-mono"
              value={machineForm.serial ?? ''}
              onChange={(e) => setMachineForm((f) => ({ ...f, serial: e.target.value }))}
              placeholder="A63E-01A88888888"
            />
          </Field>
          {!editingMachine && unboundKeychips.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-fg-subtle">{bi('未绑定：', 'Unbound:')}</span>
              {unboundKeychips.map((kc) => (
                <button
                  key={kc}
                  type="button"
                  onClick={() => setMachineForm((f) => ({ ...f, serial: formatKeychip(kc) }))}
                  className={`rounded border px-2 py-0.5 font-mono text-[11px] transition-colors cursor-pointer ${
                    normalizeKeychip(machineForm.serial) === normalizeKeychip(kc)
                      ? 'border-fg bg-surface-subtle text-fg'
                      : 'border-border bg-surface text-fg-muted hover:border-border-strong'
                  }`}
                >
                  {formatKeychip(kc)}
                </button>
              ))}
            </div>
          ) : null}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Game ID" htmlFor="mach-game">
              <Select
                id="mach-game"
                value={machineForm.gameId ?? 'SDEZ'}
                onChange={(e) => setMachineForm((f) => ({ ...f, gameId: e.target.value }))}
                options={[
                  { value: 'SDEZ', label: 'maimai DX (SDEZ)' },
                  { value: 'SDHD', label: 'CHUNITHM (SDHD)' },
                  { value: 'SDDT', label: 'O.N.G.E.K.I. (SDDT)' },
                  { value: 'SDEY', label: 'WACCA (SDEY)' },
                ]}
              />
            </Field>
            <Field label={bi('主板', 'Board')} htmlFor="mach-board">
              <Input
                id="mach-board"
                value={machineForm.board ?? ''}
                onChange={(e) => setMachineForm((f) => ({ ...f, board: e.target.value }))}
                placeholder="ALLS UX"
              />
            </Field>
          </div>
          <Field label={bi('备注', 'Memo')} htmlFor="mach-memo">
            <Input
              id="mach-memo"
              value={machineForm.memo ?? ''}
              onChange={(e) => setMachineForm((f) => ({ ...f, memo: e.target.value }))}
            />
          </Field>
          <div className="flex items-center justify-between pt-1">
            <span className="text-xs font-medium text-fg-muted">OTA</span>
            <Switch
              checked={Boolean(machineForm.otaEnable)}
              onCheckedChange={(v) => setMachineForm((f) => ({ ...f, otaEnable: v }))}
              label="OTA"
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-fg-muted">{t('common.enabled')}</span>
            <Switch
              checked={Boolean(machineForm.enabled)}
              onCheckedChange={(v) => setMachineForm((f) => ({ ...f, enabled: v }))}
            label={t('common.enabled')} />
          </div>
        </div>
      </Dialog>

      {/* Add Member Dialog */}
      <Dialog
        open={memberDialogOpen}
        onClose={() => setMemberDialogOpen(false)}
        title={bi('添加机厅成员', 'Add Member')}
        size="sm"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setMemberDialogOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={addMemberMutation.isPending}
              disabled={!memberUsername.trim()}
              onClick={() => addMemberMutation.mutate()}
            >
              {t('common.add')}
            </Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <Field label={t('auth.username')} htmlFor="mem-user" required>
            <Input
              id="mem-user"
              value={memberUsername}
              onChange={(e) => setMemberUsername(e.target.value)}
              placeholder="arisu"
            />
          </Field>
          <Field label={bi('角色', 'Role')} htmlFor="mem-role">
            <Select
              id="mem-role"
              value={memberRole}
              onChange={(e) =>
                setMemberRole(e.target.value as 'owner' | 'manager' | 'viewer')
              }
              options={[
                { value: 'manager', label: 'manager' },
                { value: 'viewer', label: 'viewer' },
                { value: 'owner', label: 'owner' },
              ]}
            />
          </Field>
        </div>
      </Dialog>

      {/* Confirm Delete Machine */}
      <ConfirmDialog
        open={Boolean(deleteMachineTarget)}
        onClose={() => setDeleteMachineTarget(null)}
        onConfirm={() => {
          if (deleteMachineTarget) deleteMachineMutation.mutate(deleteMachineTarget.id)
        }}
        title={bi('解绑机台', 'Remove Machine')}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        danger
        loading={deleteMachineMutation.isPending}
      >
        <p className="text-xs font-mono text-fg-muted">{deleteMachineTarget?.serial}</p>
      </ConfirmDialog>

      {/* Confirm Delete Keychip */}
      <ConfirmDialog
        open={Boolean(deleteKeychipTarget)}
        onClose={() => setDeleteKeychipTarget(null)}
        onConfirm={() => {
          if (deleteKeychipTarget) deleteKeychipMutation.mutate(deleteKeychipTarget)
        }}
        title={bi('删除 Keychip', 'Delete Keychip')}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        danger
        loading={deleteKeychipMutation.isPending}
      >
        <p className="text-xs font-mono text-fg-muted">{deleteKeychipTarget}</p>
      </ConfirmDialog>

      {/* Confirm Remove Member */}
      <ConfirmDialog
        open={Boolean(removeMemberTarget)}
        onClose={() => setRemoveMemberTarget(null)}
        onConfirm={() => {
          if (removeMemberTarget) removeMemberMutation.mutate(removeMemberTarget.auId)
        }}
        title={bi('移除成员', 'Remove Member')}
        confirmLabel={t('common.remove')}
        cancelLabel={t('common.cancel')}
        danger
        loading={removeMemberMutation.isPending}
      >
        <p className="text-xs text-fg-muted">@{removeMemberTarget?.username}</p>
      </ConfirmDialog>
    </div>
  )
}
