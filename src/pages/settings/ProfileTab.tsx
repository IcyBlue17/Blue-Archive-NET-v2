import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Trash2, Upload } from 'lucide-react'
import { apiSdx, apiV2, ApiError } from '@/api/client'
import type { AllNetRegionsResp } from '@/api/types'
import { useAuth } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import {
  Button,
  ConfirmDialog,
  Field,
  Input,
  SectionHeader,
  Select,
  Switch,
  Textarea,
  toast,
} from '@/components/ui'

export function ProfileTab() {
  const { bi, t } = useI18n()
  const { user, refetchMe, logout } = useAuth()
  const navigate = useNavigate()
  const fileRef = useRef<HTMLInputElement>(null)

  const [displayName, setDisplayName] = useState(user?.displayName ?? '')
  const [profileLocation, setProfileLocation] = useState(user?.profileLocation ?? '')
  const [profileBio, setProfileBio] = useState(user?.profileBio ?? '')
  const [country, setCountry] = useState(user?.country ?? 'JPN')
  const [regionId, setRegionId] = useState(user?.region ?? '13')
  const [optOut, setOptOut] = useState(Boolean(user?.optOutOfLeaderboard))
  const [deleteOpen, setDeleteOpen] = useState(false)

  const regionsQuery = useQuery({
    queryKey: ['allnet', 'regions'],
    queryFn: () => apiSdx<AllNetRegionsResp>('/api/sdx/allnet/regions', { noAuth: true }),
    staleTime: 600_000,
  })

  const saveProfileMutation = useMutation({
    mutationFn: async () => {
      const updates: Array<[string, string]> = [
        ['displayName', displayName.trim()],
        ['profileLocation', profileLocation.trim()],
        ['profileBio', profileBio.trim()],
        ['country', country],
        ['optOutOfLeaderboard', String(optOut)],
      ]
      for (const [key, value] of updates) {
        await apiV2('/api/v2/user/setting', { query: { key, value } })
      }
      if (regionId) {
        await apiV2('/api/v2/user/change-region', { query: { regionId } })
      }
    },
    onSuccess: async () => {
      await refetchMe()
      toast.success(bi('个人资料已保存', 'Profile saved'))
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('保存失败', 'Save failed'))
    },
  })

  const uploadPfpMutation = useMutation({
    mutationFn: (file: File) => {
      const formData = new FormData()
      formData.append('file', file)
      return apiV2('/api/v2/user/upload-pfp', { formData })
    },
    onSuccess: async () => {
      await refetchMe()
      toast.success(bi('头像已更新', 'Avatar updated'))
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('上传失败', 'Upload failed'))
    },
  })

  const deleteAccountMutation = useMutation({
    mutationFn: () => apiV2('/api/v2/user/delete-account'),
    onSuccess: async () => {
      await logout()
      toast.success(bi('账号已删除', 'Account deleted'))
      navigate('/login', { replace: true })
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('删除失败', 'Delete failed'))
    },
  })

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    uploadPfpMutation.mutate(file)
    e.target.value = ''
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    saveProfileMutation.mutate()
  }

  const countryOptions = (regionsQuery.data?.countries ?? [{ code: 'JPN', name: 'Japan' }]).map(
    (c) => ({ value: c.code, label: `${c.code} · ${c.name}` }),
  )
  const regionList = regionsQuery.data?.regions?.[country] ?? []

  return (
    <div className="space-y-8 max-w-2xl">
      {/* Avatar */}
      <section className="flex items-center justify-between gap-4 pb-6 border-b border-border">
        <div className="flex items-center gap-3.5">
          {user?.profilePicture ? (
            <img
              src={user.profilePicture}
              alt={user.displayName}
              className="h-12 w-12 rounded-full object-cover border border-border"
            />
          ) : (
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-subtle border border-border text-sm font-semibold uppercase">
              {(user?.displayName ?? 'U').slice(0, 2)}
            </span>
          )}
          <div>
            <div className="text-sm font-medium text-fg">{bi('头像', 'Avatar')}</div>
            <div className="text-xs text-fg-subtle">PNG / JPG / WebP</div>
          </div>
        </div>
        <div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />
          <Button
            variant="outline"
            size="sm"
            loading={uploadPfpMutation.isPending}
            onClick={() => fileRef.current?.click()}
          >
            <Upload className="h-3.5 w-3.5" />
            {bi('上传头像', 'Upload')}
          </Button>
        </div>
      </section>

      {/* Profile Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label={bi('显示名称', 'Display Name')} htmlFor="prof-name" required>
            <Input
              id="prof-name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
            />
          </Field>
          <Field label={bi('位置', 'Location')} htmlFor="prof-loc">
            <Input
              id="prof-loc"
              value={profileLocation}
              onChange={(e) => setProfileLocation(e.target.value)}
              placeholder="Tokyo"
            />
          </Field>
        </div>

        <Field label={bi('简介', 'Bio')} htmlFor="prof-bio">
          <Textarea
            id="prof-bio"
            value={profileBio}
            onChange={(e) => setProfileBio(e.target.value)}
            rows={3}
          />
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label={bi('国家 / 地区代码', 'Country')} htmlFor="prof-country">
            <Select
              id="prof-country"
              value={country}
              onChange={(e) => {
                const next = e.target.value
                setCountry(next)
                const first = regionsQuery.data?.regions?.[next]?.[0]
                if (first) setRegionId(String(first.id))
              }}
              options={countryOptions}
            />
          </Field>
          <Field label={bi('游戏地区', 'Region')} htmlFor="prof-region">
            {regionList.length > 0 ? (
              <Select
                id="prof-region"
                value={regionId}
                onChange={(e) => setRegionId(e.target.value)}
                options={regionList.map((r) => ({ value: String(r.id), label: r.name }))}
              />
            ) : (
              <Input
                id="prof-region"
                value={regionId}
                onChange={(e) => setRegionId(e.target.value)}
              />
            )}
          </Field>
        </div>

        <div className="flex items-center justify-between gap-3 py-2">
          <span className="text-xs font-medium text-fg-muted">
            {bi('隐藏排行榜排名', 'Opt out of leaderboards')}
          </span>
          <Switch checked={optOut} onCheckedChange={setOptOut} />
        </div>

        <div className="flex justify-end pt-2">
          <Button type="submit" variant="primary" size="sm" loading={saveProfileMutation.isPending}>
            {t('common.save')}
          </Button>
        </div>
      </form>

      {/* Danger Zone */}
      <section className="space-y-3 pt-6 border-t border-border">
        <SectionHeader title={bi('危险操作', 'Danger Zone')} />
        <div className="flex items-center justify-between gap-4 rounded-lg border border-danger/30 bg-danger-subtle/50 px-4 py-3">
          <span className="text-xs font-medium text-danger">
            {bi('永久删除账号与所有绑定信息', 'Permanently delete account')}
          </span>
          <Button variant="danger" size="xs" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="h-3.5 w-3.5" />
            {bi('删除账号', 'Delete Account')}
          </Button>
        </div>
      </section>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => deleteAccountMutation.mutate()}
        title={bi('确认删除账号', 'Delete Account')}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        danger
        loading={deleteAccountMutation.isPending}
      >
        <p className="text-xs text-fg-muted">
          {bi('此操作不可撤销。', 'This action cannot be undone.')}
        </p>
      </ConfirmDialog>
    </div>
  )
}
