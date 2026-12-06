import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Ban, CheckCircle2, Eye, Link2, RefreshCw, Search, Unlink } from 'lucide-react'
import { apiSdx } from '@/api/client'
import type { PaginatedResp, SdxCardDetail, SdxCardSummary } from '@/api/types'
import { useI18n } from '@/lib/i18n'
import { fmtDateTime, formatCardLuid } from '@/lib/format'
import {
  Badge,
  Button,
  ConfirmDialog,
  Dialog,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Pagination,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
  toast,
} from '@/components/ui'
import { DangerConfirm, errMsg, issueConfirmToken } from './_shared'

export function AdminCardsPage() {
  const { bi, t } = useI18n()
  const qc = useQueryClient()
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const [detailId, setDetailId] = useState<number | null>(null)
  const [banTarget, setBanTarget] = useState<SdxCardSummary | null>(null)
  const [unbindTarget, setUnbindTarget] = useState<SdxCardSummary | null>(null)
  const [rebindTarget, setRebindTarget] = useState<SdxCardSummary | null>(null)
  const [rebindUsername, setRebindUsername] = useState('')
  const [rebindReason, setRebindReason] = useState('')
  const [rebindLoading, setRebindLoading] = useState(false)

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['admin', 'cards', q, page],
    queryFn: () =>
      apiSdx<PaginatedResp<SdxCardSummary>>('/api/sdx/admin/cards', {
        query: { q: q.trim() || undefined, page, size: 20 },
      }),
  })

  const detailQuery = useQuery({
    queryKey: ['admin', 'card', detailId],
    queryFn: () => apiSdx<SdxCardDetail>(`/api/sdx/admin/cards/${detailId}`),
    enabled: detailId !== null,
  })

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['admin', 'cards'] })
    if (detailId !== null) void qc.invalidateQueries({ queryKey: ['admin', 'card', detailId] })
  }

  const handleRebind = async () => {
    if (!rebindTarget) return
    if (!rebindUsername.trim()) {
      toast.error(bi('请输入目标用户名', 'Target username is required'))
      return
    }
    setRebindLoading(true)
    try {
      const reason = rebindReason.trim() || 'Admin rebind'
      const confirmToken = await issueConfirmToken('card.rebind', String(rebindTarget.id))
      await apiSdx(`/api/sdx/admin/cards/${rebindTarget.id}/rebind`, {
        method: 'POST',
        reason,
        confirmToken,
        body: { username: rebindUsername.trim(), reason, confirmToken },
      })
      toast.success(bi('卡片已重新绑定', 'Card rebound'))
      setRebindTarget(null)
      setRebindUsername('')
      setRebindReason('')
      invalidate()
    } catch (err) {
      toast.error(errMsg(err))
    } finally {
      setRebindLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('admin.cards')}
        badge={data ? <Badge mono>{data.total}</Badge> : undefined}
        actions={
          <Button size="sm" variant="outline" loading={isFetching} onClick={() => void refetch()}>
            <RefreshCw className="h-3.5 w-3.5" />
            {t('common.refresh')}
          </Button>
        }
      />

      <div className="w-full max-w-sm">
        <Input
          leadingIcon={<Search className="h-3.5 w-3.5" />}
          placeholder={bi('搜索卡号 LUID / 用户名...', 'Search LUID or username...')}
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setPage(0)
          }}
        />
      </div>

      {isLoading ? (
        <TableSkeleton rows={8} cols={6} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState title={t('common.empty')} />
      ) : (
        <>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeader>ID</TableHeader>
                <TableHeader>LUID</TableHeader>
                <TableHeader>{bi('绑定用户', 'Owner')}</TableHeader>
                <TableHeader>{t('common.status')}</TableHeader>
                <TableHeader>{bi('最近访问', 'Last Access')}</TableHeader>
                <TableHeader className="text-right">{t('common.actions')}</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.items.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-mono text-xs text-fg-subtle">#{c.id}</TableCell>
                  <TableCell className="font-mono text-xs">{formatCardLuid(c.luid)}</TableCell>
                  <TableCell className="text-xs">
                    {c.username ? (
                      <span className="font-medium">@{c.username}</span>
                    ) : (
                      <span className="text-fg-subtle">{bi('未绑定', 'Unbound')}</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      {c.isGhost ? <Badge tone="neutral">Ghost</Badge> : null}
                      {c.rankingBanned ? (
                        <Badge tone="danger">{bi('榜单封禁', 'Rank Banned')}</Badge>
                      ) : (
                        <Badge tone="success">{bi('正常', 'OK')}</Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-fg-subtle whitespace-nowrap">
                    {fmtDateTime(c.accessTime ?? c.registerTime)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1">
                      <Button size="xs" variant="ghost" title={bi('详情', 'Detail')} onClick={() => setDetailId(c.id)}>
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="xs"
                        variant="ghost"
                        title={c.rankingBanned ? bi('解除榜单封禁', 'Unban Ranking') : bi('封禁榜单', 'Ban Ranking')}
                        onClick={() => setBanTarget(c)}
                      >
                        {c.rankingBanned ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                        ) : (
                          <Ban className="h-3.5 w-3.5 text-danger" />
                        )}
                      </Button>
                      <Button
                        size="xs"
                        variant="ghost"
                        title={bi('解绑', 'Unbind')}
                        disabled={!c.username}
                        onClick={() => setUnbindTarget(c)}
                      >
                        <Unlink className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="xs"
                        variant="ghost"
                        title={bi('重绑', 'Rebind')}
                        onClick={() => {
                          setRebindTarget(c)
                          setRebindUsername(c.username || '')
                          setRebindReason('')
                        }}
                      >
                        <Link2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPageChange={setPage} />
        </>
      )}

      {/* Detail Dialog */}
      <Dialog
        open={detailId !== null}
        onClose={() => setDetailId(null)}
        title={detailId ? bi(`卡片详情 #${detailId}`, `Card #${detailId}`, `カード #${detailId}`) : ''}
        size="lg"
      >
        {detailQuery.isLoading ? (
          <TableSkeleton rows={4} cols={2} />
        ) : detailQuery.data ? (
          <div className="space-y-4 text-xs">
            <dl className="grid grid-cols-2 gap-3 rounded-md bg-surface-subtle/60 p-3">
              <div>
                <dt className="text-fg-subtle">LUID</dt>
                <dd className="mt-0.5 font-mono font-medium">{formatCardLuid(detailQuery.data.card.luid)}</dd>
              </div>
              <div>
                <dt className="text-fg-subtle">ExtID</dt>
                <dd className="mt-0.5 font-mono">{detailQuery.data.card.extId}</dd>
              </div>
              <div>
                <dt className="text-fg-subtle">{bi('绑定用户', 'Owner')}</dt>
                <dd className="mt-0.5 font-medium">{detailQuery.data.card.username || '—'}</dd>
              </div>
              <div>
                <dt className="text-fg-subtle">Portal State</dt>
                <dd className="mt-0.5 font-mono">
                  {detailQuery.data.meta
                    ? `state=${detailQuery.data.meta.portalState} · company=${detailQuery.data.meta.companyCode}`
                    : '—'}
                </dd>
              </div>
            </dl>

            <div>
              <div className="font-medium text-fg mb-1.5">{bi('游戏活跃时间', 'Game Timestamps')}</div>
              {detailQuery.data.timestamps.length === 0 ? (
                <div className="text-fg-subtle">{t('common.empty')}</div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {detailQuery.data.timestamps.map((ts) => (
                    <Badge key={ts.game} tone="neutral" mono>
                      {ts.game}: {fmtDateTime(ts.updatedAt)}
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            {detailQuery.data.aliases.length > 0 ? (
              <div>
                <div className="font-medium text-fg mb-1.5">{bi('卡号别名', 'Aliases')}</div>
                <div className="space-y-1">
                  {detailQuery.data.aliases.map((al) => (
                    <div key={al.id} className="flex items-center justify-between rounded border border-border px-2.5 py-1.5 font-mono">
                      <span>
                        {al.aliasType}: {al.aliasValue}
                      </span>
                      <span className="text-fg-subtle">{al.source}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          <EmptyState title={t('common.error')} />
        )}
      </Dialog>

      {/* Ranking Ban Toggle */}
      <DangerConfirm
        open={banTarget !== null}
        onClose={() => setBanTarget(null)}
        title={
          banTarget?.rankingBanned
            ? bi(`解除榜单封禁 #${banTarget.id}`, `Lift ranking ban #${banTarget.id}`, `ランキング除外を解除 #${banTarget.id}`)
            : bi(`封禁排行榜 #${banTarget?.id ?? ''}`, `Ban card from rankings #${banTarget?.id ?? ''}`, `カードをランキングから除外 #${banTarget?.id ?? ''}`)
        }
        action="card.ban"
        target={banTarget ? String(banTarget.id) : undefined}
        danger={!banTarget?.rankingBanned}
        onExecute={async ({ confirmToken, reason }) => {
          if (!banTarget) return
          await apiSdx(`/api/sdx/admin/cards/${banTarget.id}/ban`, {
            method: 'POST',
            reason,
            confirmToken,
            body: { rankingBanned: !banTarget.rankingBanned, reason, confirmToken },
          })
          toast.success(
            banTarget.rankingBanned ? bi('已解除榜单封禁', 'Ranking ban lifted') : bi('已封禁榜单', 'Card ranking banned'),
          )
          invalidate()
        }}
      />

      {/* Unbind */}
      <DangerConfirm
        open={unbindTarget !== null}
        onClose={() => setUnbindTarget(null)}
        title={bi(`解绑卡片 #${unbindTarget?.id ?? ''}`, `Unbind card #${unbindTarget?.id ?? ''}`, `カードの紐付けを解除 #${unbindTarget?.id ?? ''}`)}
        action="card.unbind"
        target={unbindTarget ? String(unbindTarget.id) : undefined}
        onExecute={async ({ confirmToken, reason }) => {
          if (!unbindTarget) return
          await apiSdx(`/api/sdx/admin/cards/${unbindTarget.id}/unbind`, {
            method: 'POST',
            reason,
            confirmToken,
            body: { reason, confirmToken },
          })
          toast.success(bi('卡片已解绑', 'Card unbound'))
          invalidate()
        }}
      />

      {/* Rebind */}
      <ConfirmDialog
        open={rebindTarget !== null}
        onClose={() => setRebindTarget(null)}
        onConfirm={handleRebind}
        title={bi(`重绑卡片 #${rebindTarget?.id ?? ''}`, `Rebind card #${rebindTarget?.id ?? ''}`, `カードを再紐付け #${rebindTarget?.id ?? ''}`)}
        confirmLabel={bi('重绑', 'Rebind')}
        cancelLabel={t('common.cancel')}
        loading={rebindLoading}
      >
        <div className="space-y-3">
          <Field label={bi('目标用户名', 'Target Username')} required>
            <Input
              value={rebindUsername}
              onChange={(e) => setRebindUsername(e.target.value)}
              placeholder="username"
              autoFocus
            />
          </Field>
          <Field label={t('common.reason')}>
            <Input
              value={rebindReason}
              onChange={(e) => setRebindReason(e.target.value)}
              placeholder={bi('简述原因', 'Reason')}
            />
          </Field>
        </div>
      </ConfirmDialog>
    </div>
  )
}
