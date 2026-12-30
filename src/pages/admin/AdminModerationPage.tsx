import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  Ban,
  Check,
  Gavel,
  MessageSquareWarning,
  Plus,
  RefreshCw,
  RotateCw,
  ShieldAlert,
  Undo2,
  X,
} from 'lucide-react'
import { apiSdx } from '@/api/client'
import type { PaginatedResp, SdxAppeal, SdxModerationItem, SdxSanction } from '@/api/types'
import { useI18n } from '@/lib/i18n'
import { fmtDateTime } from '@/lib/format'
import {
  Badge,
  Button,
  Dialog,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Pagination,
  Select,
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

type QueueDecision = { item: SdxModerationItem; action: 'approve' | 'reject' | 'warn' | 'ban' } | null
type AppealDecision = { appeal: SdxAppeal; action: 'approve' | 'reject' } | null

const STATUS_TONE: Record<string, 'neutral' | 'warning' | 'success' | 'danger'> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
  warned: 'warning',
  banned: 'danger',
}

export function AdminModerationPage() {
  const { bi, t } = useI18n()
  const qc = useQueryClient()
  const [tab, setTab] = useState<'queue' | 'sanctions' | 'appeals'>('queue')
  const [reloading, setReloading] = useState(false)

  // Queue filters
  const [qStatus, setQStatus] = useState('pending')
  const [qKind, setQKind] = useState('')
  const [qPage, setQPage] = useState(0)
  const [queueDecision, setQueueDecision] = useState<QueueDecision>(null)

  // Sanctions state
  const [sPage, setSPage] = useState(0)
  const [liftTarget, setLiftTarget] = useState<SdxSanction | null>(null)
  const [createSanctionOpen, setCreateSanctionOpen] = useState(false)
  const [sanctionForm, setSanctionForm] = useState({ auId: '', kind: 'warn', reason: '' })
  const [creatingSanction, setCreatingSanction] = useState(false)

  // Appeals state
  const [aPage, setAPage] = useState(0)
  const [appealDecision, setAppealDecision] = useState<AppealDecision>(null)

  const queueQuery = useQuery({
    queryKey: ['admin', 'mod-queue', qStatus, qKind, qPage],
    queryFn: () =>
      apiSdx<PaginatedResp<SdxModerationItem>>('/api/sdx/admin/moderation/queue', {
        query: {
          status: qStatus || undefined,
          kind: qKind || undefined,
          page: qPage,
          size: 20,
        },
      }),
    enabled: tab === 'queue',
  })

  const sanctionsQuery = useQuery({
    queryKey: ['admin', 'mod-sanctions', sPage],
    queryFn: () =>
      apiSdx<PaginatedResp<SdxSanction>>('/api/sdx/admin/moderation/sanctions', {
        query: { page: sPage, size: 20 },
      }),
    enabled: tab === 'sanctions',
  })

  const appealsQuery = useQuery({
    queryKey: ['admin', 'mod-appeals', aPage],
    queryFn: () =>
      apiSdx<PaginatedResp<SdxAppeal>>('/api/sdx/admin/moderation/appeals', {
        query: { page: aPage, size: 20 },
      }),
    enabled: tab === 'appeals',
  })

  const handleReload = async () => {
    setReloading(true)
    try {
      const res = await apiSdx<{ status: string; keywordsCount: number; providers: string[] }>(
        '/api/sdx/admin/moderation/reload',
        { method: 'POST' },
      )
      toast.success(bi(`词库已重载 (${res.keywordsCount} 条)`, `Moderation reloaded (${res.keywordsCount} keywords)`, `フィルターを再読み込みしました（${res.keywordsCount} 件）`))
    } catch (err) {
      toast.error(errMsg(err))
    } finally {
      setReloading(false)
    }
  }

  const handleCreateSanction = async () => {
    const auId = Number(sanctionForm.auId)
    if (!Number.isFinite(auId) || auId <= 0 || !sanctionForm.reason.trim()) {
      toast.error(bi('请填写有效的用户 ID 和原因', 'Valid user ID and reason are required'))
      return
    }
    setCreatingSanction(true)
    try {
      await apiSdx('/api/sdx/admin/moderation/sanctions', {
        method: 'POST',
        reason: sanctionForm.reason.trim(),
        body: { auId, kind: sanctionForm.kind, reason: sanctionForm.reason.trim() },
      })
      toast.success(bi('已创建处罚', 'Sanction issued'))
      setCreateSanctionOpen(false)
      setSanctionForm({ auId: '', kind: 'warn', reason: '' })
      void qc.invalidateQueries({ queryKey: ['admin', 'mod-sanctions'] })
    } catch (err) {
      toast.error(errMsg(err))
    } finally {
      setCreatingSanction(false)
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('admin.moderation')}
        actions={
          <>
            <Button size="sm" variant="outline" loading={reloading} onClick={() => void handleReload()}>
              <RotateCw className="h-3.5 w-3.5" />
              {bi('重载词库', 'Reload Filters')}
            </Button>
            {tab === 'sanctions' ? (
              <Button size="sm" variant="primary" onClick={() => setCreateSanctionOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                {bi('新增处罚', 'Issue Sanction')}
              </Button>
            ) : (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  if (tab === 'queue') void queueQuery.refetch()
                  else void appealsQuery.refetch()
                }}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {t('common.refresh')}
              </Button>
            )}
          </>
        }
      />

      <Tabs value={tab} onValueChange={(v) => setTab(v as 'queue' | 'sanctions' | 'appeals')}>
        <TabList>
          <Tab value="queue" badge={queueQuery.data?.total}>
            <ShieldAlert className="h-3.5 w-3.5" />
            {bi('审核队列', 'Queue')}
          </Tab>
          <Tab value="sanctions" badge={sanctionsQuery.data?.total}>
            <Gavel className="h-3.5 w-3.5" />
            {bi('处罚记录', 'Sanctions')}
          </Tab>
          <Tab value="appeals" badge={appealsQuery.data?.total}>
            <MessageSquareWarning className="h-3.5 w-3.5" />
            {bi('申诉', 'Appeals')}
          </Tab>
        </TabList>

        {/* Queue Tab */}
        <TabPanel value="queue" className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-36">
              <Select
                value={qStatus}
                onChange={(e) => {
                  setQStatus(e.target.value)
                  setQPage(0)
                }}
                options={[
                  { value: '', label: `${t('common.status')}: ${t('common.all')}` },
                  { value: 'pending', label: t('common.pending') },
                  { value: 'approved', label: t('common.approved') },
                  { value: 'rejected', label: t('common.rejected') },
                  { value: 'warned', label: bi('已警告', 'Warned') },
                  { value: 'banned', label: t('common.banned') },
                ]}
              />
            </div>
            <div className="w-44">
              <Select
                value={qKind}
                onChange={(e) => {
                  setQKind(e.target.value)
                  setQPage(0)
                }}
                options={[
                  { value: '', label: `${bi('类型', 'Kind')}: ${t('common.all')}` },
                  { value: 'user_name', label: 'user_name' },
                  { value: 'mai2_circle_name', label: 'mai2_circle_name' },
                  { value: 'chu3_team_name', label: 'chu3_team_name' },
                  { value: 'chu3_team_course_name', label: 'chu3_team_course_name' },
                  { value: 'photo', label: 'photo' },
                  { value: 'portrait', label: 'portrait' },
                ]}
              />
            </div>
          </div>

          {queueQuery.isLoading ? (
            <TableSkeleton rows={6} cols={6} />
          ) : !queueQuery.data || queueQuery.data.items.length === 0 ? (
            <EmptyState title={bi('审核队列为空', 'Moderation queue is empty')} />
          ) : (
            <>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeader>ID</TableHeader>
                    <TableHeader>{bi('类型 / 来源', 'Kind / Source')}</TableHeader>
                    <TableHeader>{bi('内容', 'Content')}</TableHeader>
                    <TableHeader>{t('common.status')}</TableHeader>
                    <TableHeader>{bi('举报', 'Reports')}</TableHeader>
                    <TableHeader className="text-right">{t('common.actions')}</TableHeader>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {queueQuery.data.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-mono text-xs text-fg-subtle">#{item.id}</TableCell>
                      <TableCell>
                        <Badge tone="neutral" mono>
                          {item.kind}
                        </Badge>
                        <div className="mt-0.5 text-[11px] text-fg-subtle">{item.provider}</div>
                      </TableCell>
                      <TableCell className="max-w-[280px]">
                        <div className="text-xs font-medium truncate">{item.content}</div>
                        {item.reason ? <div className="text-[11px] text-fg-subtle truncate">{item.reason}</div> : null}
                      </TableCell>
                      <TableCell>
                        <Badge tone={STATUS_TONE[item.status] ?? 'neutral'}>{item.status}</Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs tabular-nums">{item.reportCount}</TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            size="xs"
                            variant="ghost"
                            title={bi('通过', 'Approve')}
                            onClick={() => setQueueDecision({ item, action: 'approve' })}
                          >
                            <Check className="h-3.5 w-3.5 text-success" />
                          </Button>
                          <Button
                            size="xs"
                            variant="ghost"
                            title={bi('拒绝', 'Reject')}
                            onClick={() => setQueueDecision({ item, action: 'reject' })}
                          >
                            <X className="h-3.5 w-3.5 text-danger" />
                          </Button>
                          <Button
                            size="xs"
                            variant="ghost"
                            title={bi('警告', 'Warn')}
                            onClick={() => setQueueDecision({ item, action: 'warn' })}
                          >
                            <AlertTriangle className="h-3.5 w-3.5 text-warning" />
                          </Button>
                          <Button
                            size="xs"
                            variant="ghost"
                            title={bi('封禁', 'Ban')}
                            onClick={() => setQueueDecision({ item, action: 'ban' })}
                          >
                            <Ban className="h-3.5 w-3.5 text-danger" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination
                page={queueQuery.data.page}
                totalPages={queueQuery.data.totalPages}
                total={queueQuery.data.total}
                onPageChange={setQPage}
              />
            </>
          )}
        </TabPanel>

        {/* Sanctions Tab */}
        <TabPanel value="sanctions" className="space-y-4">
          {sanctionsQuery.isLoading ? (
            <TableSkeleton rows={6} cols={6} />
          ) : !sanctionsQuery.data || sanctionsQuery.data.items.length === 0 ? (
            <EmptyState title={t('common.empty')} />
          ) : (
            <>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeader>ID</TableHeader>
                    <TableHeader>User ID</TableHeader>
                    <TableHeader>{bi('类型', 'Kind')}</TableHeader>
                    <TableHeader>{t('common.reason')}</TableHeader>
                    <TableHeader>{t('common.status')}</TableHeader>
                    <TableHeader>{bi('时间', 'Created')}</TableHeader>
                    <TableHeader className="text-right">{t('common.actions')}</TableHeader>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {sanctionsQuery.data.items.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-mono text-xs text-fg-subtle">#{s.id}</TableCell>
                      <TableCell className="font-mono text-xs">#{s.auId}</TableCell>
                      <TableCell>
                        <Badge tone="warning" mono>
                          {s.kind}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs max-w-[260px] truncate">{s.reason}</TableCell>
                      <TableCell>
                        <Badge tone={s.active ? 'danger' : 'neutral'}>
                          {s.active ? t('common.active') : bi('已撤销', 'Lifted')}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-fg-subtle whitespace-nowrap">
                        {fmtDateTime(s.createdAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        {s.active ? (
                          <Button
                            size="xs"
                            variant="ghost"
                            title={bi('撤销处罚', 'Lift Sanction')}
                            onClick={() => setLiftTarget(s)}
                          >
                            <Undo2 className="h-3.5 w-3.5" />
                          </Button>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination
                page={sanctionsQuery.data.page}
                totalPages={sanctionsQuery.data.totalPages}
                total={sanctionsQuery.data.total}
                onPageChange={setSPage}
              />
            </>
          )}
        </TabPanel>

        {/* Appeals Tab */}
        <TabPanel value="appeals" className="space-y-4">
          {appealsQuery.isLoading ? (
            <TableSkeleton rows={6} cols={5} />
          ) : !appealsQuery.data || appealsQuery.data.items.length === 0 ? (
            <EmptyState title={bi('暂无申诉', 'No appeals')} />
          ) : (
            <>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeader>ID</TableHeader>
                    <TableHeader>{bi('用户 / 处罚', 'User / Sanction')}</TableHeader>
                    <TableHeader>{bi('申诉理由', 'Appeal Reason')}</TableHeader>
                    <TableHeader>{t('common.status')}</TableHeader>
                    <TableHeader>{bi('提交时间', 'Submitted')}</TableHeader>
                    <TableHeader className="text-right">{t('common.actions')}</TableHeader>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {appealsQuery.data.items.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell className="font-mono text-xs text-fg-subtle">#{a.id}</TableCell>
                      <TableCell className="font-mono text-xs">
                        u#{a.auId} s#{a.sanctionId}
                      </TableCell>
                      <TableCell className="text-xs max-w-[300px] truncate">{a.reason}</TableCell>
                      <TableCell>
                        <Badge tone={STATUS_TONE[a.status] ?? 'neutral'}>{a.status}</Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-fg-subtle whitespace-nowrap">
                        {fmtDateTime(a.createdAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        {a.status === 'pending' ? (
                          <div className="inline-flex items-center gap-1">
                            <Button
                              size="xs"
                              variant="ghost"
                              title={bi('通过申诉', 'Approve')}
                              onClick={() => setAppealDecision({ appeal: a, action: 'approve' })}
                            >
                              <Check className="h-3.5 w-3.5 text-success" />
                            </Button>
                            <Button
                              size="xs"
                              variant="ghost"
                              title={bi('驳回申诉', 'Reject')}
                              onClick={() => setAppealDecision({ appeal: a, action: 'reject' })}
                            >
                              <X className="h-3.5 w-3.5 text-danger" />
                            </Button>
                          </div>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination
                page={appealsQuery.data.page}
                totalPages={appealsQuery.data.totalPages}
                total={appealsQuery.data.total}
                onPageChange={setAPage}
              />
            </>
          )}
        </TabPanel>
      </Tabs>

      {/* Queue Decision */}
      <DangerConfirm
        open={queueDecision !== null}
        onClose={() => setQueueDecision(null)}
        title={
          queueDecision
            ? bi(`审核 #${queueDecision.item.id}: ${queueDecision.action}`, `Decide #${queueDecision.item.id}: ${queueDecision.action}`, `審査 #${queueDecision.item.id}: ${queueDecision.action}`)
            : ''
        }
        action={`moderation.${queueDecision?.action ?? 'decide'}`}
        target={queueDecision ? String(queueDecision.item.id) : undefined}
        danger={queueDecision?.action !== 'approve'}
        requireReason={queueDecision?.action !== 'approve'}
        summary={queueDecision ? queueDecision.item.content : undefined}
        onExecute={async ({ confirmToken, reason }) => {
          if (!queueDecision) return
          await apiSdx(`/api/sdx/admin/moderation/items/${queueDecision.item.id}/decide`, {
            method: 'POST',
            reason: reason || undefined,
            confirmToken,
            body: { action: queueDecision.action, reason: reason || undefined, confirmToken },
          })
          toast.success(bi('审核处理完成', 'Moderation decision applied'))
          void qc.invalidateQueries({ queryKey: ['admin', 'mod-queue'] })
        }}
      />

      {/* Lift Sanction */}
      <DangerConfirm
        open={liftTarget !== null}
        onClose={() => setLiftTarget(null)}
        title={bi(`撤销处罚 #${liftTarget?.id ?? ''}`, `Lift Sanction #${liftTarget?.id ?? ''}`, `処分を解除 #${liftTarget?.id ?? ''}`)}
        action="sanction.revoke"
        target={liftTarget ? String(liftTarget.id) : undefined}
        danger={false}
        onExecute={async ({ confirmToken, reason }) => {
          if (!liftTarget) return
          await apiSdx(`/api/sdx/admin/moderation/sanctions/${liftTarget.id}`, {
            method: 'DELETE',
            reason,
            confirmToken,
            body: { reason, confirmToken },
          })
          toast.success(bi('处罚已撤销', 'Sanction lifted'))
          void qc.invalidateQueries({ queryKey: ['admin', 'mod-sanctions'] })
        }}
      />

      {/* Appeal Decision */}
      <DangerConfirm
        open={appealDecision !== null}
        onClose={() => setAppealDecision(null)}
        title={
          appealDecision?.action === 'approve'
            ? bi(`通过申诉 #${appealDecision.appeal.id}`, `Approve Appeal #${appealDecision.appeal.id}`, `異議申し立てを承認 #${appealDecision.appeal.id}`)
            : bi(`驳回申诉 #${appealDecision?.appeal.id ?? ''}`, `Reject Appeal #${appealDecision?.appeal.id ?? ''}`, `異議申し立てを却下 #${appealDecision?.appeal.id ?? ''}`)
        }
        action={`appeal.${appealDecision?.action ?? 'decide'}`}
        target={appealDecision ? String(appealDecision.appeal.id) : undefined}
        danger={appealDecision?.action === 'reject'}
        requireReason={false}
        onExecute={async ({ confirmToken, reason }) => {
          if (!appealDecision) return
          await apiSdx(`/api/sdx/admin/moderation/appeals/${appealDecision.appeal.id}/decide`, {
            method: 'POST',
            reason: reason || undefined,
            confirmToken,
            body: { action: appealDecision.action, reason: reason || undefined, confirmToken },
          })
          toast.success(bi('申诉已处理', 'Appeal decided'))
          void qc.invalidateQueries({ queryKey: ['admin', 'mod-appeals'] })
        }}
      />

      {/* Create Sanction Dialog */}
      <Dialog
        open={createSanctionOpen}
        onClose={() => setCreateSanctionOpen(false)}
        title={bi('新增处罚', 'Issue Sanction')}
        size="sm"
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setCreateSanctionOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button size="sm" variant="danger" loading={creatingSanction} onClick={() => void handleCreateSanction()}>
              {t('common.confirm')}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="User ID (auId)" required>
            <Input
              type="number"
              value={sanctionForm.auId}
              onChange={(e) => setSanctionForm((f) => ({ ...f, auId: e.target.value }))}
              placeholder="1001"
              autoFocus
            />
          </Field>
          <Field label={bi('处罚类型', 'Kind')} required>
            <Select
              value={sanctionForm.kind}
              onChange={(e) => setSanctionForm((f) => ({ ...f, kind: e.target.value }))}
              options={[
                { value: 'warn', label: 'warn' },
                { value: 'account_ban', label: 'account_ban' },
                { value: 'forced_rename', label: 'forced_rename' },
                { value: 'upload_ban', label: 'upload_ban' },
              ]}
            />
          </Field>
          <Field label={t('common.reason')} required>
            <Input
              value={sanctionForm.reason}
              onChange={(e) => setSanctionForm((f) => ({ ...f, reason: e.target.value }))}
              placeholder={bi('处罚原因', 'Reason')}
            />
          </Field>
        </div>
      </Dialog>
    </div>
  )
}
