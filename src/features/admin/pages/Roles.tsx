import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ArrowsClockwise, Check } from '@phosphor-icons/react'
import { Alert, Badge, Button, DataTable, Input, Select, Text } from '@/components/ui'
import type { ColumnDef } from '@/components/ui'
import * as sdxAdmin from '@/features/admin/api/sdxAdmin'
import type { SdxRoleAssignment } from '@/features/admin/api/sdxAdmin'
import { AdminSection } from '@/features/admin/components/AdminSection'
import { useAppTexts } from '@/content/texts'
import { formatDateTime } from '@/lib/datetime'
import { useI18n } from '@/lib/i18n'
import { qk } from '@/lib/query'
import { useToast } from '@/components/ui/toast'

export function AdminRolesPage() {
  const texts = useAppTexts()
  const { locale } = useI18n()
  const loc = locale === 'en' ? 'en' : 'zh'
  const toast = useToast()
  const qc = useQueryClient()
  const rT = texts.sdx.adminOps.roles

  const rolesQuery = useQuery({
    queryKey: qk.sdxRoles,
    queryFn: () => sdxAdmin.listRoles(),
  })

  const data = rolesQuery.data
  const presetNames = useMemo(() => {
    const keys = Object.keys(data?.presets ?? {})
    return keys.length > 0 ? keys : ['superadmin', 'admin', 'moderator', 'operator']
  }, [data?.presets])

  const [target, setTarget] = useState('')
  const [role, setRole] = useState('moderator')
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const selectedRoleValue = presetNames.includes(role) ? role : (presetNames[0] ?? 'admin')
  const selectedPresetPerms = data?.presets[selectedRoleValue] ?? []

  async function handleGrant(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = target.trim()
    if (!trimmed) return
    setSaving(true)
    setErr(null)
    try {
      const payload = /^\d+$/.test(trimmed)
        ? { auId: Number(trimmed), role: selectedRoleValue }
        : { username: trimmed, role: selectedRoleValue }
      await sdxAdmin.grantRole(payload)
      setTarget('')
      toast.add({ title: texts.common.saved, variant: 'success' })
      await qc.invalidateQueries({ queryKey: qk.sdxRoles })
    } catch (error) {
      setErr(error instanceof Error ? error.message : texts.common.error)
    } finally {
      setSaving(false)
    }
  }

  async function handleRoleChange(auId: number, nextRole: string) {
    setErr(null)
    try {
      await sdxAdmin.updateRole(auId, nextRole)
      toast.add({ title: texts.common.saved, variant: 'success' })
      await qc.invalidateQueries({ queryKey: qk.sdxRoles })
    } catch (error) {
      setErr(error instanceof Error ? error.message : texts.common.error)
    }
  }

  async function handleRevoke(item: SdxRoleAssignment) {
    if (!confirm(`${rT.revoke} ${item.username} (#${item.auId})?`)) return
    setErr(null)
    try {
      await sdxAdmin.revokeRole(item.auId)
      toast.add({ title: texts.common.saved, variant: 'success' })
      await qc.invalidateQueries({ queryKey: qk.sdxRoles })
    } catch (error) {
      setErr(error instanceof Error ? error.message : texts.common.error)
    }
  }

  const columns: ColumnDef<SdxRoleAssignment>[] = [
    {
      title: texts.common.id,
      key: 'auId',
      width: 72,
      render: (_, r) => (
        <Link to={`/admin/users/${r.auId}`} className="font-mono text-xs text-app-brand hover:underline">
          #{r.auId}
        </Link>
      ),
    },
    {
      title: texts.authPages.username,
      key: 'username',
      render: (_, r) => (
        <div>
          <div className="font-medium text-app-strong">{r.username}</div>
          {r.displayName && r.displayName !== r.username ? (
            <div className="text-xs text-app-subtle">{r.displayName}</div>
          ) : null}
        </div>
      ),
    },
    {
      title: texts.sdx.adminOps.roleLabel,
      key: 'role',
      render: (_, r) => (
        <Select
          size="sm"
          className="w-36"
          value={r.role}
          onChange={(v) => void handleRoleChange(r.auId, v)}
          options={presetNames.map((p) => ({ value: p, label: p }))}
        />
      ),
    },
    {
      title: 'Permissions',
      key: 'permissions',
      render: (_, r) => (
        <div className="flex max-w-md flex-wrap gap-1">
          {(r.permissions ?? []).map((p) => (
            <Badge key={p} tone="neutral">
              {p}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      title: texts.common.time,
      key: 'updatedAt',
      render: (_, r) => (
        <div className="text-xs text-app-subtle">
          <div>{formatDateTime(r.updatedAt, loc)}</div>
          {r.grantedByName ? <div>by {r.grantedByName}</div> : null}
        </div>
      ),
    },
    {
      title: '',
      key: 'action',
      align: 'end',
      render: (_, r) => (
        <Button size="sm" danger onClick={() => void handleRevoke(r)}>
          {rT.revoke}
        </Button>
      ),
    },
  ]

  const matrixRows = (data?.permissions ?? []).map((perm) => ({ perm }))

  return (
    <div className="flex flex-col gap-5">
      {err ? <Alert tone="danger" description={err} /> : null}
      {rolesQuery.error ? (
        <Alert
          tone="danger"
          description={rolesQuery.error instanceof Error ? rolesQuery.error.message : texts.common.error}
        />
      ) : null}

      <AdminSection
        title={
          <div className="flex items-center justify-between gap-2">
            <span>{rT.grantTitle}</span>
            <Button
              size="sm"
              variant="outline"
              loading={rolesQuery.isFetching}
              icon={<ArrowsClockwise className="size-3.5" />}
              onClick={() => void rolesQuery.refetch()}
            >
              {texts.sdx.common.refresh}
            </Button>
          </div>
        }
        bodyClassName="flex flex-col gap-3"
      >
        <form onSubmit={(e) => void handleGrant(e)} className="flex flex-wrap items-end gap-2">
          <label className="flex min-w-[220px] flex-1 flex-col gap-1 text-sm">
            {rT.targetPlaceholder}
            <Input
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder={rT.targetPlaceholder}
            />
          </label>
          <label className="flex w-48 flex-col gap-1 text-sm">
            {texts.sdx.adminOps.roleLabel}
            <Select
              value={selectedRoleValue}
              onChange={(v) => setRole(v)}
              options={presetNames.map((p) => ({ value: p, label: p }))}
            />
          </label>
          <Button type="submit" variant="primary" loading={saving} disabled={!target.trim()}>
            {texts.common.submit}
          </Button>
        </form>
        {selectedPresetPerms.length > 0 ? (
          <div className="flex flex-wrap gap-1 pt-1">
            {selectedPresetPerms.map((p) => (
              <Badge key={p} tone="accent">
                {p}
              </Badge>
            ))}
          </div>
        ) : null}
      </AdminSection>

      <AdminSection title={texts.sdx.adminTabs.roles}>
        <DataTable<SdxRoleAssignment>
          rowKey={(r) => r.auId}
          dataSource={data?.roles ?? []}
          columns={columns}
          loading={rolesQuery.isLoading}
          emptyText={texts.common.empty}
        />
      </AdminSection>

      <AdminSection title={rT.matrixTitle}>
        {matrixRows.length === 0 ? (
          <Text className="text-xs text-app-subtle">{texts.common.empty}</Text>
        ) : (
          <DataTable<{ perm: string }>
            rowKey={(r) => r.perm}
            dataSource={matrixRows}
            columns={[
              {
                title: 'Permission',
                key: 'perm',
                render: (_, r) => <span className="font-mono text-xs text-app-strong">{r.perm}</span>,
              },
              ...presetNames.map((preset) => ({
                title: preset,
                key: preset,
                align: 'center' as const,
                render: (_: unknown, r: { perm: string }) =>
                  (data?.presets[preset] ?? []).includes(r.perm) ? (
                    <Check className="text-app-success mx-auto size-4" weight="bold" />
                  ) : (
                    <span className="text-app-subtle">—</span>
                  ),
              })),
            ]}
          />
        )}
      </AdminSection>
    </div>
  )
}
