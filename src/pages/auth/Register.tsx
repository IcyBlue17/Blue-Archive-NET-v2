import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link as RouterLink, useNavigate } from 'react-router-dom'
import { Turnstile } from '@marsidev/react-turnstile'
import * as oauthApi from '@/api/oauth'
import { OAuthButtons } from '@/components/auth/OAuthButtons'
import { TURNSTILE_SITE_KEY } from '@/lib/config'
import { fmtNameErr } from '@/lib/censor'
import { qk } from '@/lib/query'
import * as userApi from '@/api/user'
import { useAppTexts } from '@/content/texts'
import { Alert, Button, Input, SectionCard, Text } from '@/components/ui'

export function RegisterPage() {
  const texts = useAppTexts()
  const nav = useNavigate()
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [turnstile, setTurnstile] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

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
      await userApi.register({
        username,
        email,
        password,
        turnstile: turnstile || 'dev-bypass',
      })
      nav('/login', { replace: true, state: { registered: true } })
    } catch (err) {
      setError(fmtNameErr(err, texts.authPages.register))
    } finally {
      setPending(false)
    }
  }

  return (
    <SectionCard title={texts.authPages.register}>
      <OAuthButtons mode="login" enabledProviderIds={oauthProviders} />
      <div className="my-5 flex items-center gap-3">
        <div className="border-app-line flex-1 border-t" />
        <Text tone="muted" className="shrink-0 text-xs">
          {texts.authPages.dividerOr}
        </Text>
        <div className="border-app-line flex-1 border-t" />
      </div>
      <form onSubmit={onSubmit} className="flex flex-col gap-3.5">
        <label className="flex flex-col gap-1.5">
          <Text tone="subtle" className="text-xs font-medium">
            {texts.authPages.username}
          </Text>
          <Input value={username} onChange={(e) => setUsername(e.target.value)} required />
        </label>
        <label className="flex flex-col gap-1.5">
          <Text tone="subtle" className="text-xs font-medium">
            {texts.authPages.email}
          </Text>
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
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
            minLength={8}
          />
        </label>
        {TURNSTILE_SITE_KEY ? (
          <Turnstile siteKey={TURNSTILE_SITE_KEY} onSuccess={setTurnstile} />
        ) : (
          <Text tone="warning" className="text-xs">
            {texts.authPages.turnstileMissing}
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
          {texts.authPages.register}
        </Button>
      </form>
      <div className="border-app-line mt-5 border-t pt-4 text-xs">
        <RouterLink to="/login" className="text-app-brand hover:underline">
          {texts.authPages.login}
        </RouterLink>
      </div>
    </SectionCard>
  )
}
