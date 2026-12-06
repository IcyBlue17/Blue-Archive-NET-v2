import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Ban, CheckCircle2, CreditCard, KeyRound, LogOut, Radio, ShieldAlert, Trash2 } from 'lucide-react'
import { apiSdx } from '@/api/client'
import type { SdxAdminUserDetail } from '@/api/types'
import { useI18n } from '@/lib/i18n'
import { CountryCode } from '@/components/CountryCode'
import { fmtDateTime, formatCardLuid } from '@/lib/format'
import { PlayerAvatar } from '@/components/Avatar'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  PageSkeleton,
  SectionHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from '@/components/ui'
import { DangerConfirm } from './_shared'

type DetailAction = 'ban' | 'unban' | 'kick' | 'delete' | null

export function AdminUserDetailPage({ auId: auIdProp }: { auId?: number } = {}) {
  const params = useParams<{ auId: string }>()
  const auId = auIdProp ?? Number(params.auId)
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { bi, t } = useI18n()
  const [action, setAction] = useState<DetailAction>(null)

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['admin', 'user', auId],
    queryFn: () => apiSdx<SdxAdminUserDetail>(`/api/sdx/admin/users/${auId}`),
    enabled: Number.isFinite(auId) && auId > 0,
  })

  if (isLoading) return <PageSkeleton />
  if (!data) {
    return (
      <EmptyState
        title={bi('未找到用户', 'User not found')}
        action={
          <Link to="/admin/users">
            <Button size="sm">{t('common.back')}</Button>
          </Link>
        }
      />
    )
  }

  const u = data.user

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-xs text-fg-muted">
        <Link to="/admin/users" className="inline-flex items-center gap-1 hover:text-fg">
          <ArrowLeft className="h-3.5 w-3.5" />
          {t('admin.users')}
        </Link>
        <span>/</span>
        <span className="font-mono text-fg">#{u.auId}</span>
      </div>

      <PageHeader
        title={`${u.displayName || u.username} (@${u.username})`}
        badge={
          <div className="flex items-center gap-1.5">
            {data.role ? (
              <Badge tone="info" mono>
                {data.role}
              </Badge>
            ) : null}
            {u.banned ? (
              <Badge tone="danger">{t('common.banned')}</Badge>
            ) : (
              <Badge tone="success">{bi('正常', 'Active')}</Badge>
            )}
          </div>
        }
        actions={
          <>
            {u.banned ? (
              <Button size="sm" variant="outline" onClick={() => setAction('unban')}>
                <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                {bi('解封', 'Unban')}
              </Button>
            ) : (
              <Button size="sm" variant="outline" onClick={() => setAction('ban')}>
                <Ban className="h-3.5 w-3.5 text-danger" />
                {bi('封禁', 'Ban')}
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={() => setAction('kick')}>
              <LogOut className="h-3.5 w-3.5" />
              {bi('踢下线', 'Kick')}
            </Button>
            <Button size="sm" variant="danger" onClick={() => setAction('delete')}>
              <Trash2 className="h-3.5 w-3.5" />
              {bi('删除用户', 'Delete User')}
            </Button>
          </>
        }
      />

      {/* Profile Meta */}
      <Card className="space-y-4">
        <div className="flex items-center gap-3">
          <PlayerAvatar
            name={u.displayName || u.username}
            username={u.username}
            profilePicture={u.profilePicture}
            size="lg"
          />
          <div className="min-w-0">
            <div className="text-sm font-semibold text-fg truncate">{u.displayName || u.username}</div>
            <div className="text-xs font-mono text-fg-subtle truncate">@{u.username}</div>
            {u.profileLocation || u.profileBio ? (
              <div className="mt-1 text-xs text-fg-muted truncate">
                {[u.profileLocation, u.profileBio].filter(Boolean).join(' ')}
              </div>
            ) : null}
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4 text-xs border-t border-border pt-3">
          <div>
            <dt className="text-fg-subtle">{bi('邮箱', 'Email')}</dt>
            <dd className="mt-0.5 font-medium text-fg break-all">{u.email}</dd>
          </div>
          <div>
            <dt className="text-fg-subtle">{bi('地区', 'Region')}</dt>
            <dd className="mt-0.5 font-medium text-fg">
              <span className="inline-flex items-center gap-1.5">
                <CountryCode code={u.country} textClassName="text-fg font-medium tracking-normal" />
                {u.region ? <span>/ {u.region}</span> : null}
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-fg-subtle">{bi('注册时间', 'Registered')}</dt>
            <dd className="mt-0.5 font-mono text-fg">{fmtDateTime(u.regTime)}</dd>
          </div>
          <div>
            <dt className="text-fg-subtle">{bi('最近登录', 'Last Login')}</dt>
            <dd className="mt-0.5 font-mono text-fg">{fmtDateTime(u.lastLogin)}</dd>
          </div>
        </dl>
        {u.banned && u.banReason ? (
          <div className="mt-3 rounded-md border border-danger/20 bg-danger-subtle px-3 py-2 text-xs text-danger">
            {bi('封禁原因', 'Ban reason')}: {u.banReason}
          </div>
        ) : null}
      </Card>

      {/* Cards */}
      <div className="space-y-2.5">
        <SectionHeader
          title={t('admin.cards')}
          meta={data.cards.length}
          action={<CreditCard className="h-3.5 w-3.5 text-fg-subtle" />}
        />
        {data.cards.length === 0 ? (
          <EmptyState title={t('common.empty')} />
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeader>ID</TableHeader>
                <TableHeader>ExtID</TableHeader>
                <TableHeader>LUID</TableHeader>
                <TableHeader>{t('common.status')}</TableHeader>
                <TableHeader>{bi('最近访问', 'Last Access')}</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.cards.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-mono text-xs text-fg-subtle">#{c.id}</TableCell>
                  <TableCell className="font-mono text-xs">{c.extId}</TableCell>
                  <TableCell className="font-mono text-xs">{formatCardLuid(c.luid)}</TableCell>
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
                  <TableCell className="font-mono text-xs text-fg-subtle">
                    {fmtDateTime(c.accessTime ?? c.registerTime)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Sanctions */}
      <div className="space-y-2.5">
        <SectionHeader
          title={bi('处罚记录', 'Sanctions')}
          meta={data.sanctions.length}
          action={<ShieldAlert className="h-3.5 w-3.5 text-fg-subtle" />}
        />
        {data.sanctions.length === 0 ? (
          <EmptyState title={bi('无处罚记录', 'No sanctions')} />
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeader>ID</TableHeader>
                <TableHeader>{bi('类型', 'Kind')}</TableHeader>
                <TableHeader>{t('common.reason')}</TableHeader>
                <TableHeader>{t('common.status')}</TableHeader>
                <TableHeader>{bi('时间', 'Created')}</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.sanctions.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-mono text-xs text-fg-subtle">#{s.id}</TableCell>
                  <TableCell>
                    <Badge tone="warning" mono>
                      {s.kind}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs">{s.reason}</TableCell>
                  <TableCell>
                    <Badge tone={s.active ? 'danger' : 'neutral'}>
                      {s.active ? t('common.active') : bi('已撤销/过期', 'Inactive')}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-fg-subtle">{fmtDateTime(s.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Online Sessions & Keychips */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="space-y-2.5">
          <SectionHeader
            title={bi('在线会话', 'Online Sessions')}
            meta={data.onlineSessions.length}
            action={<Radio className="h-3.5 w-3.5 text-fg-subtle" />}
          />
          {data.onlineSessions.length === 0 ? (
            <div className="text-xs text-fg-subtle">{t('common.empty')}</div>
          ) : (
            <div className="divide-y divide-border">
              {data.onlineSessions.map((s) => (
                <div key={s.token} className="flex items-center justify-between py-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Badge tone="info" mono>
                      {s.gameId}
                    </Badge>
                    <span className="font-mono text-fg-muted truncate">{s.token}</span>
                  </div>
                  <span className="font-mono text-fg-subtle shrink-0">{fmtDateTime(s.lastUse)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="space-y-2.5">
          <SectionHeader
            title="Keychips"
            meta={data.keychips.length}
            action={<KeyRound className="h-3.5 w-3.5 text-fg-subtle" />}
          />
          {data.keychips.length === 0 ? (
            <div className="text-xs text-fg-subtle">{t('common.empty')}</div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {data.keychips.map((k) => (
                <Badge key={k.id} tone="neutral" mono>
                  {k.keychipId}
                </Badge>
              ))}
            </div>
          )}
        </Card>
      </div>

      <DangerConfirm
        open={action !== null}
        onClose={() => setAction(null)}
        title={
          action === 'ban'
            ? bi(`封禁 @${u.username}`, `Ban @${u.username}`, `@${u.username} を BAN`)
            : action === 'unban'
              ? bi(`解封 @${u.username}`, `Unban @${u.username}`, `@${u.username} の BAN を解除`)
              : action === 'kick'
                ? bi(`踢出 @${u.username}`, `Kick @${u.username}`, `@${u.username} を切断`)
                : bi(`永久删除 @${u.username}`, `Delete @${u.username}`, `@${u.username} を完全削除`)
        }
        action={action ? `user.${action}` : 'user.action'}
        target={String(u.auId)}
        danger={action !== 'unban'}
        onExecute={async ({ confirmToken, reason }) => {
          if (action === 'ban') {
            await apiSdx(`/api/sdx/admin/users/${u.auId}/ban`, {
              method: 'POST',
              reason,
              confirmToken,
              body: { kind: 'account_ban', reason, permanent: true, confirmToken },
            })
            toast.success(bi('已封禁用户', 'User banned'))
          } else if (action === 'unban') {
            await apiSdx(`/api/sdx/admin/users/${u.auId}/unban`, {
              method: 'POST',
              reason,
              confirmToken,
              body: { reason, confirmToken },
            })
            toast.success(bi('已解封用户', 'User unbanned'))
          } else if (action === 'kick') {
            await apiSdx(`/api/sdx/admin/users/${u.auId}/kick`, {
              method: 'POST',
              reason,
              confirmToken,
              body: { includeWeb: true, reason, confirmToken },
            })
            toast.success(bi('已踢出在线会话', 'User kicked'))
          } else if (action === 'delete') {
            await apiSdx(`/api/sdx/admin/users/${u.auId}`, {
              method: 'DELETE',
              reason,
              confirmToken,
              body: { confirmToken, reason },
            })
            toast.success(bi('已永久删除用户', 'User deleted'))
            void qc.invalidateQueries({ queryKey: ['admin', 'users'] })
            navigate('/admin/users')
            return
          }
          void qc.invalidateQueries({ queryKey: ['admin', 'users'] })
          void refetch()
        }}
      />
    </div>
  )
}
