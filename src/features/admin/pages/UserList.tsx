import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ArrowsClockwise, MagnifyingGlass } from '@phosphor-icons/react'
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  DangerConfirmModal,
  DataTable,
  Input,
  NumberInput,
  Select,
  Text,
} from '@/components/ui'
import type { ColumnDef } from '@/components/ui'
import * as usersApi from '@/features/admin/api/users'
import type { AdminUserSummary } from '@/features/admin/api/users'
import * as sdxAdmin from '@/features/admin/api/sdxAdmin'
import type { SdxAdminUserSummary } from '@/features/admin/api/sdxAdmin'
import { useAppTexts } from '@/content/texts'
import { useAdmin } from '@/hooks/useAdmin'
import { formatDateTime } from '@/lib/datetime'
import { useI18n } from '@/lib/i18n'
import { qk } from '@/lib/query'
import { useToast } from '@/components/ui/toast'

const PAGE_SIZE = 20

function formatEpoch(raw: number | undefined | null, loc: 'zh' | 'en'): string {
  if (!raw) return '—'
  return formatDateTime(raw < 1e12 ? raw * 1000 : raw, loc)
}

export function AdminUserListPage() {
  const texts = useAppTexts()
  const { locale } = useI18n()
  const loc = locale === 'en' ? 'en' : 'zh'
  const toast = useToast()
  const qc = useQueryClient()
  const { isSdxAdmin, hasPerm } = useAdmin()

  const sdxMode = isSdxAdmin && hasPerm('user.read')
  const canBan = isSdxAdmin && hasPerm('user.ban')
  const canKick = isSdxAdmin && hasPerm('session.kick')
  const u = texts.sdx.adminOps.users

  const [page, setPage] = useState(0)
  const [searchInput, setSearchInput] = useState('')
  const [submittedQ, setSubmittedQ] = useState('')
  const [selectedKeys, setSelectedKeys] = useState<(string | number)[]>([])
  const [massKind, setMassKind] = useState<string>('account_ban')
  const [massHours, setMassHours] = useState<number>(0)
  const [includeWeb, setIncludeWeb] = useState(true)
  const [batchAction, setBatchAction] = useState<'mass_ban' | 'mass_kick' | null>(null)

  // SorutoDX paginated search query
  const sdxQuery = useQuery({
    queryKey: qk.sdxUsers(submittedQ, page),
    queryFn: () => sdxAdmin.searchUsers(submittedQ, page, PAGE_SIZE),
    enabled: sdxMode,
  })

  // Legacy /api/v2/admin/user/* fallback
  const [legacySearchMode, setLegacySearchMode] = useState<AdminUserSummary[] | null>(null)
  const [legacySearching, setLegacySearching] = useState(false)
  const [legacyErr, setLegacyErr] = useState<string | null>(null)

  const legacyListQuery = useQuery({
    queryKey: qk.adminUsers(page),
    queryFn: () => usersApi.listUsers(page, PAGE_SIZE),
    enabled: !sdxMode && legacySearchMode === null,
  })

  async function submitSearch(e?: React.FormEvent) {
    e?.preventDefault()
    const trimmed = searchInput.trim()
    if (sdxMode) {
      setPage(0)
      setSelectedKeys([])
      setSubmittedQ(trimmed)
      return
    }
    setLegacyErr(null)
    if (!trimmed) {
      setLegacySearchMode(null)
      setPage(0)
      return
    }
    setLegacySearching(true)
    try {
      const hits = await usersApi.searchUsers(trimmed)
      setLegacySearchMode(hits)
    } catch (err) {
      setLegacyErr(err instanceof Error ? err.message : texts.common.error)
    } finally {
      setLegacySearching(false)
    }
  }

  function clearSearch() {
    setSearchInput('')
    if (sdxMode) {
      setSubmittedQ('')
      setPage(0)
      setSelectedKeys([])
    } else {
      setLegacySearchMode(null)
      setLegacyErr(null)
      setPage(0)
    }
  }

  const selectedIds = selectedKeys
    .map((k) => Number(k))
    .filter((n) => Number.isFinite(n) && n > 0)

  const sdxColumns: ColumnDef<SdxAdminUserSummary>[] = [
    {
      title: texts.common.id,
      key: 'auId',
      width: 84,
      fixed: 'left',
      render: (_, r) => (
        <Link to={`/admin/users/${r.auId}`} className="font-mono text-xs font-medium text-app-brand hover:underline tabular-nums">
          #{r.auId}
        </Link>
      ),
    },
    {
      title: texts.authPages.username,
      key: 'username',
      render: (_, r) => (
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-medium text-app-strong">{r.username}</span>
            {r.role ? <Badge tone="accent">{r.role}</Badge> : null}
          </div>
          {r.displayName && r.displayName !== r.username ? (
            <div className="text-app-subtle truncate text-xs">{r.displayName}</div>
          ) : null}
        </div>
      ),
    },
    {
      title: texts.admin.email,
      key: 'email',
      render: (_, r) => (
        <div className="min-w-0">
          <div className="truncate text-xs text-app-default">{r.email || '—'}</div>
          <div className="text-[11px] text-app-subtle">
            {r.emailConfirmed ? texts.admin.emailVerified : texts.common.no}
          </div>
        </div>
      ),
    },
    {
      title: texts.admin.cards,
      key: 'cardCount',
      align: 'end',
      render: (_, r) => <span className="tabular-nums">{r.cardCount}</span>,
    },
    {
      title: texts.admin.downloadOrder.status,
      key: 'banned',
      render: (_, r) =>
        r.banned ? (
          <div className="flex flex-col gap-0.5">
            <Badge tone="danger" dot>{u.banned}</Badge>
            {r.banReason ? <span className="text-[11px] text-app-subtle line-clamp-1">{r.banReason}</span> : null}
          </div>
        ) : (
          <Badge tone="success" dot>{u.normal}</Badge>
        ),
    },
    {
      title: texts.homePage.lastLogin,
      key: 'lastLogin',
      render: (_, r) => <span className="text-xs text-app-subtle tabular-nums">{formatEpoch(r.lastLogin, loc)}</span>,
    },
    {
      title: '',
      key: 'action',
      align: 'end',
      render: (_, r) => (
        <Link to={`/admin/users/${r.auId}`}>
          <Button size="sm" variant="outline">
            {texts.admin.detail}
          </Button>
        </Link>
      ),
    },
  ]

  const legacyColumns: ColumnDef<AdminUserSummary>[] = [
    { title: texts.common.id, dataIndex: 'id', key: 'id', width: 80, fixed: 'left' },
    { title: texts.authPages.username, dataIndex: 'username', key: 'username' },
    { title: texts.admin.displayName, dataIndex: 'displayName', key: 'displayName' },
    { title: texts.admin.email, dataIndex: 'email', key: 'email' },
    { title: texts.admin.cards, dataIndex: 'cardCount', key: 'cardCount', align: 'end' },
    {
      title: '',
      key: 'action',
      align: 'end',
      render: (_, r) => (
        <Link to={`/admin/users/${r.id}`}>
          <Button size="sm" variant="outline">
            {texts.admin.detail}
          </Button>
        </Link>
      ),
    },
  ]

  if (sdxMode) {
    return (
      <div className="flex flex-col gap-4">
        <form onSubmit={(e) => void submitSearch(e)} className="flex flex-wrap items-center gap-2">
          <div className="min-w-[240px] flex-1">
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={u.searchPlaceholder}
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
            loading={sdxQuery.isFetching}
            icon={<ArrowsClockwise className="size-4" />}
            onClick={() => void sdxQuery.refetch()}
          >
            {texts.sdx.common.refresh}
          </Button>
        </form>

        {sdxQuery.error ? (
          <Alert
            tone="danger"
            title={texts.common.loadingFailed}
            description={sdxQuery.error instanceof Error ? sdxQuery.error.message : texts.common.error}
          />
        ) : null}

        {selectedIds.length > 0 && (canBan || canKick) ? (
          <div className="border-app-line bg-app-recessed/70 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="accent">{u.selectedCount(selectedIds.length)}</Badge>
              {canBan ? (
                <>
                  <Select
                    size="sm"
                    className="w-36"
                    value={massKind}
                    onChange={(v) => setMassKind(v)}
                    options={[
                      { value: 'account_ban', label: 'account_ban' },
                      { value: 'warn', label: 'warn' },
                      { value: 'upload_ban', label: 'upload_ban' },
                      { value: 'forced_rename', label: 'forced_rename' },
                    ]}
                  />
                  <div className="flex items-center gap-1.5 text-xs text-app-subtle">
                    <span>{u.durationHours}:</span>
                    <NumberInput
                      className="w-24"
                      min={0}
                      value={massHours}
                      onValueChange={(v) => setMassHours(v ?? 0)}
                    />
                  </div>
                </>
              ) : null}
              {canKick ? (
                <Checkbox checked={includeWeb} onChange={setIncludeWeb} className="text-xs">
                  {u.includeWeb}
                </Checkbox>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {canBan ? (
                <Button size="sm" danger onClick={() => setBatchAction('mass_ban')}>
                  {u.massBan}
                </Button>
              ) : null}
              {canKick ? (
                <Button size="sm" variant="danger-outline" onClick={() => setBatchAction('mass_kick')}>
                  {u.massKick}
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}

        <DataTable<SdxAdminUserSummary>
          rowKey={(r) => r.auId}
          dataSource={sdxQuery.data?.items ?? []}
          columns={sdxColumns}
          loading={sdxQuery.isLoading}
          selectable={canBan || canKick}
          selectedKeys={selectedKeys}
          onSelectionChange={setSelectedKeys}
          emptyText={texts.common.empty}
          serverPagination={
            sdxQuery.data
              ? {
                  page,
                  pageSize: PAGE_SIZE,
                  total: sdxQuery.data.total,
                  onPageChange: (next) => {
                    setPage(next)
                    setSelectedKeys([])
                  },
                }
              : undefined
          }
        />

        <DangerConfirmModal
          open={batchAction !== null}
          onClose={() => setBatchAction(null)}
          title={batchAction === 'mass_ban' ? u.massBan : u.massKick}
          action={batchAction ?? 'mass_ban'}
          targetSummary={u.selectedCount(selectedIds.length)}
          onConfirm={async (guard) => {
            if (batchAction === 'mass_ban') {
              await sdxAdmin.massBanUsers(
                {
                  auIds: selectedIds,
                  kind: massKind,
                  durationHours: massHours > 0 ? massHours : undefined,
                },
                guard,
              )
            } else if (batchAction === 'mass_kick') {
              await sdxAdmin.massKickUsers({ auIds: selectedIds, includeWeb }, guard)
            }
            setSelectedKeys([])
            await qc.invalidateQueries({ queryKey: ['sdx-admin-users'] })
            toast.add({ title: texts.common.saved, variant: 'success' })
          }}
        />
      </div>
    )
  }

  const legacyRows = legacySearchMode ?? legacyListQuery.data?.content ?? []
  const err = legacyErr ?? (legacyListQuery.error instanceof Error ? legacyListQuery.error.message : null)

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={(e) => void submitSearch(e)} className="flex flex-wrap gap-2">
        <div className="min-w-[220px] flex-1">
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={texts.admin.userSearchPlaceholder}
          />
        </div>
        <Button type="submit" variant="primary" loading={legacySearching}>
          {texts.common.search}
        </Button>
        {legacySearchMode ? (
          <Button type="button" variant="outline" onClick={clearSearch}>
            {texts.common.clear}
          </Button>
        ) : null}
      </form>

      {err ? <Alert tone="danger" description={err} /> : null}

      <DataTable<AdminUserSummary>
        rowKey={(r) => r.id}
        dataSource={legacyRows}
        columns={legacyColumns}
        loading={legacyListQuery.isLoading || legacySearching}
        emptyText={texts.common.empty}
        serverPagination={
          legacyListQuery.data && !legacySearchMode
            ? {
                page,
                pageSize: PAGE_SIZE,
                total: legacyListQuery.data.totalElements,
                onPageChange: setPage,
              }
            : undefined
        }
      />

      {!legacyListQuery.data && !legacySearchMode ? (
        <Text className="text-xs text-app-subtle">{texts.common.empty}</Text>
      ) : null}
    </div>
  )
}
