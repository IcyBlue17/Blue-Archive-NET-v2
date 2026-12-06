import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Ban, CheckCircle2, ExternalLink, LogOut, RefreshCw, Search, Trash2 } from 'lucide-react'
import { apiSdx } from '@/api/client'
import type { PaginatedResp, SdxAdminUserSummary } from '@/api/types'
import { useI18n } from '@/lib/i18n'
import { fmtDateTime } from '@/lib/format'
import { PlayerAvatar } from '@/components/Avatar'
import {
  Badge,
  Button,
  EmptyState,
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
import { DangerConfirm } from './_shared'

type UserAction =
  | { type: 'ban'; user: SdxAdminUserSummary }
  | { type: 'unban'; user: SdxAdminUserSummary }
  | { type: 'kick'; user: SdxAdminUserSummary }
  | { type: 'delete'; user: SdxAdminUserSummary }
  | null

export function AdminUsersPage() {
  const { bi, t } = useI18n()
  const qc = useQueryClient()
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const [action, setAction] = useState<UserAction>(null)

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['admin', 'users', q, page],
    queryFn: () =>
      apiSdx<PaginatedResp<SdxAdminUserSummary>>('/api/sdx/admin/users', {
        query: { q: q.trim() || undefined, page, size: 20 },
      }),
  })

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['admin', 'users'] })
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('admin.users')}
        badge={data ? <Badge mono>{data.total}</Badge> : undefined}
        actions={
          <Button size="sm" variant="outline" loading={isFetching} onClick={() => void refetch()}>
            <RefreshCw className="h-3.5 w-3.5" />
            {t('common.refresh')}
          </Button>
        }
      />

      <div className="flex items-center gap-2">
        <div className="w-full max-w-sm">
          <Input
            leadingIcon={<Search className="h-3.5 w-3.5" />}
            placeholder={bi('搜索用户名 / 昵称 / 邮箱...', 'Search username, display name, email...')}
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setPage(0)
            }}
          />
        </div>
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
                <TableHeader>{bi('用户', 'User')}</TableHeader>
                <TableHeader>{bi('邮箱', 'Email')}</TableHeader>
                <TableHeader>{bi('角色 / 状态', 'Role / Status')}</TableHeader>
                <TableHeader className="text-right">{bi('卡数', 'Cards')}</TableHeader>
                <TableHeader>{bi('最近登录', 'Last Login')}</TableHeader>
                <TableHeader className="text-right">{t('common.actions')}</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.items.map((u) => (
                <TableRow key={u.auId}>
                  <TableCell className="font-mono text-xs text-fg-subtle">#{u.auId}</TableCell>
                  <TableCell>
                    <Link
                      to={`/admin/users/${u.auId}`}
                      className="font-medium text-fg hover:underline inline-flex items-center gap-2"
                    >
                      <PlayerAvatar
                        name={u.displayName || u.username}
                        username={u.username}
                        profilePicture={u.profilePicture}
                        preferPortrait
                        enableLookup={false}
                        size="sm"
                      />
                      <span>{u.displayName || u.username}</span>
                      <span className="text-xs text-fg-subtle">@{u.username}</span>
                    </Link>
                  </TableCell>
                  <TableCell className="text-xs text-fg-muted">
                    <span>{u.email}</span>
                    {!u.emailConfirmed ? (
                      <Badge tone="warning" className="ml-1.5">
                        {bi('未验证', 'Unverified')}
                      </Badge>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {u.role ? (
                        <Badge tone="info" mono>
                          {u.role}
                        </Badge>
                      ) : null}
                      {u.banned ? (
                        <Badge tone="danger">{t('common.banned')}</Badge>
                      ) : (
                        <Badge tone="success">{bi('正常', 'Active')}</Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs tabular-nums">{u.cardCount}</TableCell>
                  <TableCell className="font-mono text-xs text-fg-subtle whitespace-nowrap">
                    {fmtDateTime(u.lastLogin)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1">
                      <Link
                        to={`/admin/users/${u.auId}`}
                        className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs text-fg-muted hover:bg-surface-subtle hover:text-fg"
                        title={bi('详情', 'Detail')}
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                      {u.banned ? (
                        <Button
                          size="xs"
                          variant="ghost"
                          title={bi('解封', 'Unban')}
                          onClick={() => setAction({ type: 'unban', user: u })}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                        </Button>
                      ) : (
                        <Button
                          size="xs"
                          variant="ghost"
                          title={bi('封禁', 'Ban')}
                          onClick={() => setAction({ type: 'ban', user: u })}
                        >
                          <Ban className="h-3.5 w-3.5 text-danger" />
                        </Button>
                      )}
                      <Button
                        size="xs"
                        variant="ghost"
                        title={bi('踢下线', 'Kick')}
                        onClick={() => setAction({ type: 'kick', user: u })}
                      >
                        <LogOut className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="xs"
                        variant="ghost"
                        title={bi('软删除', 'Soft Delete')}
                        onClick={() => setAction({ type: 'delete', user: u })}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-danger" />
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

      <DangerConfirm
        open={action !== null}
        onClose={() => setAction(null)}
        title={
          action?.type === 'ban'
            ? bi(`封禁用户 @${action.user.username}`, `Ban @${action.user.username}`, `@${action.user.username} を BAN`)
            : action?.type === 'unban'
              ? bi(`解封用户 @${action.user.username}`, `Unban @${action.user.username}`, `@${action.user.username} の BAN を解除`)
              : action?.type === 'kick'
                ? bi(`踢出用户 @${action.user.username}`, `Kick @${action.user.username}`, `@${action.user.username} を切断`)
                : action?.type === 'delete'
                  ? bi(`软删除用户 @${action.user.username}`, `Soft-delete @${action.user.username}`, `@${action.user.username} を論理削除`)
                  : ''
        }
        action={action ? `user.${action.type}` : 'user.action'}
        target={action ? String(action.user.auId) : undefined}
        danger={action?.type !== 'unban'}
        onExecute={async ({ confirmToken, reason }) => {
          if (!action) return
          const id = action.user.auId
          if (action.type === 'ban') {
            await apiSdx(`/api/sdx/admin/users/${id}/ban`, {
              method: 'POST',
              reason,
              confirmToken,
              body: { kind: 'account_ban', reason, permanent: true, confirmToken },
            })
            toast.success(bi('已封禁用户', 'User banned'))
          } else if (action.type === 'unban') {
            await apiSdx(`/api/sdx/admin/users/${id}/unban`, {
              method: 'POST',
              reason,
              confirmToken,
              body: { reason, confirmToken },
            })
            toast.success(bi('已解封用户', 'User unbanned'))
          } else if (action.type === 'kick') {
            await apiSdx(`/api/sdx/admin/users/${id}/kick`, {
              method: 'POST',
              reason,
              confirmToken,
              body: { includeWeb: true, reason, confirmToken },
            })
            toast.success(bi('已踢出在线会话', 'User kicked'))
          } else if (action.type === 'delete') {
            await apiSdx(`/api/sdx/admin/users/${id}`, {
              method: 'DELETE',
              reason,
              confirmToken,
              body: { confirmToken, reason },
            })
            toast.success(bi('已软删除用户', 'User soft-deleted'))
          }
          invalidate()
        }}
      />
    </div>
  )
}
