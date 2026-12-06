import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Key, Trash, UploadSimple } from '@phosphor-icons/react'
import { startRegistration } from '@simplewebauthn/browser'
import { useNavigate, useParams } from 'react-router-dom'
import * as oauthApi from '@/api/oauth'
import * as passkeyApi from '@/api/passkey'
import {
  OAUTH_PROVIDER_DISPLAY_NAME,
  OAUTH_PROVIDER_ICON,
  OAUTH_PROVIDER_ICON_CLASS,
  type OauthProviderId,
  OAuthButtons,
} from '@/components/auth/OAuthButtons'
import {
  Alert,
  Badge,
  Button,
  ClipboardField,
  Input,
  Modal,
  PageHeader,
  SectionCard,
  SkeletonBox,
  Tabs,
  Text,
  useToast,
} from '@/components/ui'
import { ArcadeExtraSettings } from '@/components/settings/ArcadeExtraSettings'
import { ChusanExtraSettings } from '@/features/chu3/components/ChusanExtraSettings'
import { GameOptionFields } from '@/components/settings/GameOptionFields'
import { GlobalGameSettingsSection } from '@/components/settings/GlobalGameSettingsSection'
import { AppealSection } from '@/components/moderation/AppealSection'
import { useAppTexts } from '@/content/texts'
import { readToken, useAuth } from '@/hooks/useAuth'
import { qk } from '@/lib/query'
import * as settingsApi from '@/api/settings'
import * as userApi from '@/api/user'
import { clearToken } from '@/api/client'
import { useI18n } from '@/lib/i18n'
import { formatDateTime } from '@/lib/datetime'

const SETTING_TABS = ['profile', 'global', 'chu3', 'mai2', 'ongeki', 'wacca'] as const

function ProfileSkeleton() {
  return (
    <div className="flex max-w-md flex-col gap-3">
      <SkeletonBox className="h-4 w-28 rounded-md" />
      <SkeletonBox className="h-9 w-full rounded-lg" />
      <SkeletonBox className="h-4 w-24 rounded-md" />
      <SkeletonBox className="h-9 w-full rounded-lg" />
      <SkeletonBox className="h-9 w-28 rounded-lg" />
    </div>
  )
}

function SettingListSkeleton() {
  return (
    <div className="space-y-3">
      <SkeletonBox className="h-10 w-full rounded-lg" />
      <SkeletonBox className="h-10 w-full rounded-lg" />
      <SkeletonBox className="h-10 w-full rounded-lg" />
      <SkeletonBox className="h-10 w-4/5 rounded-lg" />
    </div>
  )
}

function passkeyTime(raw: string | undefined, locale: 'zh' | 'en') {
  return raw ? formatDateTime(raw, locale) : ''
}

function isOauthProviderId(value: string): value is OauthProviderId {
  return value in OAUTH_PROVIDER_DISPLAY_NAME
}

function oauthShowName(row: oauthApi.OAuthLinkedAccount) {
  const name = row.providerName?.trim()
  if (name) return name
  const email = row.providerEmail?.trim()
  if (email) return email
  return null
}

