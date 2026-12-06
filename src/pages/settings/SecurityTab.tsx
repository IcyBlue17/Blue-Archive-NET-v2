import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { startRegistration } from '@simplewebauthn/browser'
import type { PublicKeyCredentialCreationOptionsJSON } from '@simplewebauthn/browser'
import { Bot, Copy, KeyRound, Link2, Lock, Plus, Trash2, Unlink } from 'lucide-react'
import { apiV2, ApiError, getToken } from '@/api/client'
import type { BotBindingInfo, OAuthLinkedAccount, PasskeyCredentialRow } from '@/api/types'
import { API_HOST, IS_MOCK_DEMO, siteConfig } from '@/lib/config'
import { useI18n } from '@/lib/i18n'
import { fmtDateTime } from '@/lib/format'
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  SectionHeader,
  toast,
} from '@/components/ui'

function extractList<T>(raw: unknown, keys: string[]): T[] {
  if (Array.isArray(raw)) return raw as T[]
  if (raw && typeof raw === 'object') {
    for (const k of keys) {
      const val = (raw as Record<string, unknown>)[k]
      if (Array.isArray(val)) return val as T[]
    }
  }
  return []
}

function unwrapWebAuthnOptions<T>(raw: unknown): T {
  if (raw && typeof raw === 'object') {
    if ('options' in raw) return (raw as { options: T }).options
    if ('optionsJSON' in raw) return (raw as { optionsJSON: T }).optionsJSON
  }
  return raw as T
}

