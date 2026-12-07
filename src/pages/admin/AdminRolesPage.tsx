import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, RefreshCw, Shield, Trash2 } from 'lucide-react'
import { apiSdx } from '@/api/client'
import type { SdxRoleAssignment, SdxRolesResp } from '@/api/types'
import { useI18n } from '@/lib/i18n'
import { fmtDateTime } from '@/lib/format'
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
  SectionHeader,
  Select,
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

export function AdminRolesPage() {
  const { bi, t } = useI18n()
  const qc = useQueryClient()
  const [grantOpen, setGrantOpen] = useState(false)
  const [username, setUsername] = useState('')
  const [role, setRole] = useState('moderator')
  const [submitting, setSubmitting] = useState(false)
  const [revokeTarget, setRevokeTarget] = useState<SdxRoleAssignment | null>(null)

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['admin', 'roles'],
    queryFn: () => apiSdx<SdxRolesResp>('/api/sdx/admin/roles'),
  })

  const presetNames = Object.keys(data?.presets ?? { owner: [], admin: [], moderator: [], support: [], operator: [], viewer: [] })

  const handleGrant = async () => {
    if (!username.trim()) {
      toast.error(bi('请输入用户名', 'Username is required'))
      return
    }
    setSubmitting(true)
    try {
      await apiSdx<SdxRoleAssignment>('/api/sdx/admin/roles', {
        method: 'POST',
        body: { username: username.trim(), role },
      })
      toast.success(bi('已授予角色', 'Role granted'))
      setGrantOpen(false)
      setUsername('')
      void qc.invalidateQueries({ queryKey: ['admin', 'roles'] })
    } catch (err) {
      toast.error(errMsg(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleUpdateRole = async (auId: number, nextRole: string) => {
    try {
      await apiSdx<SdxRoleAssignment>(`/api/sdx/admin/roles/${auId}`, {
        method: 'PUT',
        body: { role: nextRole },
      })
      toast.success(bi('角色已更新', 'Role updated'))
      void qc.invalidateQueries({ queryKey: ['admin', 'roles'] })
    } catch (err) {
      toast.error(errMsg(err))
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('admin.roles')}
        badge={data ? <Badge mono>{data.roles.length}</Badge> : undefined}
        actions={
          <>
            <Button size="sm" variant="outline" loading={isFetching} onClick={() => void refetch()}>
              <RefreshCw className="h-3.5 w-3.5" />
              {t('common.refresh')}
            </Button>
            <Button size="sm" variant="primary" onClick={() => setGrantOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              {bi('授予角色', 'Grant Role')}
            </Button>
          </>
        }
      />

      {/* Preset Badges */}
      {data?.presets ? (
        <Card className="space-y-3">
          <SectionHeader
            title={bi('角色预设', 'Role Presets')}
            action={<Shield className="h-3.5 w-3.5 text-fg-subtle" />}
          />
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {Object.entries(data.presets).map(([name, perms]) => (
              <div key={name} className="rounded-md border border-border bg-surface-subtle/40 p-2.5 space-y-1.5">
                <Badge tone={name === 'owner' ? 'accent' : name === 'admin' ? 'info' : 'neutral'} mono>
                  {name}
                </Badge>
                <div className="flex flex-wrap gap-1">
                  {perms.map((p) => (
                    <span
                      key={p}
                      className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] text-fg-muted border border-border"
                    >
                      {p}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      {/* Role Assignments Table */}
      {isLoading ? (
        <TableSkeleton rows={5} cols={5} />
      ) : !data || data.roles.length === 0 ? (
        <EmptyState title={t('common.empty')} />
      ) : (
        <Table>
          <TableHead>
            <TableRow>
              <TableHeader>ID</TableHeader>
              <TableHeader>{bi('用户', 'User')}</TableHeader>
              <TableHeader>{bi('角色', 'Role')}</TableHeader>
              <TableHeader>{bi('授权人', 'Granted By')}</TableHeader>
              <TableHeader>{bi('更新时间', 'Updated')}</TableHeader>
              <TableHeader className="text-right">{t('common.actions')}</TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {data.roles.map((r) => (
              <TableRow key={r.auId}>
                <TableCell className="font-mono text-xs text-fg-subtle">#{r.auId}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-2.5">
                    <PlayerAvatar
                      name={r.displayName || r.username}
                      username={r.username}
                      profilePicture={r.profilePicture}
                      preferPortrait
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="font-medium text-fg truncate">{r.displayName || r.username}</div>
                      <div className="text-xs text-fg-subtle truncate">@{r.username}</div>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="w-44">
                  <Select
                    value={r.role}
                    onChange={(e) => void handleUpdateRole(r.auId, e.target.value)}
                    options={presetNames.map((n) => ({ value: n, label: n }))}
                    className="h-8 text-xs font-mono"
                  />
                </TableCell>
                <TableCell className="text-xs text-fg-muted">{r.grantedByName || '—'}</TableCell>
                <TableCell className="font-mono text-xs text-fg-subtle whitespace-nowrap">
                  {fmtDateTime(r.updatedAt)}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    size="xs"
                    variant="ghost"
                    title={bi('撤销角色', 'Revoke')}
                    onClick={() => setRevokeTarget(r)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-danger" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {/* Grant Role Dialog */}
      <Dialog
        open={grantOpen}
        onClose={() => setGrantOpen(false)}
        title={bi('授予管理角色', 'Grant Admin Role')}
        size="sm"
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setGrantOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button size="sm" variant="primary" loading={submitting} onClick={() => void handleGrant()}>
              {bi('授予', 'Grant')}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label={bi('用户名', 'Username')} required>
            <Input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="username"
              autoFocus
            />
          </Field>
          <Field label={bi('角色', 'Role')} required>
            <Select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              options={presetNames.map((n) => ({ value: n, label: n }))}
            />
          </Field>
        </div>
      </Dialog>

      {/* Revoke Role */}
      <DangerConfirm
        open={revokeTarget !== null}
        onClose={() => setRevokeTarget(null)}
        title={bi(`撤销 @${revokeTarget?.username ?? ''} 的角色`, `Revoke role from @${revokeTarget?.username ?? ''}`, `@${revokeTarget?.username ?? ''} のロールを取り消し`)}
        action="role.revoke"
        target={revokeTarget ? String(revokeTarget.auId) : undefined}
        onExecute={async ({ confirmToken, reason }) => {
          if (!revokeTarget) return
          await apiSdx(`/api/sdx/admin/roles/${revokeTarget.auId}`, {
            method: 'DELETE',
            reason,
            confirmToken,
            body: { confirmToken, reason },
          })
          toast.success(bi('角色已撤销', 'Role revoked'))
          void qc.invalidateQueries({ queryKey: ['admin', 'roles'] })
        }}
      />
    </div>
  )
}
