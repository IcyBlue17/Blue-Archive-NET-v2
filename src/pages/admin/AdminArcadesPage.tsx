import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  Building2,
  Cpu,
  Edit3,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings2,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react'
import { apiSdx } from '@/api/client'
import type {
  ArcadeWritePayload,
  MachineWritePayload,
  PaginatedResp,
  SdxAdminArcadeItem,
  SdxAdminUserSummary,
  SdxArcade,
  SdxArcadeConflictsResp,
  SdxArcadeMember,
  SdxMachine,
  SdxPlacePoliciesResp,
} from '@/api/types'
import { useI18n } from '@/lib/i18n'
import { CountryCode } from '@/components/CountryCode'
import { fmtDateTime } from '@/lib/format'
import { usePageEnter, useStaggerReveal } from '@/lib/motion'
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Dialog,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Pagination,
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

const EMPTY_ARCADE: ArcadeWritePayload = {
  name: '',
  nickname: '',
  country: 'JPN',
  regionId: 13,
  regionName0: 'Tokyo',
  timezone: 'Asia/Tokyo',
  ip: '',
}

export function AdminArcadesPage() {
  const { bi, t } = useI18n()
  const qc = useQueryClient()
  const pageRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const [tab, setTab] = useState<'arcades' | 'policies' | 'conflicts'>('arcades')

  // Arcades list
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const [editModal, setEditModal] = useState<{ mode: 'create' | 'edit'; id?: number; form: ArcadeWritePayload } | null>(
    null,
  )
  const [savingArcade, setSavingArcade] = useState(false)
  const [deleteArcade, setDeleteArcade] = useState<SdxAdminArcadeItem | null>(null)

  // Machines modal
  const [machinesArcadeId, setMachinesArcadeId] = useState<number | null>(null)
  const [newMachine, setNewMachine] = useState<MachineWritePayload>({ serial: '', gameId: 'SDEZ', board: 'ALLS UX' })
  const [addingMachine, setAddingMachine] = useState(false)
  const [deleteMachine, setDeleteMachine] = useState<SdxMachine | null>(null)

  // Members / Assign Users modal
  const [membersArcadeId, setMembersArcadeId] = useState<number | null>(null)
  const [assignAuId, setAssignAuId] = useState('')
  const [assignRole, setAssignRole] = useState<'owner' | 'manager' | 'viewer'>('owner')
  const [assigningMember, setAssigningMember] = useState(false)
  const [removeMemberTarget, setRemoveMemberTarget] = useState<SdxArcadeMember | null>(null)
  const [removingMember, setRemovingMember] = useState(false)

  // Policies state
  const [policyForm, setPolicyForm] = useState({
    requireMachine: false,
    checkIp: false,
    strictIp: false,
    placeId: '',
    placeName: '',
    country: '',
    region0: '',
    reason: '',
  })
  const [savingPolicy, setSavingPolicy] = useState(false)

  const arcadesQuery = useQuery({
    queryKey: ['admin', 'arcades', q, page],
    queryFn: () =>
      apiSdx<PaginatedResp<SdxAdminArcadeItem>>('/api/sdx/admin/arcade', {
        query: { q: q.trim() || undefined, page, size: 20 },
      }),
    enabled: tab === 'arcades',
  })

  usePageEnter(pageRef)
  useStaggerReveal(listRef, '[data-animate]', [tab, arcadesQuery.data?.items.length, page])

  const activeDetailId = machinesArcadeId ?? membersArcadeId
  const arcadeDetailQuery = useQuery({
    queryKey: ['admin', 'arcade', activeDetailId],
    queryFn: () => apiSdx<SdxArcade>(`/api/sdx/admin/arcade/${activeDetailId}`),
    enabled: activeDetailId !== null,
  })

  const adminUsersQuery = useQuery({
    queryKey: ['admin', 'users', 'assign-picker'],
    queryFn: () =>
      apiSdx<PaginatedResp<SdxAdminUserSummary>>('/api/sdx/admin/users', {
        query: { page: 0, size: 50 },
      }),
    enabled: membersArcadeId !== null,
    staleTime: 60_000,
  })

  const policiesQuery = useQuery({
    queryKey: ['admin', 'arcade-policies'],
    queryFn: () => apiSdx<SdxPlacePoliciesResp>('/api/sdx/admin/arcade/policies'),
    enabled: tab === 'policies',
  })

  const conflictsQuery = useQuery({
    queryKey: ['admin', 'arcade-conflicts'],
    queryFn: () => apiSdx<SdxArcadeConflictsResp>('/api/sdx/admin/arcade/conflicts'),
    enabled: tab === 'conflicts',
  })

  useEffect(() => {
    if (policiesQuery.data) {
      setPolicyForm({
        requireMachine: policiesQuery.data.policy.requireMachine,
        checkIp: policiesQuery.data.policy.checkIp,
        strictIp: policiesQuery.data.policy.strictIp,
        placeId: policiesQuery.data.defaults.placeId ?? '',
        placeName: policiesQuery.data.defaults.placeName ?? '',
        country: policiesQuery.data.defaults.country ?? '',
        region0: policiesQuery.data.defaults.region0 ?? '',
        reason: '',
      })
    }
  }, [policiesQuery.data])

  const handleSaveArcade = async () => {
    if (!editModal) return
    if (!editModal.form.name.trim()) {
      toast.error(bi('请输入机厅名称', 'Arcade name is required'))
      return
    }
    setSavingArcade(true)
    try {
      if (editModal.mode === 'create') {
        await apiSdx<SdxArcade>('/api/sdx/admin/arcade', { method: 'POST', body: editModal.form })
        toast.success(bi('机厅已创建', 'Arcade created'))
      } else if (editModal.id != null) {
        await apiSdx<SdxArcade>(`/api/sdx/admin/arcade/${editModal.id}`, { method: 'PUT', body: editModal.form })
        toast.success(bi('机厅已更新', 'Arcade updated'))
      }
      setEditModal(null)
      void qc.invalidateQueries({ queryKey: ['admin', 'arcades'] })
      void qc.invalidateQueries({ queryKey: ['arcades'] })
    } catch (err) {
      toast.error(errMsg(err))
    } finally {
      setSavingArcade(false)
    }
  }

  const handleAddMachine = async () => {
    if (machinesArcadeId === null || !newMachine.serial?.trim()) {
      toast.error(bi('请输入机台序列号', 'Machine serial is required'))
      return
    }
    setAddingMachine(true)
    try {
      await apiSdx<SdxMachine>(`/api/sdx/admin/arcade/${machinesArcadeId}/machines`, {
        method: 'POST',
        body: newMachine,
      })
      toast.success(bi('已添加机台', 'Machine added'))
      setNewMachine({ serial: '', gameId: 'SDEZ', board: 'ALLS UX' })
      void qc.invalidateQueries({ queryKey: ['admin', 'arcade', machinesArcadeId] })
      void qc.invalidateQueries({ queryKey: ['admin', 'arcades'] })
      void qc.invalidateQueries({ queryKey: ['arcades'] })
    } catch (err) {
      toast.error(errMsg(err))
    } finally {
      setAddingMachine(false)
    }
  }

  const handleAssignMember = async () => {
    if (membersArcadeId === null) return
    const parsedAuId = Number(assignAuId.trim())
    if (!Number.isFinite(parsedAuId) || parsedAuId <= 0) {
      toast.error(bi('请选择或输入有效的用户 ID', 'Select a user or enter a valid auId'))
      return
    }
    const pickedUser = adminUsersQuery.data?.items.find((u) => u.auId === parsedAuId)
    setAssigningMember(true)
    try {
      await apiSdx(`/api/sdx/admin/arcade/${membersArcadeId}/member`, {
        method: 'POST',
        body: {
          auId: parsedAuId,
          username: pickedUser?.username,
          role: assignRole,
        },
      })
      toast.success(bi('已分配用户', 'User assigned'))
      setAssignAuId('')
      void qc.invalidateQueries({ queryKey: ['admin', 'arcade', membersArcadeId] })
      void qc.invalidateQueries({ queryKey: ['admin', 'arcades'] })
      void qc.invalidateQueries({ queryKey: ['arcades'] })
    } catch (err) {
      toast.error(errMsg(err))
    } finally {
      setAssigningMember(false)
    }
  }

  const handleRemoveMember = async () => {
    if (membersArcadeId === null || !removeMemberTarget) return
    setRemovingMember(true)
    try {
      await apiSdx(`/api/sdx/admin/arcade/${membersArcadeId}/member/${removeMemberTarget.auId}`, {
        method: 'DELETE',
      })
      toast.success(bi('成员已移除', 'Member removed'))
      setRemoveMemberTarget(null)
      void qc.invalidateQueries({ queryKey: ['admin', 'arcade', membersArcadeId] })
      void qc.invalidateQueries({ queryKey: ['admin', 'arcades'] })
      void qc.invalidateQueries({ queryKey: ['arcades'] })
    } catch (err) {
      toast.error(errMsg(err))
    } finally {
      setRemovingMember(false)
    }
  }

  const handleSavePolicies = async () => {
    setSavingPolicy(true)
    try {
      await apiSdx('/api/sdx/admin/arcade/policies', {
        method: 'PUT',
        reason: policyForm.reason.trim() || undefined,
        body: {
          requireMachine: policyForm.requireMachine,
          checkIp: policyForm.checkIp,
          strictIp: policyForm.strictIp,
          placeId: policyForm.placeId || undefined,
          placeName: policyForm.placeName || undefined,
          country: policyForm.country || undefined,
          region0: policyForm.region0 || undefined,
          reason: policyForm.reason.trim() || undefined,
        },
      })
      toast.success(bi('策略已保存', 'Policies saved'))
      void qc.invalidateQueries({ queryKey: ['admin', 'arcade-policies'] })
    } catch (err) {
      toast.error(errMsg(err))
    } finally {
      setSavingPolicy(false)
    }
  }

  return (
    <div ref={pageRef} className="space-y-4">
      <PageHeader
        title={t('admin.arcades')}
        actions={
          tab === 'arcades' ? (
            <>
              <Button
                size="sm"
                variant="outline"
                loading={arcadesQuery.isFetching}
                onClick={() => void arcadesQuery.refetch()}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {t('common.refresh')}
              </Button>
              <Button
                size="sm"
                variant="primary"
                onClick={() => setEditModal({ mode: 'create', form: { ...EMPTY_ARCADE } })}
              >
                <Plus className="h-3.5 w-3.5" />
                {bi('新建机厅', 'New Arcade')}
              </Button>
            </>
          ) : tab === 'conflicts' ? (
            <Button
              size="sm"
              variant="outline"
              loading={conflictsQuery.isFetching}
              onClick={() => void conflictsQuery.refetch()}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {bi('重新检测', 'Recheck')}
            </Button>
          ) : undefined
        }
      />

      <Tabs value={tab} onValueChange={(v) => setTab(v as 'arcades' | 'policies' | 'conflicts')}>
        <TabList>
          <Tab value="arcades" badge={arcadesQuery.data?.total}>
            <Building2 className="h-3.5 w-3.5" />
            {bi('机厅列表', 'Arcades')}
          </Tab>
          <Tab value="policies">
            <Settings2 className="h-3.5 w-3.5" />
            {bi('全局策略', 'Policies')}
          </Tab>
          <Tab value="conflicts" badge={conflictsQuery.data?.totalIssues}>
            <AlertTriangle className="h-3.5 w-3.5" />
            {bi('冲突检测', 'Conflicts')}
          </Tab>
        </TabList>

        {/* Arcades Tab */}
        <TabPanel value="arcades" className="space-y-4">
          <div className="w-full max-w-sm">
            <Input
              leadingIcon={<Search className="h-3.5 w-3.5" />}
              placeholder={bi('搜索机厅名 / Place ID...', 'Search arcade name or Place ID...')}
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                setPage(0)
              }}
            />
          </div>

          {arcadesQuery.isLoading ? (
            <TableSkeleton rows={6} cols={7} />
          ) : !arcadesQuery.data || arcadesQuery.data.items.length === 0 ? (
            <EmptyState title={t('common.empty')} />
          ) : (
            <div ref={listRef} className="space-y-4">
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeader>Place ID</TableHeader>
                    <TableHeader>{bi('名称', 'Name')}</TableHeader>
                    <TableHeader>{bi('地区 / 时区', 'Region / TZ')}</TableHeader>
                    <TableHeader>IP</TableHeader>
                    <TableHeader className="text-right">{bi('成员', 'Members')}</TableHeader>
                    <TableHeader className="text-right">{bi('机台', 'Machines')}</TableHeader>
                    <TableHeader className="text-right">{t('common.actions')}</TableHeader>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {arcadesQuery.data.items.map((a) => (
                    <TableRow key={a.id} data-animate>
                      <TableCell className="font-mono text-xs">{a.placeId}</TableCell>
                      <TableCell>
                        <div className="font-medium text-fg">{a.name}</div>
                        <div className="text-xs text-fg-subtle">{a.nickname}</div>
                      </TableCell>
                      <TableCell className="text-xs text-fg-muted">
                        <div className="flex items-center gap-1.5">
                          <CountryCode code={a.country} textClassName="font-normal tracking-normal text-fg-muted" />
                          <span>{a.regionName0 || `#${a.regionId}`}</span>
                        </div>
                        <div className="font-mono text-[11px] text-fg-subtle">{a.timezone}</div>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-fg-muted">{a.ip || '—'}</TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">
                        {a.memberCount ?? a.members?.length ?? 0}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">
                        {a.machineCount ?? a.machines?.length ?? 0}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            size="xs"
                            variant="ghost"
                            title={bi('分配用户', 'Assign Users')}
                            onClick={() => {
                              setMachinesArcadeId(null)
                              setMembersArcadeId(a.id)
                            }}
                          >
                            <Users className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="xs"
                            variant="ghost"
                            title={bi('机台管理', 'Machines')}
                            onClick={() => {
                              setMembersArcadeId(null)
                              setMachinesArcadeId(a.id)
                            }}
                          >
                            <Cpu className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="xs"
                            variant="ghost"
                            title={t('common.edit')}
                            onClick={() =>
                              setEditModal({
                                mode: 'edit',
                                id: a.id,
                                form: {
                                  name: a.name,
                                  nickname: a.nickname,
                                  country: a.country,
                                  regionId: a.regionId,
                                  regionName0: a.regionName0,
                                  timezone: a.timezone,
                                  ip: a.ip ?? '',
                                },
                              })
                            }
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="xs"
                            variant="ghost"
                            title={t('common.delete')}
                            onClick={() => setDeleteArcade(a)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-danger" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination
                page={arcadesQuery.data.page}
                totalPages={arcadesQuery.data.totalPages}
                total={arcadesQuery.data.total}
                onPageChange={setPage}
              />
            </div>
          )}
        </TabPanel>

        {/* Policies Tab */}
        <TabPanel value="policies">
          {policiesQuery.isLoading ? (
            <TableSkeleton rows={5} cols={2} />
          ) : (
            <Card className="max-w-2xl space-y-5">
              <SectionHeader title={bi('ALL.Net 机台与校验策略', 'ALL.Net Place Policies')} />
              <div className="divide-y divide-border">
                <div className="flex items-center justify-between py-2.5">
                  <div>
                    <div className="text-sm font-medium">{bi('要求已注册机台', 'Require Registered Machine')}</div>
                    <div className="text-xs text-fg-subtle">requireMachine</div>
                  </div>
                  <Switch
                    checked={policyForm.requireMachine}
                    onCheckedChange={(v) => setPolicyForm((p) => ({ ...p, requireMachine: v }))}
                  label={bi('要求已注册机台', 'Require Registered Machine')} />
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <div>
                    <div className="text-sm font-medium">{bi('检查机厅 IP', 'Check Arcade IP')}</div>
                    <div className="text-xs text-fg-subtle">checkIp</div>
                  </div>
                  <Switch
                    checked={policyForm.checkIp}
                    onCheckedChange={(v) => setPolicyForm((p) => ({ ...p, checkIp: v }))}
                  label={bi('检查机厅 IP', 'Check Arcade IP')} />
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <div>
                    <div className="text-sm font-medium">{bi('严格 IP 匹配', 'Strict IP Match')}</div>
                    <div className="text-xs text-fg-subtle">strictIp</div>
                  </div>
                  <Switch
                    checked={policyForm.strictIp}
                    onCheckedChange={(v) => setPolicyForm((p) => ({ ...p, strictIp: v }))}
                  label={bi('严格 IP 匹配', 'Strict IP Match')} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Field label="Default Place ID">
                  <Input
                    value={policyForm.placeId}
                    onChange={(e) => setPolicyForm((p) => ({ ...p, placeId: e.target.value }))}
                  />
                </Field>
                <Field label="Default Place Name">
                  <Input
                    value={policyForm.placeName}
                    onChange={(e) => setPolicyForm((p) => ({ ...p, placeName: e.target.value }))}
                  />
                </Field>
                <Field label={bi('默认国家', 'Default Country')}>
                  <Input
                    value={policyForm.country}
                    onChange={(e) => setPolicyForm((p) => ({ ...p, country: e.target.value }))}
                  />
                </Field>
                <Field label={bi('默认地区', 'Default Region0')}>
                  <Input
                    value={policyForm.region0}
                    onChange={(e) => setPolicyForm((p) => ({ ...p, region0: e.target.value }))}
                  />
                </Field>
              </div>

              <Field label={t('common.reason')}>
                <Input
                  value={policyForm.reason}
                  onChange={(e) => setPolicyForm((p) => ({ ...p, reason: e.target.value }))}
                  placeholder={bi('变更说明（可选）', 'Change note (optional)')}
                />
              </Field>

              <div className="flex justify-end">
                <Button size="sm" variant="primary" loading={savingPolicy} onClick={() => void handleSavePolicies()}>
                  <Save className="h-3.5 w-3.5" />
                  {t('common.save')}
                </Button>
              </div>
            </Card>
          )}
        </TabPanel>

        {/* Conflicts Tab */}
        <TabPanel value="conflicts" className="space-y-5">
          {conflictsQuery.isLoading ? (
            <TableSkeleton rows={5} cols={4} />
          ) : !conflictsQuery.data || conflictsQuery.data.totalIssues === 0 ? (
            <EmptyState title={bi('未发现 Place ID 或机台冲突', 'No conflicts detected')} />
          ) : (
            <>
              <div className="space-y-2.5">
                <SectionHeader
                  title={bi('Place ID 冲突', 'Place ID Collisions')}
                  meta={conflictsQuery.data.placeIdCollisions.length}
                />
                {conflictsQuery.data.placeIdCollisions.length === 0 ? (
                  <div className="text-xs text-fg-subtle">{bi('无冲突', 'None')}</div>
                ) : (
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableHeader>Place ID</TableHeader>
                        <TableHeader>{bi('冲突机厅', 'Conflicting Arcades')}</TableHeader>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {conflictsQuery.data.placeIdCollisions.map((col) => (
                        <TableRow key={col.placeId}>
                          <TableCell className="font-mono text-xs">{col.placeId}</TableCell>
                          <TableCell className="text-xs">
                            <div className="flex flex-wrap gap-1.5">
                              {col.arcades.map((a) => (
                                <Badge key={a.arcadeId} tone="warning">
                                  #{a.arcadeId} {a.name}
                                </Badge>
                              ))}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>

              <div className="space-y-2.5">
                <SectionHeader
                  title={bi('机台不匹配', 'Machine Mismatches')}
                  meta={conflictsQuery.data.machineMismatches.length}
                />
                {conflictsQuery.data.machineMismatches.length === 0 ? (
                  <div className="text-xs text-fg-subtle">{bi('无异常', 'None')}</div>
                ) : (
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableHeader>{bi('序列号', 'Serial')}</TableHeader>
                        <TableHeader>{bi('机厅', 'Arcade')}</TableHeader>
                        <TableHeader>Game / IP</TableHeader>
                        <TableHeader>{bi('问题', 'Issues')}</TableHeader>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {conflictsQuery.data.machineMismatches.map((m) => (
                        <TableRow key={m.machineId}>
                          <TableCell className="font-mono text-xs">{m.serial}</TableCell>
                          <TableCell className="text-xs">{m.arcadeName}</TableCell>
                          <TableCell className="font-mono text-xs text-fg-muted">
                            {m.gameId} → {m.lastGame} {m.lastIp}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {m.issues.map((iss, idx) => (
                                <Badge key={idx} tone="danger">
                                  {iss}
                                </Badge>
                              ))}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>
            </>
          )}
        </TabPanel>
      </Tabs>

      {/* Create / Edit Arcade Dialog */}
      <Dialog
        open={editModal !== null}
        onClose={() => setEditModal(null)}
        title={editModal?.mode === 'create' ? bi('新建机厅', 'Create Arcade') : bi('编辑机厅', 'Edit Arcade')}
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setEditModal(null)}>
              {t('common.cancel')}
            </Button>
            <Button size="sm" variant="primary" loading={savingArcade} onClick={() => void handleSaveArcade()}>
              {t('common.save')}
            </Button>
          </>
        }
      >
        {editModal ? (
          <div className="grid grid-cols-2 gap-3">
            <Field label={bi('机厅名称', 'Name')} required className="col-span-2">
              <Input
                value={editModal.form.name}
                onChange={(e) => setEditModal({ ...editModal, form: { ...editModal.form, name: e.target.value } })}
                autoFocus
              />
            </Field>
            <Field label={bi('简称', 'Nickname')}>
              <Input
                value={editModal.form.nickname ?? ''}
                onChange={(e) => setEditModal({ ...editModal, form: { ...editModal.form, nickname: e.target.value } })}
              />
            </Field>
            <Field label="IP">
              <Input
                value={editModal.form.ip ?? ''}
                onChange={(e) => setEditModal({ ...editModal, form: { ...editModal.form, ip: e.target.value } })}
              />
            </Field>
            <Field label={bi('国家代码', 'Country')}>
              <Input
                value={editModal.form.country ?? ''}
                onChange={(e) => setEditModal({ ...editModal, form: { ...editModal.form, country: e.target.value } })}
              />
            </Field>
            <Field label="Region ID">
              <Input
                type="number"
                value={editModal.form.regionId ?? 13}
                onChange={(e) =>
                  setEditModal({ ...editModal, form: { ...editModal.form, regionId: Number(e.target.value) } })
                }
              />
            </Field>
            <Field label={bi('地区名', 'Region Name')}>
              <Input
                value={editModal.form.regionName0 ?? ''}
                onChange={(e) =>
                  setEditModal({ ...editModal, form: { ...editModal.form, regionName0: e.target.value } })
                }
              />
            </Field>
            <Field label={bi('时区', 'Timezone')}>
              <Input
                value={editModal.form.timezone ?? ''}
                onChange={(e) => setEditModal({ ...editModal, form: { ...editModal.form, timezone: e.target.value } })}
              />
            </Field>
          </div>
        ) : null}
      </Dialog>

      {/* Machines Dialog */}
      <Dialog
        open={machinesArcadeId !== null}
        onClose={() => setMachinesArcadeId(null)}
        title={arcadeDetailQuery.data ? `${arcadeDetailQuery.data.name} ${bi('机台', 'Machines')}` : bi('机台', 'Machines')}
        size="lg"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-2">
            <Field label={bi('序列号', 'Serial')} className="flex-1 min-w-[160px]">
              <Input
                value={newMachine.serial ?? ''}
                onChange={(e) => setNewMachine((m) => ({ ...m, serial: e.target.value }))}
                placeholder="A63E-01A..."
              />
            </Field>
            <Field label="Game ID" className="w-28">
              <Input
                value={newMachine.gameId ?? ''}
                onChange={(e) => setNewMachine((m) => ({ ...m, gameId: e.target.value }))}
                placeholder="SDEZ"
              />
            </Field>
            <Field label="Board" className="w-32">
              <Input
                value={newMachine.board ?? ''}
                onChange={(e) => setNewMachine((m) => ({ ...m, board: e.target.value }))}
                placeholder="ALLS UX"
              />
            </Field>
            <Button size="md" variant="primary" loading={addingMachine} onClick={() => void handleAddMachine()}>
              <Plus className="h-3.5 w-3.5" />
              {t('common.add')}
            </Button>
          </div>

          {arcadeDetailQuery.isLoading ? (
            <TableSkeleton rows={3} cols={4} />
          ) : !arcadeDetailQuery.data?.machines || arcadeDetailQuery.data.machines.length === 0 ? (
            <EmptyState title={t('common.empty')} />
          ) : (
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeader>Serial</TableHeader>
                  <TableHeader>Game</TableHeader>
                  <TableHeader>{t('common.status')}</TableHeader>
                  <TableHeader>{bi('最近在线', 'Last Seen')}</TableHeader>
                  <TableHeader className="text-right">{t('common.actions')}</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {arcadeDetailQuery.data.machines.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="font-mono text-xs">{m.serial}</TableCell>
                    <TableCell>
                      <Badge tone="info" mono>
                        {m.gameId || '—'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge tone={m.online ? 'success' : 'neutral'}>
                        {m.online ? t('common.online') : t('common.offline')}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-fg-subtle">{fmtDateTime(m.lastSeen)}</TableCell>
                    <TableCell className="text-right">
                      <Button size="xs" variant="ghost" onClick={() => setDeleteMachine(m)}>
                        <Trash2 className="h-3.5 w-3.5 text-danger" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </Dialog>

      {/* Members / Assign Users Dialog */}
      <Dialog
        open={membersArcadeId !== null}
        onClose={() => setMembersArcadeId(null)}
        title={
          arcadeDetailQuery.data
            ? `${arcadeDetailQuery.data.name} ${bi('分配用户', 'Assign Users')}`
            : bi('分配用户', 'Assign Users')
        }
        size="lg"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-2">
            <Field label={bi('选择用户', 'User')} className="flex-1 min-w-[180px]">
              {adminUsersQuery.data && adminUsersQuery.data.items.length > 0 ? (
                <Select
                  value={assignAuId}
                  onChange={(e) => setAssignAuId(e.target.value)}
                  options={[
                    { value: '', label: bi('选择用户...', 'Select user...') },
                    ...adminUsersQuery.data.items.map((u) => ({
                      value: String(u.auId),
                      label: `${u.displayName || u.username} (@${u.username} #${u.auId})`,
                    })),
                  ]}
                />
              ) : (
                <Input
                  type="number"
                  value={assignAuId}
                  onChange={(e) => setAssignAuId(e.target.value)}
                  placeholder="auId (e.g. 1001)"
                />
              )}
            </Field>
            <Field label={bi('角色', 'Role')} className="w-32">
              <Select
                value={assignRole}
                onChange={(e) => setAssignRole(e.target.value as 'owner' | 'manager' | 'viewer')}
                options={[
                  { value: 'owner', label: 'owner' },
                  { value: 'manager', label: 'manager' },
                  { value: 'viewer', label: 'viewer' },
                ]}
              />
            </Field>
            <Button
              size="md"
              variant="primary"
              loading={assigningMember}
              disabled={!assignAuId.trim()}
              onClick={() => void handleAssignMember()}
            >
              <UserPlus className="h-3.5 w-3.5" />
              {bi('分配', 'Assign')}
            </Button>
          </div>

          {arcadeDetailQuery.isLoading ? (
            <TableSkeleton rows={3} cols={4} />
          ) : !arcadeDetailQuery.data?.members || arcadeDetailQuery.data.members.length === 0 ? (
            <EmptyState title={bi('暂无已分配用户', 'No assigned users')} />
          ) : (
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeader>{t('auth.username')}</TableHeader>
                  <TableHeader>ID</TableHeader>
                  <TableHeader>{bi('角色', 'Role')}</TableHeader>
                  <TableHeader className="text-right">{t('common.actions')}</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {arcadeDetailQuery.data.members.map((mem) => (
                  <TableRow key={mem.auId}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-fg">
                          {mem.displayName || mem.username}
                        </span>
                        <span className="text-xs text-fg-subtle">@{mem.username}</span>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-fg-subtle">#{mem.auId}</TableCell>
                    <TableCell>
                      <Badge tone={mem.role === 'owner' ? 'accent' : 'neutral'}>{mem.role}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="xs"
                        variant="ghost"
                        title={t('common.remove')}
                        onClick={() => setRemoveMemberTarget(mem)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-danger" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </Dialog>

      {/* Confirm Remove Member */}
      <ConfirmDialog
        open={removeMemberTarget !== null}
        onClose={() => setRemoveMemberTarget(null)}
        onConfirm={() => void handleRemoveMember()}
        title={bi('移除机厅成员', 'Remove Arcade Member')}
        confirmLabel={t('common.remove')}
        cancelLabel={t('common.cancel')}
        danger
        loading={removingMember}
      >
        <p className="text-xs text-fg-muted">
          @{removeMemberTarget?.username} (#{removeMemberTarget?.auId})
        </p>
      </ConfirmDialog>

      {/* Delete Arcade */}
      <DangerConfirm
        open={deleteArcade !== null}
        onClose={() => setDeleteArcade(null)}
        title={bi(`删除机厅 ${deleteArcade?.name ?? ''}`, `Delete Arcade ${deleteArcade?.name ?? ''}`, `店舗 ${deleteArcade?.name ?? ''} を削除`)}
        action="arcade.delete"
        target={deleteArcade ? String(deleteArcade.id) : undefined}
        onExecute={async ({ confirmToken, reason }) => {
          if (!deleteArcade) return
          await apiSdx(`/api/sdx/admin/arcade/${deleteArcade.id}`, {
            method: 'DELETE',
            query: { force: true },
            reason,
            confirmToken,
            body: { force: true, confirmToken, reason },
          })
          toast.success(bi('机厅已删除', 'Arcade deleted'))
          void qc.invalidateQueries({ queryKey: ['admin', 'arcades'] })
          void qc.invalidateQueries({ queryKey: ['arcades'] })
        }}
      />

      {/* Delete Machine */}
      <DangerConfirm
        open={deleteMachine !== null}
        onClose={() => setDeleteMachine(null)}
        title={bi(`删除机台 ${deleteMachine?.serial ?? ''}`, `Delete Machine ${deleteMachine?.serial ?? ''}`, `筐体 ${deleteMachine?.serial ?? ''} を削除`)}
        action="machine.delete"
        target={deleteMachine ? String(deleteMachine.id) : undefined}
        onExecute={async ({ confirmToken, reason }) => {
          if (!deleteMachine) return
          await apiSdx(`/api/sdx/admin/machines/${deleteMachine.id}`, {
            method: 'DELETE',
            reason,
            confirmToken,
            body: { confirmToken, reason },
          })
          toast.success(bi('机台已删除', 'Machine deleted'))
          if (machinesArcadeId !== null) {
            void qc.invalidateQueries({ queryKey: ['admin', 'arcade', machinesArcadeId] })
          }
          void qc.invalidateQueries({ queryKey: ['admin', 'arcades'] })
          void qc.invalidateQueries({ queryKey: ['arcades'] })
        }}
      />
    </div>
  )
}