export function SecurityTab() {
  const { bi, t } = useI18n()
  const qc = useQueryClient()

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [botCode, setBotCode] = useState<{ code: string; expiresAt: number } | null>(null)

  const providersQuery = useQuery({
    queryKey: ['auth', 'oauth-providers'],
    queryFn: async () => {
      const res = await apiV2<unknown>('/api/v2/user/oauth/providers', { method: 'GET', noAuth: true })
      return extractList<string>(res, ['providers'])
    },
    staleTime: 300_000,
    retry: false,
  })

  const oauthAccountsQuery = useQuery({
    queryKey: ['settings', 'oauth-accounts'],
    queryFn: async () => {
      const res = await apiV2<unknown>('/api/v2/user/oauth/accounts', { method: 'GET' })
      return extractList<OAuthLinkedAccount>(res, ['accounts', 'linked'])
    },
    retry: false,
  })

  const passkeysQuery = useQuery({
    queryKey: ['settings', 'passkeys'],
    queryFn: async () => {
      const res = await apiV2<unknown>('/api/v2/user/passkey/list')
      return extractList<PasskeyCredentialRow>(res, ['credentials'])
    },
    retry: false,
  })

  const botQuery = useQuery({
    queryKey: ['settings', 'bot-binding'],
    queryFn: async () => {
      const res = await apiV2<{ binding?: BotBindingInfo | null }>('/api/v2/user/bot-binding')
      return res?.binding ?? null
    },
    retry: false,
  })

  const passwordMutation = useMutation({
    mutationFn: () =>
      apiV2('/api/v2/user/setting', {
        query: { key: 'pwHash', value: newPassword },
      }),
    onSuccess: () => {
      setNewPassword('')
      setConfirmPassword('')
      toast.success(bi('密码已更新', 'Password updated'))
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('更新失败', 'Update failed'))
    },
  })

  const unlinkOAuthMutation = useMutation({
    mutationFn: (provider: string) =>
      apiV2('/api/v2/user/oauth/unlink', { query: { provider } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['settings', 'oauth-accounts'] })
      toast.success(bi('已解绑 OAuth', 'OAuth unlinked'))
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('解绑失败', 'Unlink failed'))
    },
  })

  const addPasskeyMutation = useMutation({
    mutationFn: async () => {
      if (IS_MOCK_DEMO) {
        return apiV2('/api/v2/user/passkey/register/verify', { body: { id: 'mock-new' } })
      }
      const rawOpts = await apiV2<unknown>('/api/v2/user/passkey/register/options')
      const optionsJSON = unwrapWebAuthnOptions<PublicKeyCredentialCreationOptionsJSON>(rawOpts)
      const attestation = await startRegistration({ optionsJSON })
      return apiV2('/api/v2/user/passkey/register/verify', { body: attestation })
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['settings', 'passkeys'] })
      toast.success(bi('通行密钥已添加', 'Passkey added'))
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : bi('添加失败', 'Failed to add passkey'))
    },
  })

  const removePasskeyMutation = useMutation({
    mutationFn: (credentialId: string) =>
      apiV2('/api/v2/user/passkey/remove', { body: { credentialId } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['settings', 'passkeys'] })
      toast.success(bi('通行密钥已移除', 'Passkey removed'))
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('移除失败', 'Remove failed'))
    },
  })

  const botCodeMutation = useMutation({
    mutationFn: () =>
      apiV2<{ code: string; expiresAt: number }>('/api/v2/user/bot-binding/code'),
    onSuccess: (res) => {
      setBotCode(res)
      toast.success(bi('绑定码已生成', 'Bind code generated'))
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('生成失败', 'Failed'))
    },
  })

  const botUnbindMutation = useMutation({
    mutationFn: () => apiV2('/api/v2/user/bot-binding/unbind'),
    onSuccess: () => {
      setBotCode(null)
      void qc.invalidateQueries({ queryKey: ['settings', 'bot-binding'] })
      toast.success(bi('已解绑 Bot', 'Bot unbound'))
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('解绑失败', 'Unbind failed'))
    },
  })

  const mismatch = confirmPassword.length > 0 && newPassword !== confirmPassword

  const handlePasswordSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!newPassword || mismatch) return
    passwordMutation.mutate()
  }

  const handleBindOAuth = (provider: string) => {
    if (IS_MOCK_DEMO) {
      toast.info(bi('演示模式下 OAuth 绑定跳转已跳过', 'OAuth redirect skipped in demo'))
      return
    }
    const base = (siteConfig.api?.oauthHost || API_HOST || '').replace(/\/$/, '')
    const token = getToken() ?? ''
    window.location.assign(
      `${base}/api/v2/user/oauth/bind/${encodeURIComponent(provider)}?token=${encodeURIComponent(token)}`,
    )
  }

  const providers = providersQuery.data ?? []
  const linkedAccounts = oauthAccountsQuery.data ?? []
  const passkeys = passkeysQuery.data ?? []
  const botBinding = botQuery.data

  return (
    <div className="space-y-8 max-w-2xl">
      {/* Password */}
      <section className="space-y-3.5 pb-6 border-b border-border">
        <SectionHeader title={bi('修改密码', 'Password')} />
        <form onSubmit={handlePasswordSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label={bi('新密码', 'New password')} htmlFor="sec-pw">
            <Input
              id="sec-pw"
              type="password"
              leadingIcon={<Lock className="h-3.5 w-3.5" />}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="••••••••"
            />
          </Field>
          <Field
            label={bi('确认密码', 'Confirm')}
            htmlFor="sec-pw2"
            error={mismatch ? bi('两次密码不一致', 'Mismatch') : undefined}
          >
            <Input
              id="sec-pw2"
              type="password"
              leadingIcon={<Lock className="h-3.5 w-3.5" />}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              error={mismatch}
            />
          </Field>
          <div className="sm:col-span-2 flex justify-end">
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={!newPassword || mismatch}
              loading={passwordMutation.isPending}
            >
              {bi('更新密码', 'Update password')}
            </Button>
          </div>
        </form>
      </section>

      {/* OAuth */}
      <section className="space-y-3 pb-6 border-b border-border">
        <SectionHeader title="OAuth" meta={linkedAccounts.length} />
        <div className="divide-y divide-border rounded-lg border border-border bg-surface">
          {providers.length === 0 ? (
            <div className="p-4 text-xs text-fg-subtle">{t('common.empty')}</div>
          ) : (
            providers.map((provider) => {
              const linked = linkedAccounts.find((a) => a.provider === provider)
              return (
                <div
                  key={provider}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-medium capitalize text-fg">{provider}</span>
                    {linked ? (
                      <Badge tone="success">
                        {linked.providerName || linked.providerEmail || bi('已绑定', 'Linked')}
                      </Badge>
                    ) : (
                      <Badge tone="neutral">{bi('未绑定', 'Unlinked')}</Badge>
                    )}
                  </div>
                  {linked ? (
                    <Button
                      variant="ghost"
                      size="xs"
                      className="text-danger hover:text-danger"
                      loading={unlinkOAuthMutation.isPending}
                      onClick={() => unlinkOAuthMutation.mutate(provider)}
                    >
                      <Unlink className="h-3.5 w-3.5" />
                      {bi('解绑', 'Unlink')}
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => handleBindOAuth(provider)}
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      {bi('绑定', 'Bind')}
                    </Button>
                  )}
                </div>
              )
            })
          )}
        </div>
      </section>

      {/* Passkeys */}
      <section className="space-y-3 pb-6 border-b border-border">
        <SectionHeader
          title={bi('通行密钥', 'Passkeys')}
          meta={passkeys.length}
          action={
            <Button
              variant="outline"
              size="xs"
              loading={addPasskeyMutation.isPending}
              onClick={() => addPasskeyMutation.mutate()}
            >
              <Plus className="h-3.5 w-3.5" />
              {t('common.add')}
            </Button>
          }
        />
        {passkeys.length === 0 ? (
          <EmptyState
            icon={<KeyRound className="h-5 w-5" />}
            title={bi('未注册通行密钥', 'No passkeys registered')}
          />
        ) : (
          <div className="divide-y divide-border rounded-lg border border-border bg-surface">
            {passkeys.map((pk) => (
              <div
                key={pk.credentialId}
                className="flex items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-fg truncate">
                    {pk.label || pk.credentialId.slice(0, 16)}
                  </div>
                  <div className="text-xs text-fg-subtle tabular-nums">
                    {pk.createdAt ? fmtDateTime(pk.createdAt) : pk.credentialId}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="xs"
                  className="text-danger hover:text-danger"
                  loading={removePasskeyMutation.isPending}
                  onClick={() => removePasskeyMutation.mutate(pk.credentialId)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bot Binding */}
      <section className="space-y-3">
        <SectionHeader
          title="Bot"
          action={
            botBinding ? (
              <Button
                variant="ghost"
                size="xs"
                className="text-danger hover:text-danger"
                loading={botUnbindMutation.isPending}
                onClick={() => botUnbindMutation.mutate()}
              >
                <Unlink className="h-3.5 w-3.5" />
                {bi('解绑', 'Unbind')}
              </Button>
            ) : (
              <Button
                variant="outline"
                size="xs"
                loading={botCodeMutation.isPending}
                onClick={() => botCodeMutation.mutate()}
              >
                <Bot className="h-3.5 w-3.5" />
                {bi('生成绑定码', 'Generate Code')}
              </Button>
            )
          }
        />

        {botBinding ? (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3 text-sm">
            <div className="flex items-center gap-2 min-w-0">
              <Badge tone="success">{bi('已绑定', 'Bound')}</Badge>
              <span className="font-medium text-fg truncate">
                {botBinding.externalUsername || botBinding.externalUserId}
              </span>
            </div>
            <span className="text-xs font-mono text-fg-subtle tabular-nums">
              {botBinding.externalUserId}
            </span>
          </div>
        ) : botCode ? (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface-subtle px-4 py-3">
            <div className="space-y-0.5">
              <div className="font-mono text-sm font-semibold text-fg">{botCode.code}</div>
              <div className="text-xs text-fg-subtle tabular-nums">
                {bi('有效期至', 'Expires')} {fmtDateTime(botCode.expiresAt)}
              </div>
            </div>
            <Button
              variant="outline"
              size="xs"
              onClick={async () => {
                await navigator.clipboard.writeText(botCode.code)
                toast.success(t('common.copied'))
              }}
            >
              <Copy className="h-3 w-3" />
              {t('common.copy')}
            </Button>
          </div>
        ) : (
          <EmptyState icon={<Bot className="h-5 w-5" />} title={bi('未绑定 Bot', 'Not bound')} />
        )}
      </section>
    </div>
  )
}
