import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowsClockwise, MagnifyingGlass } from '@phosphor-icons/react'
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  DataTable,
  Drawer,
  Input,
  Select,
  SkeletonBox,
  Text,
} from '@/components/ui'
import type { ColumnDef } from '@/components/ui'
import * as sdxAdmin from '@/features/admin/api/sdxAdmin'
import type { SdxCardDetail, SdxCardSummary } from '@/features/admin/api/sdxAdmin'
import { useAppTexts } from '@/content/texts'
import { useAdmin } from '@/hooks/useAdmin'
import { formatDateTime } from '@/lib/datetime'
import { useI18n } from '@/lib/i18n'
import { qk } from '@/lib/query'
import { useToast } from '@/components/ui/toast'

const PAGE_SIZE = 20

const CARD_STATUS_OPTIONS = [
  { value: 0, label: '0 — Normal' },
  { value: 1, label: '1 — Restricted' },
  { value: 2, label: '2 — Locked' },
  { value: 3, label: '3 — Disabled' },
]

export function AdminCardsPage() {
  const texts = useAppTexts()
  const { locale } = useI18n()
  const loc = locale === 'en' ? 'en' : 'zh'
  const toast = useToast()
  const qc = useQueryClient()
  const { isSdxAdmin, hasPerm } = useAdmin()
  const [searchParams, setSearchParams] = useSearchParams()

  const cT = texts.sdx.adminOps.cards
  const canUnbind = isSdxAdmin && hasPerm('card.unbind')
  const canBan = isSdxAdmin && hasPerm('user.ban')

  const initialQ = searchParams.get('q') ?? ''
  const [searchInput, setSearchInput] = useState(initialQ)
  const [submittedQ, setSubmittedQ] = useState(initialQ)
  const [page, setPage] = useState(0)
  const [selectedCardId, setSelectedCardId] = useState<number | null>(null)

  const cardsQuery = useQuery({
    queryKey: qk.sdxCards(submittedQ, page),
    queryFn: () => sdxAdmin.searchCards(submittedQ, page, PAGE_SIZE),
    enabled: isSdxAdmin && hasPerm('user.read'),
  })

  const detailQuery = useQuery({
    queryKey: qk.sdxCardDetail(selectedCardId ?? 0),
    queryFn: () => sdxAdmin.getCardDetail(selectedCardId!),
    enabled: selectedCardId !== null,
  })

  const detail = detailQuery.data

  const [editStatus, setEditStatus] = useState<number>(0)
  const [editGhost, setEditGhost] = useState(false)
  const [statusReason, setStatusReason] = useState('')
  const [rebindTarget, setRebindTarget] = useState('')
  const [rebindReason, setRebindReason] = useState('')
  const [unbindReason, setUnbindReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [actionErr, setActionErr] = useState<string | null>(null)

  useEffect(() => {
    if (!detail) return
    setEditStatus(detail.card.status ?? 0)
    setEditGhost(!!detail.card.isGhost)
    setActionErr(null)
  }, [detail])

  function submitSearch(e?: React.FormEvent) {
    e?.preventDefault()
    const trimmed = searchInput.trim()
    setPage(0)
    setSubmittedQ(trimmed)
    setSearchParams(trimmed ? { q: trimmed } : {}, { replace: true })
  }

  function clearSearch() {
    setSearchInput('')
    setSubmittedQ('')
    setPage(0)
    setSearchParams({}, { replace: true })
  }

  async function refreshCard() {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['sdx-admin-cards'] }),
      selectedCardId !== null
        ? qc.invalidateQueries({ queryKey: qk.sdxCardDetail(selectedCardId) })
        : Promise.resolve(),
    ])
  }

  async function toggleRankingBan(card: SdxCardSummary) {
    setBusy(true)
    setActionErr(null)
    try {
      await sdxAdmin.banCardRanking(card.id, {
        rankingBanned: !card.rankingBanned,
        reason: 'admin card ban toggle',
      })
      toast.add({ title: texts.common.saved, variant: 'success' })
      await refreshCard()
    } catch (error) {
      setActionErr(error instanceof Error ? error.message : texts.common.error)
    } finally {
      setBusy(false)
    }
  }

  async function saveCardStatus(e: React.FormEvent) {
    e.preventDefault()
    if (!detail) return
    setBusy(true)
    setActionErr(null)
    try {
      await sdxAdmin.updateCardStatus(detail.card.id, {
        status: editStatus,
        isGhost: editGhost,
        reason: statusReason.trim() || 'admin status update',
      })
      setStatusReason('')
      toast.add({ title: texts.common.saved, variant: 'success' })
      await refreshCard()
    } catch (error) {
      setActionErr(error instanceof Error ? error.message : texts.common.error)
    } finally {
      setBusy(false)
    }
  }

  async function handleUnbind() {
    if (!detail) return
    setBusy(true)
    setActionErr(null)
    try {
      await sdxAdmin.unbindCard(detail.card.id, unbindReason.trim() || 'admin unbind')
      setUnbindReason('')
      toast.add({ title: texts.common.saved, variant: 'success' })
      await refreshCard()
    } catch (error) {
      setActionErr(error instanceof Error ? error.message : texts.common.error)
    } finally {
      setBusy(false)
    }
  }

  async function handleRebind(e: React.FormEvent) {
    e.preventDefault()
    if (!detail) return
    const target = rebindTarget.trim()
    if (!target) return
    setBusy(true)
    setActionErr(null)
    try {
      const payload = /^\d+$/.test(target)
        ? { auId: Number(target), reason: rebindReason.trim() || 'admin rebind' }
        : { username: target, reason: rebindReason.trim() || 'admin rebind' }
      await sdxAdmin.rebindCard(detail.card.id, payload)
      setRebindTarget('')
      setRebindReason('')
      toast.add({ title: texts.common.saved, variant: 'success' })
      await refreshCard()
    } catch (error) {
      setActionErr(error instanceof Error ? error.message : texts.common.error)
    } finally {
      setBusy(false)
    }
  }

  const columns: ColumnDef<SdxCardSummary>[] = [
    {
      title: texts.common.id,
      dataIndex: 'id',
      key: 'id',
      width: 72,
      fixed: 'left',
    },
    {
      title: 'extId',
      key: 'extId',
      render: (_, r) => <span className="font-mono text-xs tabular-nums">{r.extId}</span>,
    },
    {
      title: 'LUID',
      key: 'luid',
      render: (_, r) => <span className="font-mono text-xs text-app-strong">{r.luid}</span>,
    },
    {
      title: texts.authPages.username,
      key: 'username',
      render: (_, r) =>
        r.netUserId != null ? (
          <Link to={`/admin/users/${r.netUserId}`} className="text-app-brand hover:underline">
            {r.username || `#${r.netUserId}`}
          </Link>
        ) : (
          <span className="text-app-subtle">{texts.common.empty}</span>
        ),
    },
    {
      title: cT.statusLabel,
      key: 'status',
      render: (_, r) => (
        <div className="flex flex-wrap items-center gap-1">
          <Badge tone={r.status === 0 ? 'neutral' : 'warning'}>{r.status}</Badge>
          {r.isGhost ? <Badge tone="warning">ghost</Badge> : null}
        </div>
      ),
    },
    {
      title: cT.rankingBan,
      key: 'rankingBanned',
      render: (_, r) => (
        <Badge tone={r.rankingBanned ? 'danger' : 'success'}>
          {r.rankingBanned ? texts.common.yes : texts.common.no}
        </Badge>
      ),
    },
    {
      title: texts.common.time,
      key: 'accessTime',
      render: (_, r) => <span className="text-xs text-app-subtle tabular-nums">{formatDateTime(r.accessTime, loc)}</span>,
    },
    {
      title: '',
      key: 'action',
      align: 'end',
      render: (_, r) => (
        <Button size="sm" variant="outline" onClick={() => setSelectedCardId(r.id)}>
          {texts.admin.detail}
        </Button>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={submitSearch} className="flex flex-wrap items-center gap-2">
        <div className="min-w-[240px] flex-1">
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={cT.searchPlaceholder}
          />
        </div>
        <Button type="submit" variant="primary" icon={<MagnifyingGlass className="size-4" />}>
          {texts.common.search}
        </Button>
        {submittedQ || searchInput ? (
          <Button type="button" variant="outline" onClick={clearSearch}>
            {texts.common.clear}
          </Button>
        ) : null}
        <Button
          type="button"
          variant="outline"
          loading={cardsQuery.isFetching}
          icon={<ArrowsClockwise className="size-4" />}
          onClick={() => void cardsQuery.refetch()}
        >
          {texts.sdx.common.refresh}
        </Button>
      </form>

      {cardsQuery.error ? (
        <Alert
          tone="danger"
          description={cardsQuery.error instanceof Error ? cardsQuery.error.message : texts.common.error}
        />
      ) : null}

      <DataTable<SdxCardSummary>
        rowKey={(r) => r.id}
        dataSource={cardsQuery.data?.items ?? []}
        columns={columns}
        loading={cardsQuery.isLoading}
        emptyText={texts.common.empty}
        serverPagination={
          cardsQuery.data
            ? {
                page,
                pageSize: PAGE_SIZE,
                total: cardsQuery.data.total,
                onPageChange: setPage,
              }
            : undefined
        }
      />

      <Drawer
        open={selectedCardId !== null}
        onClose={() => setSelectedCardId(null)}
        title={detail ? `${detail.card.luid} (#${detail.card.id})` : texts.admin.detail}
        subtitle={detail ? `extId ${detail.card.extId}` : undefined}
        widthClassName="max-w-xl"
      >
        {actionErr ? <Alert tone="danger" description={actionErr} className="mb-3" /> : null}
        {detailQuery.isLoading && !detail ? (
          <div className="flex flex-col gap-3">
            <SkeletonBox className="h-20" />
            <SkeletonBox className="h-32" />
          </div>
        ) : detailQuery.error ? (
          <Alert
            tone="danger"
            description={detailQuery.error instanceof Error ? detailQuery.error.message : texts.common.error}
          />
        ) : detail ? (
          <div className="flex flex-col gap-5">
            <div className="border-app-line bg-app-recessed/40 grid grid-cols-2 gap-3 rounded-xl border p-3.5 text-xs">
              <div>
                <div className="text-app-subtle">{texts.authPages.username}</div>
                <div className="mt-0.5 font-medium">
                  {detail.card.netUserId != null ? (
                    <Link to={`/admin/users/${detail.card.netUserId}`} className="text-app-brand hover:underline">
                      {detail.card.username} (#{detail.card.netUserId})
                    </Link>
                  ) : (
                    texts.common.empty
                  )}
                </div>
              </div>
              <div>
                <div className="text-app-subtle">{cT.rankingBan}</div>
                <div className="mt-1 flex items-center gap-2">
                  <Badge tone={detail.card.rankingBanned ? 'danger' : 'success'}>
                    {detail.card.rankingBanned ? texts.common.yes : texts.common.no}
                  </Badge>
                  {canBan ? (
                    <Button
                      size="xs"
                      danger={!detail.card.rankingBanned}
                      variant={detail.card.rankingBanned ? 'outline' : 'danger-outline'}
                      disabled={busy}
                      onClick={() => void toggleRankingBan(detail.card)}
                    >
                      {detail.card.rankingBanned ? texts.admin.unbanRanking : texts.admin.banRanking}
                    </Button>
                  ) : null}
                </div>
              </div>
              <div>
                <div className="text-app-subtle">registerTime</div>
                <div className="mt-0.5 font-mono">{formatDateTime(detail.card.registerTime, loc)}</div>
              </div>
              <div>
                <div className="text-app-subtle">accessTime</div>
                <div className="mt-0.5 font-mono">{formatDateTime(detail.card.accessTime, loc)}</div>
              </div>
            </div>

            {canUnbind ? (
              <div className="flex flex-col gap-4">
                <form onSubmit={(e) => void saveCardStatus(e)} className="border-app-line flex flex-col gap-3 rounded-xl border p-3.5">
                  <Text tone="strong" className="text-xs font-semibold uppercase tracking-wide">
                    {cT.statusLabel}
                  </Text>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Select<number>
                      value={editStatus}
                      onChange={(v) => setEditStatus(v)}
                      options={CARD_STATUS_OPTIONS}
                    />
                    <div className="flex items-center">
                      <Checkbox checked={editGhost} onChange={setEditGhost} className="text-sm">
                        {cT.isGhostLabel}
                      </Checkbox>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <div className="min-w-[160px] flex-1">
                      <Input
                        value={statusReason}
                        onChange={(e) => setStatusReason(e.target.value)}
                        placeholder={texts.sdx.adminOps.audit.reason}
                      />
                    </div>
                    <Button type="submit" size="sm" variant="primary" loading={busy}>
                      {texts.common.save}
                    </Button>
                  </div>
                </form>

                <div className="border-app-line flex flex-col gap-3 rounded-xl border p-3.5">
                  <Text tone="strong" className="text-xs font-semibold uppercase tracking-wide">
                    {cT.unbind} / {cT.rebind}
                  </Text>
                  {detail.card.netUserId != null ? (
                    <div className="flex flex-wrap gap-2">
                      <div className="min-w-[160px] flex-1">
                        <Input
                          value={unbindReason}
                          onChange={(e) => setUnbindReason(e.target.value)}
                          placeholder={texts.sdx.adminOps.audit.reason}
                        />
                      </div>
                      <Button size="sm" danger disabled={busy} onClick={() => void handleUnbind()}>
                        {cT.unbind}
                      </Button>
                    </div>
                  ) : null}
                  <form onSubmit={(e) => void handleRebind(e)} className="flex flex-wrap gap-2">
                    <div className="min-w-[150px] flex-1">
                      <Input
                        value={rebindTarget}
                        onChange={(e) => setRebindTarget(e.target.value)}
                        placeholder={cT.rebindPlaceholder}
                      />
                    </div>
                    <div className="min-w-[130px] flex-1">
                      <Input
                        value={rebindReason}
                        onChange={(e) => setRebindReason(e.target.value)}
                        placeholder={texts.sdx.adminOps.audit.reason}
                      />
                    </div>
                    <Button type="submit" size="sm" variant="outline" disabled={busy || !rebindTarget.trim()}>
                      {cT.rebind}
                    </Button>
                  </form>
                </div>
              </div>
            ) : null}

            <div className="flex flex-col gap-2">
              <Text tone="strong" className="text-xs font-semibold uppercase tracking-wide">
                {cT.meta}
              </Text>
              {detail.meta ? (
                <div className="border-app-line bg-app-recessed/40 grid grid-cols-2 gap-2 rounded-xl border p-3 text-xs">
                  <div>
                    <span className="text-app-subtle">accessCode: </span>
                    <span className="font-mono">{detail.meta.accessCode}</span>
                  </div>
                  <div>
                    <span className="text-app-subtle">portalState: </span>
                    <span className="font-mono">{detail.meta.portalState}</span>
                  </div>
                  <div>
                    <span className="text-app-subtle">companyCode: </span>
                    <span className="font-mono">{detail.meta.companyCode}</span>
                  </div>
                  <div>
                    <span className="text-app-subtle">hasAuthKey: </span>
                    <span>{detail.meta.hasAuthKey ? texts.common.yes : texts.common.no}</span>
                  </div>
                  <div>
                    <span className="text-app-subtle">isOfficialCode: </span>
                    <span>{detail.meta.isOfficialCode ? texts.common.yes : texts.common.no}</span>
                  </div>
                  <div>
                    <span className="text-app-subtle">updatedAt: </span>
                    <span>{formatDateTime(detail.meta.updatedAt, loc)}</span>
                  </div>
                </div>
              ) : (
                <Text className="text-xs text-app-subtle">{texts.common.empty}</Text>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Text tone="strong" className="text-xs font-semibold uppercase tracking-wide">
                {cT.aliases}
              </Text>
              <DataTable<SdxCardDetail['aliases'][number]>
                rowKey={(a) => a.id}
                dataSource={detail.aliases ?? []}
                emptyText={texts.common.empty}
                columns={[
                  { title: 'type', dataIndex: 'aliasType', key: 'aliasType' },
                  {
                    title: 'value',
                    key: 'aliasValue',
                    render: (_, a) => <span className="font-mono text-xs">{a.aliasValue}</span>,
                  },
                  { title: 'source', dataIndex: 'source', key: 'source' },
                ]}
              />
            </div>

            <div className="flex flex-col gap-2">
              <Text tone="strong" className="text-xs font-semibold uppercase tracking-wide">
                {cT.timestamps}
              </Text>
              <DataTable<SdxCardDetail['timestamps'][number]>
                rowKey={(t) => t.game}
                dataSource={detail.timestamps ?? []}
                emptyText={texts.common.empty}
                columns={[
                  { title: texts.admin.downloadOrder.game, key: 'game', render: (_, t) => <Badge tone="neutral">{t.game}</Badge> },
                  {
                    title: texts.common.time,
                    key: 'updatedAt',
                    align: 'end',
                    render: (_, t) => <span className="font-mono text-xs">{formatDateTime(t.updatedAt, loc)}</span>,
                  },
                ]}
              />
            </div>
          </div>
        ) : null}
      </Drawer>
    </div>
  )
}