export function SettingsPage() {
  const { page } = useParams<{ page?: string }>()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const { locale } = useI18n()
  const copy = useAppTexts()
  const { user: me, refresh, loading: loadingUser } = useAuth()
  const tab = SETTING_TABS.some((x) => x === page)
    ? (page as (typeof SETTING_TABS)[number])
    : 'profile'

  const [displayName, setDisplayName] = useState('')
  const [bio, setBio] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [pkMsg, setPkMsg] = useState<string | null>(null)
  const [pkErr, setPkErr] = useState<string | null>(null)
  const [pkBusy, setPkBusy] = useState(false)
  const [bindCode, setBindCode] = useState<userApi.UserBotBindCode | null>(null)
  const [pfpBusy, setPfpBusy] = useState(false)
  const pfpRef = useRef<HTMLInputElement | null>(null)

  const [delOpen, setDelOpen] = useState(false)
  const [delConfirmName, setDelConfirmName] = useState('')
  const [delBusy, setDelBusy] = useState(false)

  const providersQuery = useQuery({
    queryKey: qk.oauthProviders,
    queryFn: () => oauthApi.getProviders(),
    enabled: tab === 'profile',
    staleTime: 60_000,
  })

  const linkedQuery = useQuery({
    queryKey: qk.oauthLinked,
    queryFn: () => oauthApi.getLinkedAccounts(),
    enabled: tab === 'profile' && !!me,
  })

  const passkeysQuery = useQuery({
    queryKey: qk.passkeys,
    queryFn: () => passkeyApi.passkeyList(),
    enabled: tab === 'profile' && !!me,
  })

  const botBindingQuery = useQuery({
    queryKey: qk.botBinding,
    queryFn: () => userApi.botBinding(),
    enabled: tab === 'profile' && !!me,
  })

  const optQuery = useQuery({
    queryKey: qk.settings,
    placeholderData: (old) => old,
    queryFn: async () => settingsApi.getSettings(),
  })

  useEffect(() => {
    setDisplayName(me?.displayName || '')
    setBio(me?.profileBio || '')
  }, [me?.displayName, me?.profileBio])

  async function unlinkOauth(provider: string) {
    setPkErr(null)
    setPkMsg(null)
    try {
      await oauthApi.unlinkAccount(provider)
      await qc.invalidateQueries({ queryKey: qk.oauthLinked })
      setPkMsg(copy.settingsPage.auth.oauthUnlinked)
    } catch (e) {
      setPkErr(e instanceof Error ? e.message : copy.common.failed)
    }
  }

  async function addPasskey() {
    setPkErr(null)
    setPkMsg(null)
    setPkBusy(true)
    try {
      const optionsJSON = await passkeyApi.passkeyRegisterOptions()
      const att = await startRegistration({ optionsJSON })
      await passkeyApi.passkeyRegisterVerify(att)
      await qc.invalidateQueries({ queryKey: qk.passkeys })
      setPkMsg(copy.settingsPage.auth.passkeyAdded)
    } catch (e) {
      setPkErr(e instanceof Error ? e.message : copy.settingsPage.auth.passkeyError)
    } finally {
      setPkBusy(false)
    }
  }

  async function removePasskey(credentialId: string) {
    setPkErr(null)
    setPkMsg(null)
    setPkBusy(true)
    try {
      await passkeyApi.passkeyRemove(credentialId)
      await qc.invalidateQueries({ queryKey: qk.passkeys })
      setPkMsg(copy.settingsPage.auth.passkeyRemoved)
    } catch (e) {
      setPkErr(e instanceof Error ? e.message : copy.settingsPage.auth.passkeyError)
    } finally {
      setPkBusy(false)
    }
  }

  async function saveProfile() {
    setErr(null)
    setMsg(null)
    try {
      await userApi.setting('displayName', displayName)
      await userApi.setting('profileBio', bio)
      await refresh()
      setMsg(copy.common.saved)
      toast.add({ title: copy.common.saved, variant: 'success' })
    } catch (e) {
      setErr(e instanceof Error ? e.message : copy.common.failed)
    }
  }

  async function uploadAvatar(file: File) {
    setPfpBusy(true)
    setErr(null)
    try {
      await userApi.uploadPfp(file)
      await refresh()
      toast.add({ title: copy.sdx.accountExtra.uploadPfpDone, variant: 'success' })
    } catch (e) {
      setErr(e instanceof Error ? e.message : copy.common.failed)
    } finally {
      setPfpBusy(false)
    }
  }

  async function resendEmail() {
    try {
      await userApi.resendConfirmation()
      toast.add({ title: copy.sdx.accountExtra.resendDone, variant: 'success' })
    } catch (e) {
      toast.add({
        title: copy.common.failed,
        description: e instanceof Error ? e.message : undefined,
        variant: 'error',
      })
    }
  }

  async function issueBindCode() {
    setErr(null)
    try {
      const code = await userApi.issueBotBindCode()
      setBindCode(code)
      toast.add({
        title: copy.settingsPage.profile.botBindCodeReadyTitle,
        description: copy.settingsPage.profile.botBindCodeReadyDesc,
        variant: 'success',
      })
    } catch (e) {
      const m = e instanceof Error ? e.message : copy.common.failed
      setErr(m)
      toast.add({
        title: copy.settingsPage.profile.botBindCodeFailedTitle,
        description: m,
        variant: 'error',
      })
    }
  }

  async function handleUnbindBot() {
    try {
      await userApi.unbindBot()
      await qc.invalidateQueries({ queryKey: qk.botBinding })
      toast.add({ title: copy.sdx.accountExtra.unbindBotDone, variant: 'success' })
    } catch (e) {
      toast.add({
        title: copy.common.failed,
        description: e instanceof Error ? e.message : undefined,
        variant: 'error',
      })
    }
  }

  async function handleDeleteAccount() {
    if (!me || delConfirmName.trim() !== me.username) return
    setDelBusy(true)
    try {
      await userApi.deleteAccount()
      toast.add({ title: copy.sdx.accountExtra.deleteSuccess, variant: 'success' })
      clearToken()
      qc.clear()
      window.location.href = '/login'
    } catch (e) {
      toast.add({
        title: copy.common.failed,
        description: e instanceof Error ? e.message : undefined,
        variant: 'error',
      })
    } finally {
      setDelBusy(false)
    }
  }

  async function setOptKey(key: string, raw: string) {
    setErr(null)
    try {
      await settingsApi.setSetting(key, raw)
      await optQuery.refetch()
    } catch (e) {
      setErr(e instanceof Error ? e.message : copy.common.failed)
    }
  }

  const loc = locale === 'en' ? 'en' : 'zh'
  const showProfileSkeleton = loadingUser && !me
  const options = optQuery.data ?? []
  const showOptionsSkeleton = optQuery.isPending && options.length === 0

  return (
    <div className="space-y-6">
      <PageHeader title={copy.nav.settings} crumbs={[{ label: copy.nav.home, href: '/home' }]} />
      <Tabs
        items={SETTING_TABS.map((value) => ({ key: value, label: copy.settingsPage.tabs[value] }))}
        activeKey={tab}
        onChange={(v) => navigate(`/settings/${v}`)}
      />

      {tab === 'profile' ? (
        <SectionCard title={copy.settingsPage.profile.section}>
          {showProfileSkeleton ? (
            <ProfileSkeleton />
          ) : (
            <div className="flex max-w-xl flex-col gap-5">
              {/* Basic profile */}
              <div className="space-y-3">
                <label className="flex flex-col gap-1">
                  <Text tone="subtle" className="text-xs font-medium">
                    {copy.settingsPage.profile.displayName}
                  </Text>
                  <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
                </label>
                <label className="flex flex-col gap-1">
                  <Text tone="subtle" className="text-xs font-medium">
                    {copy.settingsPage.profile.bio}
                  </Text>
                  <Input value={bio} onChange={(e) => setBio(e.target.value)} />
                </label>
                {msg ? <Alert tone="success" description={msg} /> : null}
                {err ? <Alert tone="danger" description={err} /> : null}
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="primary" onClick={() => void saveProfile()}>
                    {copy.settingsPage.profile.save}
                  </Button>
                  <input
                    ref={pfpRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) void uploadAvatar(f)
                      e.currentTarget.value = ''
                    }}
                  />
                  <Button
                    variant="secondary"
                    loading={pfpBusy}
                    icon={<UploadSimple className="size-4" />}
                    onClick={() => pfpRef.current?.click()}
                  >
                    {copy.sdx.accountExtra.uploadPfpButton}
                  </Button>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Text tone="subtle">
                    {copy.settingsPage.profile.email}:{' '}
                    <span className="font-mono text-app-default">{me?.email ?? copy.common.empty}</span>
                  </Text>
                  {me?.emailConfirmed === false ? (
                    <>
                      <Badge tone="warning">Unverified</Badge>
                      <Button size="xs" variant="ghost" onClick={() => void resendEmail()}>
                        {copy.sdx.accountExtra.resendVerify}
                      </Button>
                    </>
                  ) : me?.emailConfirmed ? (
                    <Badge tone="success">Verified</Badge>
                  ) : null}
                </div>
              </div>

              {/* Bot Binding */}
              <div className="border-app-line border-t pt-5 space-y-3">
                <div>
                  <h3 className="text-app-strong text-sm font-semibold">
                    {copy.settingsPage.profile.botBindingSection}
                  </h3>
                  <p className="text-app-subtle mt-0.5 text-xs">
                    {copy.settingsPage.profile.botBindingHint}
                  </p>
                </div>
                {botBindingQuery.isPending ? (
                  <SkeletonBox className="h-10 w-full rounded-lg" />
                ) : botBindingQuery.data?.binding ? (
                  <div className="border-app-line bg-app-recessed flex items-center justify-between gap-3 rounded-xl border px-4 py-3">
                    <div className="space-y-0.5 text-xs">
                      <div className="text-app-strong font-medium">
                        {copy.settingsPage.profile.botBound}
                      </div>
                      <div className="text-app-subtle font-mono">
                        {copy.settingsPage.profile.botExternalUserId}:{' '}
                        {botBindingQuery.data.binding.externalUserId}
                      </div>
                      {botBindingQuery.data.binding.externalUsername ? (
                        <div className="text-app-subtle">
                          {copy.settingsPage.profile.botExternalUsername}:{' '}
                          {botBindingQuery.data.binding.externalUsername}
                        </div>
                      ) : null}
                    </div>
                    <Button size="xs" danger onClick={() => void handleUnbindBot()}>
                      {copy.sdx.accountExtra.unbindBot}
                    </Button>
                  </div>
                ) : (
                  <Text tone="subtle" className="text-xs">
                    {copy.settingsPage.profile.botUnboundHint}
                  </Text>
                )}
                <div className="flex flex-col gap-2">
                  <div>
                    <Button size="sm" onClick={() => void issueBindCode()}>
                      {copy.settingsPage.profile.generateBotBindCode}
                    </Button>
                  </div>
                  {bindCode ? (
                    <>
                      <ClipboardField text={bindCode.code} />
                      <Text tone="subtle" className="text-xs">
                        {copy.settingsPage.profile.botBindCodeExpires(bindCode.expiresAt)}
                      </Text>
                    </>
                  ) : null}
                </div>
              </div>

              {/* OAuth */}
              <div className="border-app-line border-t pt-5 space-y-3">
                <h3 className="text-app-strong text-sm font-semibold">
                  {copy.settingsPage.profile.oauthSection}
                </h3>
                {linkedQuery.isPending ? (
                  <SkeletonBox className="h-10 w-full rounded-lg" />
                ) : (
                  <ul className="space-y-2">
                    {(linkedQuery.data ?? []).length === 0 ? (
                      <Text tone="subtle" className="text-xs">
                        {copy.settingsPage.profile.oauthEmpty}
                      </Text>
                    ) : (
                      (linkedQuery.data ?? []).map((a) => {
                        const provider = a.provider.toLowerCase()
                        const providerId: OauthProviderId | null = isOauthProviderId(provider)
                          ? provider
                          : null
                        const ProviderIcon = providerId ? OAUTH_PROVIDER_ICON[providerId] : null
                        const providerIconClass = providerId ? OAUTH_PROVIDER_ICON_CLASS[providerId] : ''
                        const providerName = providerId
                          ? OAUTH_PROVIDER_DISPLAY_NAME[providerId]
                          : a.provider
                        const providerSubtitle = oauthShowName(a)
                        return (
                          <li
                            key={a.provider}
                            className="border-app-line bg-app-base flex items-center gap-3 rounded-xl border px-3.5 py-2.5"
                          >
                            <span
                              className="border-app-line bg-app-recessed flex size-9 shrink-0 items-center justify-center rounded-lg border"
                              aria-hidden
                            >
                              {ProviderIcon ? (
                                <ProviderIcon className={providerIconClass} aria-hidden />
                              ) : (
                                <span className="text-xs font-semibold uppercase">
                                  {a.provider.slice(0, 1)}
                                </span>
                              )}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="text-app-strong text-sm font-medium">{providerName}</div>
                              {providerSubtitle ? (
                                <div className="text-app-subtle truncate text-xs">{providerSubtitle}</div>
                              ) : null}
                            </div>
                            <Button
                              variant="ghost"
                              size="xs"
                              disabled={pkBusy}
                              onClick={() => void unlinkOauth(a.provider)}
                            >
                              {copy.settingsPage.auth.oauthUnlink}
                            </Button>
                          </li>
                        )
                      })
                    )}
                  </ul>
                )}
                <OAuthButtons
                  mode="bind"
                  enabledProviderIds={providersQuery.data ?? []}
                  excludeProviderIds={(linkedQuery.data ?? []).map((l) => l.provider)}
                  getToken={() => readToken() ?? ''}
                  disabled={pkBusy || !readToken()}
                />
              </div>

              {/* Passkeys */}
              <div className="border-app-line border-t pt-5 space-y-3">
                <h3 className="text-app-strong text-sm font-semibold">
                  {copy.settingsPage.profile.passkeySection}
                </h3>
                {pkMsg ? <Alert tone="success" description={pkMsg} /> : null}
                {pkErr ? <Alert tone="danger" description={pkErr} /> : null}
                <div>
                  <Button
                    size="sm"
                    disabled={pkBusy}
                    icon={<Key className="size-4" weight="duotone" />}
                    onClick={() => void addPasskey()}
                  >
                    {copy.settingsPage.auth.passkeyAdd}
                  </Button>
                </div>
                {passkeysQuery.isPending ? (
                  <SkeletonBox className="h-10 w-full rounded-lg" />
                ) : (
                  <ul className="space-y-2">
                    {(passkeysQuery.data ?? []).length === 0 ? (
                      <Text tone="subtle" className="text-xs">
                        {copy.settingsPage.profile.passkeyEmpty}
                      </Text>
                    ) : (
                      (passkeysQuery.data ?? []).map((c) => (
                        <li
                          key={c.credentialId}
                          className="border-app-line flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <div className="text-app-default truncate text-sm font-medium">
                              {c.label || `${c.credentialId.slice(0, 16)}…`}
                            </div>
                            {c.createdAt ? (
                              <div className="text-app-subtle truncate font-mono text-xs tabular-nums">
                                {passkeyTime(c.createdAt, locale)}
                              </div>
                            ) : null}
                          </div>
                          <Button
                            variant="ghost"
                            size="xs"
                            danger
                            aria-label={copy.settingsPage.auth.passkeyRemove}
                            disabled={pkBusy}
                            icon={<Trash className="size-4" />}
                            onClick={() => void removePasskey(c.credentialId)}
                          />
                        </li>
                      ))
                    )}
                  </ul>
                )}
              </div>

              {/* SorutoDX Appeal Submission */}
              <AppealSection />

              {/* Account Deletion */}
              <div className="border-app-line border-t pt-5 space-y-2">
                <h3 className="text-app-danger text-sm font-semibold">
                  {copy.sdx.accountExtra.dangerZone}
                </h3>
                <p className="text-app-subtle text-xs leading-relaxed">
                  {copy.sdx.accountExtra.deleteAccountDesc}
                </p>
                <div>
                  <Button size="sm" danger onClick={() => setDelOpen(true)}>
                    {copy.sdx.accountExtra.deleteAccountBtn}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </SectionCard>
      ) : null}

      {tab === 'global' ? (
        <SectionCard title={copy.settingsPage.global.section}>
          {showOptionsSkeleton ? (
            <SettingListSkeleton />
          ) : (
            <GlobalGameSettingsSection options={options} locale={loc} onSet={setOptKey} err={err} />
          )}
        </SectionCard>
      ) : null}

      {tab === 'chu3' && showOptionsSkeleton ? (
        <SectionCard title={copy.settingsPage.tabs.chu3}>
          <SettingListSkeleton />
        </SectionCard>
      ) : null}

      {tab === 'chu3' && !showOptionsSkeleton && me?.username ? (
        <SectionCard title={copy.settingsPage.tabs.chu3}>
          <ChusanExtraSettings
            username={me.username}
            options={options}
            locale={loc}
            onSet={setOptKey}
            onReload={async () => {
              await optQuery.refetch()
            }}
            err={err}
          />
        </SectionCard>
      ) : null}

      {tab === 'chu3' && !showOptionsSkeleton && !me?.username ? (
        <Text tone="subtle">{copy.settingsPage.loadingUser}</Text>
      ) : null}

      {tab === 'mai2' && showOptionsSkeleton ? (
        <SectionCard title={copy.settingsPage.tabs.mai2}>
          <SettingListSkeleton />
        </SectionCard>
      ) : null}

      {tab === 'mai2' && !showOptionsSkeleton && me?.username ? (
        <SectionCard title={copy.settingsPage.tabs.mai2}>
          <ArcadeExtraSettings
            game="mai2"
            username={me.username}
            options={options}
            locale={loc}
            onSet={setOptKey}
            err={err}
          />
        </SectionCard>
      ) : null}

      {tab === 'mai2' && !showOptionsSkeleton && !me?.username ? (
        <Text tone="subtle">{copy.settingsPage.loadingUser}</Text>
      ) : null}

      {tab === 'ongeki' && showOptionsSkeleton ? (
        <SectionCard title={copy.settingsPage.tabs.ongeki}>
          <SettingListSkeleton />
        </SectionCard>
      ) : null}

      {tab === 'ongeki' && !showOptionsSkeleton && me?.username ? (
        <SectionCard title={copy.settingsPage.tabs.ongeki}>
          <ArcadeExtraSettings
            game="ongeki"
            username={me.username}
            options={options}
            locale={loc}
            onSet={setOptKey}
            err={err}
          />
        </SectionCard>
      ) : null}

      {tab === 'ongeki' && !showOptionsSkeleton && !me?.username ? (
        <Text tone="subtle">{copy.settingsPage.loadingUser}</Text>
      ) : null}

      {tab === 'wacca' ? (
        <SectionCard title={copy.settingsPage.tabs.wacca}>
          {showOptionsSkeleton ? (
            <SettingListSkeleton />
          ) : (
            <GameOptionFields
              options={options}
              gameFilter={(g) => g === 'wacca'}
              locale={loc}
              onSet={setOptKey}
              error={err}
            />
          )}
        </SectionCard>
      ) : null}

      <Modal
        open={delOpen}
        onClose={() => !delBusy && setDelOpen(false)}
        size="sm"
        title={copy.sdx.accountExtra.deleteAccountBtn}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDelOpen(false)} disabled={delBusy}>
              {copy.common.cancel}
            </Button>
            <Button
              variant="danger"
              loading={delBusy}
              disabled={!me || delConfirmName.trim() !== me.username}
              onClick={() => void handleDeleteAccount()}
            >
              {copy.sdx.accountExtra.deleteAccountBtn}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Alert tone="danger" description={copy.sdx.accountExtra.deleteAccountDesc} />
          <label className="block space-y-1.5">
            <span className="text-app-default block text-xs">
              {copy.sdx.accountExtra.deleteConfirmPrompt}{' '}
              <span className="font-mono font-semibold">{me?.username}</span>
            </span>
            <Input
              value={delConfirmName}
              onChange={(e) => setDelConfirmName(e.target.value)}
              placeholder={me?.username ?? ''}
            />
          </label>
        </div>
      </Modal>
    </div>
  )
}
