import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ArrowsClockwise, Plus } from '@phosphor-icons/react'
import {
  Alert,
  Badge,
  Button,
  DataTable,
  Input,
  Modal,
  NumberInput,
  Select,
  SkeletonBox,
  Tabs,
  Text,
  Textarea,
} from '@/components/ui'
import type { ColumnDef } from '@/components/ui'
import * as sdxAdmin from '@/features/admin/api/sdxAdmin'
import type { SdxAppeal, SdxModerationItem, SdxSanction } from '@/features/admin/api/sdxAdmin'
import { useAppTexts } from '@/content/texts'
import { formatDateTime } from '@/lib/datetime'
import { useI18n } from '@/lib/i18n'
import { qk } from '@/lib/query'
import { useToast } from '@/components/ui/toast'

const PAGE_SIZE = 20

function statusTone(s: string): 'neutral' | 'warning' | 'success' | 'danger' {
  if (s === 'pending') return 'warning'
  if (s === 'approved') return 'success'
  if (s === 'rejected' || s === 'banned') return 'danger'
  return 'neutral'
}

export function AdminModerationPage() {
  const texts = useAppTexts()
  const { locale } = useI18n()
  const loc = locale === 'en' ? 'en' : 'zh'
  const toast = useToast()
  const qc = useQueryClient()
  const mT = texts.sdx.adminOps.moderation
  const uT = texts.sdx.adminOps.users

  const [tab, setTab] = useState<'queue' | 'sanctions' | 'appeals'>('queue')
  const [err, setErr] = useState<string | null>(null)
  const [reloading, setReloading] = useState(false)

  // Queue state
  const [qStatus, setQStatus] = useState<string>('pending')
  const [qKind, setQKind] = useState('')
  const [qSort, setQSort] = useState<'asc' | 'desc'>('desc')
  const [qPage, setQPage] = useState(0)
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null)
  const [decideReason, setDecideReason] = useState('')
  const [decideSanctionKind, setDecideSanctionKind] = useState('account_ban')
  const [decideHours, setDecideHours] = useState(24)
  const [deciding, setDeciding] = useState(false)

  // Sanctions state
  const [sAuId, setSAuId] = useState<number | null>(null)
  const [sKind, setSKind] = useState('')
  const [sActive, setSActive] = useState<string>('true')
  const [sPage, setSPage] = useState(0)
  const [createSanctionOpen, setCreateSanctionOpen] = useState(false)
  const [newSanctionAuId, setNewSanctionAuId] = useState<number | null>(null)
  const [newSanctionKind, setNewSanctionKind] = useState('account_ban')
  const [newSanctionHours, setNewSanctionHours] = useState(24)
  const [newSanctionReason, setNewSanctionReason] = useState('')

  // Appeals state
  const [aStatus, setAStatus] = useState<string>('pending')
  const [aAuId, setAAuId] = useState<number | null>(null)
  const [aPage, setAPage] = useState(0)
  const [appealTarget, setAppealTarget] = useState<{ id: number; action: 'approve' | 'reject' } | null>(null)
  const [appealReason, setAppealReason] = useState('')

  const queueParams = {
    status: qStatus || undefined,
    kind: qKind.trim() || undefined,
    sort: qSort,
    page: qPage,
    size: PAGE_SIZE,
  }

  const queueQuery = useQuery({
    queryKey: qk.sdxModerationQueue(queueParams),
    queryFn: () => sdxAdmin.listModerationQueue(queueParams),
    enabled: tab === 'queue',
  })

  const itemDetailQuery = useQuery({
    queryKey: ['sdx-admin-mod-item', selectedItemId],
    queryFn: () => sdxAdmin.getModerationItem(selectedItemId!),
    enabled: selectedItemId !== null,
  })

  const sanctionsParams = {
    auId: sAuId && sAuId > 0 ? sAuId : undefined,
    kind: sKind || undefined,
    active: sActive || undefined,
    page: sPage,
    size: PAGE_SIZE,
  }

  const sanctionsQuery = useQuery({
    queryKey: qk.sdxModerationSanctions(sanctionsParams),
    queryFn: () => sdxAdmin.listSanctions(sanctionsParams),
    enabled: tab === 'sanctions',
  })

  const appealsParams = {
    status: aStatus || undefined,
    auId: aAuId && aAuId > 0 ? aAuId : undefined,
    page: aPage,
    size: PAGE_SIZE,
  }

  const appealsQuery = useQuery({
    queryKey: qk.sdxModerationAppeals(appealsParams),
    queryFn: () => sdxAdmin.listAppeals(appealsParams),
    enabled: tab === 'appeals',
  })

  async function handleReloadProviders() {
    setReloading(true)
    setErr(null)
    try {
      const res = await sdxAdmin.reloadModeration()
      toast.add({
        title: mT.reloadProviders,
        description: `${res.keywordsCount} keywords · ${(res.providers ?? []).join(', ')}`,
        variant: 'success',
      })
    } catch (error) {
      setErr(error instanceof Error ? error.message : texts.common.error)
    } finally {
      setReloading(false)
    }
  }

  async function handleDecideItem(action: 'approve' | 'reject' | 'warn' | 'ban') {
    if (selectedItemId === null) return
    setDeciding(true)
    setErr(null)
    try {
      await sdxAdmin.decideModerationItem(selectedItemId, {
        action,
        reason: decideReason.trim() || undefined,
        ...(action === 'warn' || action === 'ban'
          ? {
              sanctionKind: action === 'warn' ? 'warn' : decideSanctionKind,
              durationHours: decideHours > 0 ? decideHours : undefined,
            }
          : {}),
      })
      toast.add({ title: texts.common.saved, variant: 'success' })
      setSelectedItemId(null)
      setDecideReason('')
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['sdx-admin-mod-queue'] }),
        qc.invalidateQueries({ queryKey: ['sdx-admin-mod-sanctions'] }),
      ])
    } catch (error) {
      setErr(error instanceof Error ? error.message : texts.common.error)
    } finally {
      setDeciding(false)
    }
  }

  async function handleCreateSanction(e: React.FormEvent) {
    e.preventDefault()
    if (!newSanctionAuId || newSanctionAuId <= 0) return
    setDeciding(true)
    setErr(null)
    try {
      await sdxAdmin.createSanction({
        auId: newSanctionAuId,
        kind: newSanctionKind,
        reason: newSanctionReason.trim() || 'admin sanction',
        durationHours: newSanctionHours > 0 ? newSanctionHours : undefined,
      })
      toast.add({ title: texts.common.saved, variant: 'success' })
      setCreateSanctionOpen(false)
      setNewSanctionReason('')
      await qc.invalidateQueries({ queryKey: ['sdx-admin-mod-sanctions'] })
    } catch (error) {
      setErr(error instanceof Error ? error.message : texts.common.error)
    } finally {
      setDeciding(false)
    }
  }

  async function handleLiftSanction(id: number) {
    setErr(null)
    try {
      await sdxAdmin.liftSanction(id)
      toast.add({ title: texts.common.saved, variant: 'success' })
      await qc.invalidateQueries({ queryKey: ['sdx-admin-mod-sanctions'] })
    } catch (error) {
      setErr(error instanceof Error ? error.message : texts.common.error)
    }
  }

  async function handleDecideAppeal(e: React.FormEvent) {
    e.preventDefault()
    if (!appealTarget) return
    setDeciding(true)
    setErr(null)
    try {
      await sdxAdmin.decideAppeal(appealTarget.id, {
        action: appealTarget.action,
        reason: appealReason.trim() || undefined,
      })
      toast.add({ title: texts.common.saved, variant: 'success' })
      setAppealTarget(null)
      setAppealReason('')
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['sdx-admin-mod-appeals'] }),
        qc.invalidateQueries({ queryKey: ['sdx-admin-mod-sanctions'] }),
      ])
    } catch (error) {
      setErr(error instanceof Error ? error.message : texts.common.error)
    } finally {
      setDeciding(false)
    }
  }

  const queueColumns: ColumnDef<SdxModerationItem>[] = [
    { title: texts.common.id, dataIndex: 'id', key: 'id', width: 72, fixed: 'left' },
    { title: 'kind', key: 'kind', render: (_, r) => <Badge tone="neutral">{r.kind}</Badge> },
    { title: 'targetId', key: 'targetId', render: (_, r) => <span className="font-mono text-xs">{r.targetId}</span> },
    {
      title: 'auId',
      key: 'auId',
      render: (_, r) =>
        r.auId != null ? (
          <Link to={`/admin/users/${r.auId}`} className="font-mono text-xs text-app-brand hover:underline">
            #{r.auId}
          </Link>
        ) : (
          '—'
        ),
    },
    {
      title: 'content',
      key: 'content',
      render: (_, r) => <span className="block max-w-xs truncate text-xs">{r.content}</span>,
    },
    {
      title: mT.reportsCount,
      key: 'reportCount',
      align: 'end',
      render: (_, r) => <Badge tone={r.reportCount > 0 ? 'warning' : 'neutral'}>{r.reportCount}</Badge>,
    },
    {
      title: texts.admin.downloadOrder.status,
      key: 'status',
      render: (_, r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge>,
    },
    {
      title: texts.common.time,
      key: 'createdAt',
      render: (_, r) => <span className="text-xs text-app-subtle tabular-nums">{formatDateTime(r.createdAt, loc)}</span>,
    },
    {
      title: '',
      key: 'action',
      align: 'end',
      render: (_, r) => (
        <Button size="sm" variant="outline" onClick={() => setSelectedItemId(r.id)}>
          {texts.admin.detail}
        </Button>
      ),
    },
  ]

  const sanctionColumns: ColumnDef<SdxSanction>[] = [
    { title: texts.common.id, dataIndex: 'id', key: 'id', width: 72, fixed: 'left' },
    {
      title: 'auId',
      key: 'auId',
      render: (_, r) => (
        <Link to={`/admin/users/${r.auId}`} className="font-mono text-xs text-app-brand hover:underline">
          #{r.auId}
        </Link>
      ),
    },
    { title: uT.sanctionKind, key: 'kind', render: (_, r) => <Badge tone="neutral">{r.kind}</Badge> },
    { title: uT.banReason, dataIndex: 'reason', key: 'reason' },
    {
      title: texts.admin.downloadOrder.status,
      key: 'active',
      render: (_, r) =>
        r.active ? (
          <Badge tone="danger" dot>active</Badge>
        ) : r.expired ? (
          <Badge tone="neutral">expired</Badge>
        ) : (
          <Badge tone="success">revoked</Badge>
        ),
    },
    {
      title: texts.common.time,
      key: 'createdAt',
      render: (_, r) => <span className="text-xs text-app-subtle tabular-nums">{formatDateTime(r.createdAt, loc)}</span>,
    },
    {
      title: '',
      key: 'action',
      align: 'end',
      render: (_, r) =>
        r.active ? (
          <Button size="sm" variant="outline" onClick={() => void handleLiftSanction(r.id)}>
            {mT.lift}
          </Button>
        ) : null,
    },
  ]

  const appealColumns: ColumnDef<SdxAppeal>[] = [
    { title: texts.common.id, dataIndex: 'id', key: 'id', width: 72, fixed: 'left' },
    { title: 'sanctionId', dataIndex: 'sanctionId', key: 'sanctionId' },
    {
      title: 'auId',
      key: 'auId',
      render: (_, r) => (
        <Link to={`/admin/users/${r.auId}`} className="font-mono text-xs text-app-brand hover:underline">
          #{r.auId}
        </Link>
      ),
    },
    { title: uT.banReason, dataIndex: 'reason', key: 'reason' },
    { title: texts.admin.downloadOrder.status, key: 'status', render: (_, r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
    {
      title: texts.common.time,
      key: 'createdAt',
      render: (_, r) => <span className="text-xs text-app-subtle tabular-nums">{formatDateTime(r.createdAt, loc)}</span>,
    },
    {
      title: '',
      key: 'action',
      align: 'end',
      render: (_, r) =>
        r.status === 'pending' ? (
          <div className="flex flex-wrap justify-end gap-1">
            <Button size="sm" variant="primary" onClick={() => setAppealTarget({ id: r.id, action: 'approve' })}>
              {mT.approve}
            </Button>
            <Button size="sm" danger onClick={() => setAppealTarget({ id: r.id, action: 'reject' })}>
              {mT.reject}
            </Button>
          </div>
        ) : null,
    },
  ]

  const itemDetail = itemDetailQuery.data

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Tabs
          activeKey={tab}
          onChange={(k) => setTab(k as typeof tab)}
          items={[
            { key: 'queue', label: mT.queueTab },
            { key: 'sanctions', label: mT.sanctionsTab },
            { key: 'appeals', label: mT.appealsTab },
          ]}
        />
        <Button
          size="sm"
          variant="outline"
          loading={reloading}
          icon={<ArrowsClockwise className="size-3.5" />}
          onClick={() => void handleReloadProviders()}
        >
          {mT.reloadProviders}
        </Button>
      </div>

      {err ? <Alert tone="danger" description={err} /> : null}

      {tab === 'queue' ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              className="w-36"
              value={qStatus}
              onChange={(v) => {
                setQStatus(v)
                setQPage(0)
              }}
              options={[
                { value: 'pending', label: 'pending' },
                { value: 'approved', label: 'approved' },
                { value: 'rejected', label: 'rejected' },
                { value: 'warned', label: 'warned' },
                { value: 'banned', label: 'banned' },
                { value: '', label: 'ALL' },
              ]}
            />
            <Input
              className="w-48"
              value={qKind}
              onChange={(e) => {
                setQKind(e.target.value)
                setQPage(0)
              }}
              placeholder="kind (photo, team_name...)"
            />
            <Select<'asc' | 'desc'>
              className="w-32"
              value={qSort}
              onChange={(v) => {
                setQSort(v)
                setQPage(0)
              }}
              options={[
                { value: 'desc', label: 'newest' },
                { value: 'asc', label: 'oldest' },
              ]}
            />
            <Button
              size="sm"
              variant="outline"
              loading={queueQuery.isFetching}
              icon={<ArrowsClockwise className="size-3.5" />}
              onClick={() => void queueQuery.refetch()}
            >
              {texts.sdx.common.refresh}
            </Button>
          </div>
          {queueQuery.error ? (
            <Alert
              tone="danger"
              description={queueQuery.error instanceof Error ? queueQuery.error.message : texts.common.error}
            />
          ) : null}
          <DataTable<SdxModerationItem>
            rowKey={(r) => r.id}
            dataSource={queueQuery.data?.items ?? []}
            columns={queueColumns}
            loading={queueQuery.isLoading}
            emptyText={texts.common.empty}
            serverPagination={
              queueQuery.data
                ? {
                    page: qPage,
                    pageSize: PAGE_SIZE,
                    total: queueQuery.data.total,
                    onPageChange: setQPage,
                  }
                : undefined
            }
          />
        </>
      ) : null}

      {tab === 'sanctions' ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <NumberInput
              className="w-32"
              min={1}
              value={sAuId}
              onValueChange={(v) => {
                setSAuId(v)
                setSPage(0)
              }}
              placeholder="auId"
            />
            <Select
              className="w-40"
              value={sKind}
              onChange={(v) => {
                setSKind(v)
                setSPage(0)
              }}
              options={[
                { value: '', label: 'ALL kinds' },
                { value: 'account_ban', label: 'account_ban' },
                { value: 'warn', label: 'warn' },
                { value: 'upload_ban', label: 'upload_ban' },
                { value: 'forced_rename', label: 'forced_rename' },
              ]}
            />
            <Select
              className="w-36"
              value={sActive}
              onChange={(v) => {
                setSActive(v)
                setSPage(0)
              }}
              options={[
                { value: 'true', label: 'active' },
                { value: 'false', label: 'inactive' },
                { value: '', label: 'ALL' },
              ]}
            />
            <Button
              size="sm"
              variant="outline"
              loading={sanctionsQuery.isFetching}
              icon={<ArrowsClockwise className="size-3.5" />}
              onClick={() => void sanctionsQuery.refetch()}
            >
              {texts.sdx.common.refresh}
            </Button>
            <Button size="sm" variant="primary" icon={<Plus className="size-3.5" />} onClick={() => setCreateSanctionOpen(true)}>
              {mT.createSanction}
            </Button>
          </div>
          {sanctionsQuery.error ? (
            <Alert
              tone="danger"
              description={sanctionsQuery.error instanceof Error ? sanctionsQuery.error.message : texts.common.error}
            />
          ) : null}
          <DataTable<SdxSanction>
            rowKey={(r) => r.id}
            dataSource={sanctionsQuery.data?.items ?? []}
            columns={sanctionColumns}
            loading={sanctionsQuery.isLoading}
            emptyText={texts.common.empty}
            serverPagination={
              sanctionsQuery.data
                ? {
                    page: sPage,
                    pageSize: PAGE_SIZE,
                    total: sanctionsQuery.data.total,
                    onPageChange: setSPage,
                  }
                : undefined
            }
          />
        </>
      ) : null}

      {tab === 'appeals' ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              className="w-36"
              value={aStatus}
              onChange={(v) => {
                setAStatus(v)
                setAPage(0)
              }}
              options={[
                { value: 'pending', label: 'pending' },
                { value: 'approved', label: 'approved' },
                { value: 'rejected', label: 'rejected' },
                { value: '', label: 'ALL' },
              ]}
            />
            <NumberInput
              className="w-32"
              min={1}
              value={aAuId}
              onValueChange={(v) => {
                setAAuId(v)
                setAPage(0)
              }}
              placeholder="auId"
            />
            <Button
              size="sm"
              variant="outline"
              loading={appealsQuery.isFetching}
              icon={<ArrowsClockwise className="size-3.5" />}
              onClick={() => void appealsQuery.refetch()}
            >
              {texts.sdx.common.refresh}
            </Button>
          </div>
          {appealsQuery.error ? (
            <Alert
              tone="danger"
              description={appealsQuery.error instanceof Error ? appealsQuery.error.message : texts.common.error}
            />
          ) : null}
          <DataTable<SdxAppeal>
            rowKey={(r) => r.id}
            dataSource={appealsQuery.data?.items ?? []}
            columns={appealColumns}
            loading={appealsQuery.isLoading}
            emptyText={texts.common.empty}
            serverPagination={
              appealsQuery.data
                ? {
                    page: aPage,
                    pageSize: PAGE_SIZE,
                    total: appealsQuery.data.total,
                    onPageChange: setAPage,
                  }
                : undefined
            }
          />
        </>
      ) : null}

      <Modal
        open={selectedItemId !== null}
        onClose={() => setSelectedItemId(null)}
        title={itemDetail ? `#${itemDetail.id} · ${itemDetail.kind}` : texts.admin.detail}
        size="lg"
      >
        {itemDetailQuery.isLoading && !itemDetail ? (
          <SkeletonBox className="h-32" />
        ) : itemDetail ? (
          <div className="flex flex-col gap-4">
            <div className="border-app-line bg-app-recessed/40 flex flex-col gap-2 rounded-xl border p-3.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={statusTone(itemDetail.status)}>{itemDetail.status}</Badge>
                <Badge tone="neutral">{itemDetail.provider}</Badge>
                <span className="font-mono text-app-subtle">target: {itemDetail.targetId}</span>
                {itemDetail.auId != null ? (
                  <Link to={`/admin/users/${itemDetail.auId}`} className="text-app-brand hover:underline">
                    auId #{itemDetail.auId}
                  </Link>
                ) : null}
              </div>
              <pre className="border-app-line bg-app-base rounded-lg border p-2.5 font-mono text-xs whitespace-pre-wrap">
                {itemDetail.content}
              </pre>
              {itemDetail.originalContent && itemDetail.originalContent !== itemDetail.content ? (
                <pre className="border-app-line bg-app-base text-app-subtle rounded-lg border p-2.5 font-mono text-xs whitespace-pre-wrap">
                  {itemDetail.originalContent}
                </pre>
              ) : null}
            </div>

            {itemDetail.reports && itemDetail.reports.length > 0 ? (
              <div className="flex flex-col gap-1.5">
                <Text tone="strong" className="text-xs font-semibold">
                  {mT.reportsCount} ({itemDetail.reports.length})
                </Text>
                <div className="border-app-line max-h-40 overflow-y-auto rounded-lg border">
                  {itemDetail.reports.map((rep) => (
                    <div key={rep.id} className="border-app-line flex items-center justify-between gap-2 border-b px-3 py-2 text-xs last:border-b-0">
                      <span>
                        <strong className="font-mono">#{rep.reporterAuId}</strong>: {rep.reason}
                      </span>
                      <span className="text-app-subtle tabular-nums">{formatDateTime(rep.createdAt, loc)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="border-app-line flex flex-col gap-3 border-t pt-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-xs">
                  {uT.sanctionKind}
                  <Select
                    size="sm"
                    value={decideSanctionKind}
                    onChange={setDecideSanctionKind}
                    options={[
                      { value: 'account_ban', label: 'account_ban' },
                      { value: 'upload_ban', label: 'upload_ban' },
                      { value: 'forced_rename', label: 'forced_rename' },
                      { value: 'warn', label: 'warn' },
                    ]}
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  {uT.durationHours}
                  <NumberInput min={0} value={decideHours} onValueChange={(v) => setDecideHours(v ?? 0)} />
                </label>
              </div>
              <label className="flex flex-col gap-1 text-xs">
                {uT.banReason}
                <Textarea rows={2} value={decideReason} onChange={(e) => setDecideReason(e.target.value)} />
              </label>
              <div className="flex flex-wrap justify-end gap-2">
                <Button size="sm" variant="primary" disabled={deciding} onClick={() => void handleDecideItem('approve')}>
                  {mT.approve}
                </Button>
                <Button size="sm" variant="outline" disabled={deciding} onClick={() => void handleDecideItem('warn')}>
                  {mT.warn}
                </Button>
                <Button size="sm" variant="danger-outline" disabled={deciding} onClick={() => void handleDecideItem('reject')}>
                  {mT.reject}
                </Button>
                <Button size="sm" danger disabled={deciding} onClick={() => void handleDecideItem('ban')}>
                  {mT.ban}
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={createSanctionOpen}
        onClose={() => setCreateSanctionOpen(false)}
        title={mT.createSanction}
        size="sm"
      >
        <form onSubmit={(e) => void handleCreateSanction(e)} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-sm">
            auId
            <NumberInput min={1} value={newSanctionAuId} onValueChange={setNewSanctionAuId} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {uT.sanctionKind}
            <Select
              value={newSanctionKind}
              onChange={setNewSanctionKind}
              options={[
                { value: 'account_ban', label: 'account_ban' },
                { value: 'warn', label: 'warn' },
                { value: 'upload_ban', label: 'upload_ban' },
                { value: 'forced_rename', label: 'forced_rename' },
              ]}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {uT.durationHours}
            <NumberInput min={0} value={newSanctionHours} onValueChange={(v) => setNewSanctionHours(v ?? 0)} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {uT.banReason}
            <Textarea rows={2} value={newSanctionReason} onChange={(e) => setNewSanctionReason(e.target.value)} />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateSanctionOpen(false)}>
              {texts.common.cancel}
            </Button>
            <Button type="submit" danger loading={deciding}>
              {texts.common.submit}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={appealTarget !== null}
        onClose={() => setAppealTarget(null)}
        title={appealTarget?.action === 'approve' ? mT.approve : mT.reject}
        size="sm"
      >
        <form onSubmit={(e) => void handleDecideAppeal(e)} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-sm">
            {uT.banReason}
            <Textarea rows={2} value={appealReason} onChange={(e) => setAppealReason(e.target.value)} />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setAppealTarget(null)}>
              {texts.common.cancel}
            </Button>
            <Button
              type="submit"
              variant={appealTarget?.action === 'approve' ? 'primary' : 'danger'}
              loading={deciding}
            >
              {texts.common.submit}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
