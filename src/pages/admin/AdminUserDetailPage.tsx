import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Ban, CheckCircle2, CreditCard, KeyRound, LogOut, MailCheck, Radio, ShieldAlert, Trash2 } from 'lucide-react'
import { apiSdx } from '@/api/client'
import type { SdxAdminUserDetail } from '@/api/types'
import { useAuth } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { CountryCode } from '@/components/CountryCode'
import { fmtDateTime, formatCardLuid } from '@/lib/format'
import { PlayerAvatar } from '@/components/Avatar'
import {
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Input,
  PageHeader,
  PageSkeleton,
  SectionHeader,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from '@/components/ui'
import { DangerConfirm, errMsg } from './_shared'

type DetailAction = 'ban' | 'unban' | 'kick' | 'delete' | null

export function AdminUserDetailPage({ auId: auIdProp }: { auId?: number } = {}) {
  const params = useParams<{ auId: string }>()
  const auId = auIdProp ?? Number(params.auId)
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { bi, t } = useI18n()
  const { admin, hasPermission } = useAuth()
  const [action, setAction] = useState<DetailAction>(null)
  const [draft, setDraft] = useState({ username: '', email: '', displayName: '', canModifyKeychips: false, optOut: false })
  const [saving, setSaving] = useState(false)
  const [passwordOpen, setPasswordOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [revokeSessions, setRevokeSessions] = useState(true)
  const [passwordReason, setPasswordReason] = useState('')
  const [passwordBusy, setPasswordBusy] = useState(false)
  const [emailOpen, setEmailOpen] = useState(false)
  const [emailReason, setEmailReason] = useState('')
  const [emailBusy, setEmailBusy] = useState(false)

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['admin', 'user', auId],
    queryFn: () => apiSdx<SdxAdminUserDetail>(`/api/sdx/admin/users/${auId}`),
    enabled: Number.isFinite(auId) && auId > 0,
  })

  useEffect(() => {
    const user = data?.user
    if (!user) return
    setDraft({
      username: user.username,
      email: user.email,
      displayName: user.displayName,
      canModifyKeychips: user.canModifyKeychips,
      optOut: user.optOutLeaderboard,
    })
  }, [data])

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
  const lockedOwner = data.role === 'owner' && admin?.role !== 'owner'
  const canManage = hasPermission('user.ban') && !lockedOwner

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['admin', 'users'] })
    void refetch()
  }

  const saveProfile = async () => {
    const body: Record<string, unknown> = {}
    const username = draft.username.trim()
    const email = draft.email.trim()
    const displayName = draft.displayName.trim()
    if (username !== u.username) body.username = username
    if (email !== u.email) body.email = email
    if (displayName !== u.displayName) body.displayName = displayName
    if (draft.canModifyKeychips !== u.canModifyKeychips) body.canModifyKeychips = draft.canModifyKeychips
    if (draft.optOut !== u.optOutLeaderboard) body.optOutOfLeaderboard = draft.optOut
    if (Object.keys(body).length === 0) {
      toast.error(bi('没有改动', 'Nothing to save'))
      return
    }
    setSaving(true)
    try {
      await apiSdx(`/api/sdx/admin/users/${u.auId}`, { method: 'PATCH', body })
      toast.success(bi('资料已更新', 'Profile updated'))
      refresh()
    } catch (err) {
      toast.error(errMsg(err, bi('保存失败', 'Save failed')))
    } finally {
      setSaving(false)
    }
  }

  const savePassword = async () => {
    if (password.length < 8 || password.length > 128) {
      toast.error(bi('密码需要 8 到 128 个字符', 'Password must be 8-128 characters'))
      return
    }
    if (!passwordReason.trim()) {
      toast.error(bi('请填写操作原因', 'Reason is required'))
      return
    }
    setPasswordBusy(true)
    try {
      const res = await apiSdx<{ revokedWebSessions: number }>(`/api/sdx/admin/users/${u.auId}/password`, {
        method: 'POST',
        reason: passwordReason.trim(),
        body: { password, revokeSessions, reason: passwordReason.trim() },
      })
      toast.success(
        revokeSessions
          ? bi(`密码已更新，已撤销 ${res.revokedWebSessions} 个网页会话`, `Password updated, ${res.revokedWebSessions} web sessions revoked`)
          : bi('密码已更新', 'Password updated'),
      )
      setPasswordOpen(false)
      setPassword('')
      setPasswordReason('')
      setRevokeSessions(true)
      refresh()
    } catch (err) {
      toast.error(errMsg(err, bi('重置失败', 'Reset failed')))
    } finally {
      setPasswordBusy(false)
    }
  }

  const saveEmail = async () => {
    const verified = !u.emailConfirmed
    setEmailBusy(true)
    try {
      await apiSdx(`/api/sdx/admin/users/${u.auId}/verify-email`, {
        method: 'POST',
        reason: emailReason.trim() || undefined,
        body: { verified, reason: emailReason.trim() },
      })
      toast.success(verified ? bi('邮箱已通过验证', 'Email verified') : bi('已撤销邮箱验证', 'Email verification removed'))
      setEmailOpen(false)
      setEmailReason('')
      refresh()
    } catch (err) {
      toast.error(errMsg(err, bi('操作失败', 'Action failed')))
    } finally {
      setEmailBusy(false)
    }
  }

  return (
    <div className="space-y-4">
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
            <dd className="mt-0.5 space-y-1">
              <div className="font-medium text-fg break-all">{u.email}</div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone={u.emailConfirmed ? 'success' : 'warning'}>
                  {u.emailConfirmed ? bi('已验证', 'Verified') : bi('未验证', 'Unverified')}
                </Badge>
                {canManage ? (
                  <Button size="xs" variant="outline" onClick={() => setEmailOpen(true)}>
                    <MailCheck className="h-3 w-3" />
                    {u.emailConfirmed ? bi('撤销验证', 'Unverify') : bi('通过验证', 'Verify')}
                  </Button>
                ) : null}
              </div>
            </dd>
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
        {lockedOwner ? (
          <p className="text-xs text-fg-subtle">{bi('只有 Owner 可以修改 Owner 账号。', 'Only the owner can edit an owner account.')}</p>
        ) : null}
        {canManage ? (
          <form
            className="space-y-3 border-t border-border pt-3"
            onSubmit={(e) => {
              e.preventDefault()
              void saveProfile()
            }}
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label={bi('用户名', 'Username')} htmlFor="admin-user-name">
                <Input id="admin-user-name" value={draft.username} onChange={(e) => setDraft((d) => ({ ...d, username: e.target.value }))} />
              </Field>
              <Field label={bi('邮箱', 'Email')} htmlFor="admin-user-email">
                <Input id="admin-user-email" type="email" value={draft.email} onChange={(e) => setDraft((d) => ({ ...d, email: e.target.value }))} />
              </Field>
              <Field label={bi('显示名', 'Display name')} htmlFor="admin-user-display">
                <Input id="admin-user-display" value={draft.displayName} onChange={(e) => setDraft((d) => ({ ...d, displayName: e.target.value }))} />
              </Field>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              <label className="flex items-center gap-2 text-sm text-fg">
                <Switch
                  label={bi('允许修改 Keychip', 'Can edit keychips')}
                  checked={draft.canModifyKeychips}
                  onCheckedChange={(v) => setDraft((d) => ({ ...d, canModifyKeychips: v }))}
                />
                {bi('允许修改 Keychip', 'Can edit keychips')}
              </label>
              <label className="flex items-center gap-2 text-sm text-fg">
                <Switch
                  label={bi('不参与排行榜', 'Hide from rankings')}
                  checked={draft.optOut}
                  onCheckedChange={(v) => setDraft((d) => ({ ...d, optOut: v }))}
                />
                {bi('不参与排行榜', 'Hide from rankings')}
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="sm" variant="primary" loading={saving}>
                {bi('保存资料', 'Save profile')}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setPassword('')
                  setPasswordReason('')
                  setRevokeSessions(true)
                  setPasswordOpen(true)
                }}
              >
                <KeyRound className="h-3.5 w-3.5" />
                {bi('重置密码', 'Reset password')}
              </Button>
            </div>
          </form>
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

      <Dialog
        open={passwordOpen}
        onClose={() => setPasswordOpen(false)}
        title={bi(`重置 @${u.username} 的密码`, `Reset password for @${u.username}`)}
        size="sm"
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setPasswordOpen(false)} disabled={passwordBusy}>
              {t('common.cancel')}
            </Button>
            <Button size="sm" variant="primary" loading={passwordBusy} onClick={() => void savePassword()}>
              {bi('重置密码', 'Reset password')}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label={bi('新密码', 'New password')} htmlFor="admin-user-password" hint={bi('8 到 128 个字符，不会写入审计日志。', '8-128 characters. The audit log does not store it.')}>
            <Input id="admin-user-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <label className="flex items-center gap-2 text-sm text-fg">
            <Switch label={bi('撤销网页登录', 'Revoke web sessions')} checked={revokeSessions} onCheckedChange={setRevokeSessions} />
            {bi('同时撤销全部网页登录', 'Also revoke every web session')}
          </label>
          <Field label={t('common.reason')} htmlFor="admin-user-password-reason" required>
            <Input id="admin-user-password-reason" value={passwordReason} onChange={(e) => setPasswordReason(e.target.value)} placeholder={bi('简述原因（写入审计日志）', 'Brief reason for the audit log')} />
          </Field>
        </div>
      </Dialog>

      <Dialog
        open={emailOpen}
        onClose={() => setEmailOpen(false)}
        title={u.emailConfirmed ? bi('撤销邮箱验证', 'Remove email verification') : bi('通过邮箱验证', 'Verify email')}
        size="sm"
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setEmailOpen(false)} disabled={emailBusy}>
              {t('common.cancel')}
            </Button>
            <Button size="sm" variant="primary" loading={emailBusy} onClick={() => void saveEmail()}>
              {u.emailConfirmed ? bi('撤销验证', 'Unverify') : bi('通过验证', 'Verify')}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-sm text-fg-muted">
            {u.emailConfirmed
              ? bi(`将把 ${u.email} 标为未验证。`, `This marks ${u.email} as unverified.`)
              : bi(`将直接把 ${u.email} 标为已验证，并清掉待验证记录。`, `This marks ${u.email} as verified and clears the pending confirmation.`)}
          </p>
          <Field label={t('common.reason')} htmlFor="admin-user-email-reason">
            <Input id="admin-user-email-reason" value={emailReason} onChange={(e) => setEmailReason(e.target.value)} placeholder={bi('简述原因（写入审计日志）', 'Brief reason for the audit log')} />
          </Field>
        </div>
      </Dialog>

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
