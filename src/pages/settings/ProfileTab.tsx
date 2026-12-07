import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Sparkles, Trash2, Upload } from 'lucide-react'
import { apiSdx, ApiError } from '@/api/client'
import type { AllNetRegionsResp } from '@/api/types'
import { useAuth } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { PlayerAvatar } from '@/components/Avatar'
import { PortraitCropDialog } from '@/components/PortraitCropDialog'
import { CharacterAvatarDialog } from '@/components/settings/CharacterAvatarDialog'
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
  // Empty means "not set": don't pretend everyone lives in Tokyo.
  const [country, setCountry] = useState(user?.country ?? '')
  const [regionId, setRegionId] = useState(user?.region ?? '')
  const [optOut, setOptOut] = useState(Boolean(user?.optOutOfLeaderboard))
  const [charAvatarOpen, setCharAvatarOpen] = useState(false)
  const [cropFile, setCropFile] = useState<File | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState('')

  const regionsQuery = useQuery({
    queryKey: ['allnet', 'regions'],
    queryFn: () => apiSdx<AllNetRegionsResp>('/api/sdx/allnet/regions', { noAuth: true }),
    staleTime: 600_000,
  })

  const saveProfileMutation = useMutation({
    mutationFn: async () => {
      // Only send what changed, all in one PATCH.
      const patch: Record<string, string | boolean> = {}
      const updates: Array<[string, string, string]> = [
        ['displayName', displayName.trim(), user?.displayName ?? ''],
        ['profileLocation', profileLocation.trim(), user?.profileLocation ?? ''],
        ['profileBio', profileBio.trim(), user?.profileBio ?? ''],
        ['country', country, user?.country ?? ''],
      ]
      for (const [key, value, before] of updates) {
        if (value !== before) patch[key] = value
      }
      if (optOut !== Boolean(user?.optOutOfLeaderboard)) patch.optOutOfLeaderboard = optOut
      if (regionId && regionId !== (user?.region ?? '')) patch.regionId = regionId
      if (Object.keys(patch).length === 0) return
      await apiSdx('/api/sdx/me', { method: 'PATCH', body: patch })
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
      return apiSdx('/api/sdx/me/avatar', { method: 'PUT', formData })
    },
    onSuccess: async () => {
      setCropFile(null)
      await refetchMe()
      toast.success(bi('头像已更新', 'Avatar updated'))
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('上传失败', 'Upload failed'))
    },
  })

  const deleteAccountMutation = useMutation({
    mutationFn: () => apiSdx('/api/sdx/me', { method: 'DELETE' }),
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
    e.target.value = ''
    if (!file) return
    setCropFile(file)
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    saveProfileMutation.mutate()
  }

  const countryOptions = [
    { value: '', label: bi('未设置', 'Not set') },
    ...(regionsQuery.data?.countries ?? []).map((c) => ({ value: c.code, label: `${c.name} (${c.code})` })),
  ]
  if (country && !countryOptions.some((o) => o.value === country)) {
    countryOptions.push({ value: country, label: country })
  }
  const regionList = regionsQuery.data?.regions?.[country] ?? []

  return (
    <div className="space-y-8 max-w-2xl">
      {/* Avatar */}
      <section className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-border">
        <div className="flex items-center gap-3.5">
          <PlayerAvatar
            name={user?.displayName || user?.username}
            username={user?.username}
            profilePicture={user?.profilePicture}
            size="lg"
          />
          <div>
            <div className="text-sm font-medium text-fg">{bi('头像', 'Avatar')}</div>
            <div className="text-xs text-fg-subtle">
              {bi('PNG / JPG / WebP，或从游戏角色挑选', 'PNG / JPG / WebP, or pick a game character', 'PNG / JPG / WebP、またはゲーム内キャラクターから選択')}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            aria-label={bi('选择头像图片', 'Choose avatar image')}
            onChange={handleFileChange}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCharAvatarOpen(true)}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {bi('选择游戏角色', 'Game Character')}
          </Button>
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

      <PortraitCropDialog
        file={cropFile}
        busy={uploadPfpMutation.isPending}
        onConfirm={(file) => uploadPfpMutation.mutate(file)}
        onClose={() => {
          if (!uploadPfpMutation.isPending) setCropFile(null)
        }}
      />

      <CharacterAvatarDialog
        open={charAvatarOpen}
        onClose={() => setCharAvatarOpen(false)}
        onUploaded={refetchMe}
      />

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
                // The server has no "clear region" call, so pick the new country's first region
                // rather than leaving the old country's region attached.
                const first = regionsQuery.data?.regions?.[next]?.[0]
                setRegionId(first ? String(first.id) : '')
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
                options={[
                  ...(regionId ? [] : [{ value: '', label: bi('未设置', 'Not set') }]),
                  ...regionList.map((r) => ({ value: String(r.id), label: r.name })),
                ]}
              />
            ) : (
              <Select
                id="prof-region"
                value=""
                disabled
                options={[
                  {
                    value: '',
                    label: regionsQuery.isLoading
                      ? t('common.loading')
                      : country
                        ? bi('该国家/地区没有可选地区', 'No regions for this country')
                        : bi('请先选择国家/地区', 'Pick a country first'),
                  },
                ]}
              />
            )}
          </Field>
        </div>

        <div className="flex items-center justify-between gap-3 py-2">
          <span className="text-xs font-medium text-fg-muted">
            {bi('隐藏排行榜排名', 'Opt out of leaderboards')}
            <span className="block font-normal text-fg-subtle">
              {bi('开启后你不会出现在全服排行榜里。', 'You will not appear on the server leaderboards.')}
            </span>
          </span>
          <Switch checked={optOut} onCheckedChange={setOptOut} label={bi('隐藏排行榜排名', 'Opt out of leaderboards')} />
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
        onClose={() => {
          setDeleteOpen(false)
          setDeleteConfirm('')
        }}
        onConfirm={() => deleteAccountMutation.mutate()}
        confirmDisabled={deleteConfirm.trim() !== user?.username}
        title={bi('确认删除账号', 'Delete Account')}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        danger
        loading={deleteAccountMutation.isPending}
      >
        <div className="space-y-3">
          <p className="text-xs text-fg-muted">
            {bi(
              '账号、已绑定的卡片和所有游戏存档都会被永久删除，无法恢复。',
              'Your account, linked cards and every game save will be permanently deleted. This cannot be undone.',
            )}
          </p>
          <Field
            label={bi(`输入你的用户名 ${user?.username ?? ''} 以确认`, `Type your username ${user?.username ?? ''} to confirm`, `確認のためユーザー名 ${user?.username ?? ''} を入力してください`)}
            htmlFor="delete-confirm"
          >
            <Input
              id="delete-confirm"
              value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
          </Field>
        </div>
      </ConfirmDialog>
    </div>
  )
}
