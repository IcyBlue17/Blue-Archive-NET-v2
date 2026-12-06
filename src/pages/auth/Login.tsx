import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link as RouterLink, useNavigate } from 'react-router-dom'
import { Key } from '@phosphor-icons/react'
import { startAuthentication } from '@simplewebauthn/browser'
import { Turnstile } from '@marsidev/react-turnstile'
import * as oauthApi from '@/api/oauth'
import * as passkeyApi from '@/api/passkey'
import { setToken } from '@/api/client'
import { OAuthButtons } from '@/components/auth/OAuthButtons'
import { TURNSTILE_SITE_KEY } from '@/lib/config'
import { qk } from '@/lib/query'
import { useAuth } from '@/hooks/useAuth'
import * as userApi from '@/api/user'
import { useAppTexts } from '@/content/texts'
import { Alert, Button, Input, SectionCard, Text } from '@/components/ui'

export function LoginPage() {
  const texts = useAppTexts()
  const { refresh } = useAuth()
  const nav = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [turnstile, setTurnstile] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [pkErr, setPkErr] = useState<string | null>(null)
  const [pkPending, setPkPending] = useState(false)

  const providersQuery = useQuery({
    queryKey: qk.oauthProviders,
    queryFn: () => oauthApi.getProviders(),
    staleTime: 60_000,
  })
  const oauthProviders = providersQuery.data ?? []

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setPending(true)
    try {
      await userApi.login({
        email,
        password,
        turnstile: turnstile || 'dev-bypass',
      })
      await refresh()
      nav('/home', { replace: true })
    } catch (err) {
      const msg = err instanceof Error ? err.message : texts.authPages.loginFailed
      setError(msg.replace(/<[^>]*>/g, '').slice(0, 200))
    } finally {
      setPending(false)
    }
  }

  async function onPasskeyLogin() {
    setPkErr(null)
    setPkPending(true)
    try {
      const optionsJSON = await passkeyApi.passkeyLoginOptions()
      const assertion = await startAuthentication({ optionsJSON })
      const { token } = await passkeyApi.passkeyLoginVerify(assertion)
      if (!token) throw new Error(texts.authPages.passkeyNoToken)
      setToken(token)
      await refresh()
      nav('/home', { replace: true })
    } catch (err) {
      const msg = err instanceof Error ? err.message : texts.authPages.passkeyError
      setPkErr(msg.replace(/<[^>]*>/g, '').slice(0, 200))
    } finally {
      setPkPending(false)
    }
  }

  return (
    <SectionCard title={texts.authPages.login}>
      <form onSubmit={onSubmit} className="flex flex-col gap-3.5">
        <label className="flex flex-col gap-1.5">
          <Text tone="subtle" className="text-xs font-medium">
            {texts.authPages.email}
          </Text>
          <Input value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" />
        </label>
        <label className="flex flex-col gap-1.5">
          <Text tone="subtle" className="text-xs font-medium">
            {texts.authPages.password}
          </Text>
          <Input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
          />
        </label>
        {TURNSTILE_SITE_KEY ? (
          <Turnstile siteKey={TURNSTILE_SITE_KEY} onSuccess={setTurnstile} />
        ) : (
          <Text tone="warning" className="text-xs">
            {texts.authPages.turnstileRequired}
          </Text>
        )}
        {error ? <Alert tone="danger" description={error} /> : null}
        <Button
          type="submit"
          variant="primary"
          block
          loading={pending}
          disabled={pending || (!!TURNSTILE_SITE_KEY && !turnstile)}
        >
          {texts.authPages.login}
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3">
        <div className="border-app-line flex-1 border-t" />
        <Text tone="muted" className="shrink-0 text-xs">
          {texts.authPages.dividerOr}
        </Text>
        <div className="border-app-line flex-1 border-t" />
      </div>

      <OAuthButtons mode="login" enabledProviderIds={oauthProviders} />

      <div className="mt-3 space-y-2">
        {pkErr ? <Alert tone="danger" description={pkErr} /> : null}
        <Button
          variant="secondary"
          block
          loading={pkPending}
          disabled={pkPending}
          onClick={() => void onPasskeyLogin()}
          icon={<Key className="size-4" weight="duotone" aria-hidden />}
        >
          {texts.authPages.passkeyLogin}
        </Button>
      </div>

      <div className="border-app-line mt-5 flex items-center justify-between border-t pt-4 text-xs">
        <RouterLink to="/register" className="text-app-brand hover:underline">
          {texts.authPages.register}
        </RouterLink>
        <RouterLink to="/reset-password" className="text-app-subtle hover:text-app-default">
          {texts.authPages.resetPassword}
        </RouterLink>
      </div>
    </SectionCard>
  )
}
