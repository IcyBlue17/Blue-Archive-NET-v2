import { useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { startAuthentication } from '@simplewebauthn/browser'
import type { PublicKeyCredentialRequestOptionsJSON } from '@simplewebauthn/browser'
import { ArrowRight, KeyRound, Lock, Mail } from 'lucide-react'
import { apiV2, ApiError } from '@/api/client'
import { API_HOST, IS_MOCK_DEMO, siteConfig } from '@/lib/config'
import { useAuth } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { Badge, Button, Field, FormAlert, Input, toast } from '@/components/ui'
import { Turnstile, type TurnstileHandle } from '@/components/Turnstile'
import { TURNSTILE_SITE_KEY } from '@/lib/config'

function extractOAuthProviders(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.filter((v): v is string => typeof v === 'string')
  if (raw && typeof raw === 'object' && 'providers' in raw) {
    const p = (raw as { providers?: unknown }).providers
    if (Array.isArray(p)) return p.filter((v): v is string => typeof v === 'string')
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

export function LoginPage() {
  const { bi, t } = useI18n()
  const { setToken } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const rawRedirect = searchParams.get('redirect') || '/'
  // Only same-site paths, never `//evil.example` or absolute URLs.
  const redirectTo = rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') ? rawRedirect : '/'
  const location = useLocation()
  const registered = (location.state as { registered?: 'email' | 'login' } | null)?.registered
  const [formError, setFormError] = useState('')
  const [captcha, setCaptcha] = useState('')
  const turnstileRef = useRef<TurnstileHandle>(null)

  const [email, setEmail] = useState(IS_MOCK_DEMO ? 'sora@banet.demo' : '')
  const [password, setPassword] = useState(IS_MOCK_DEMO ? 'demo-pass-1234' : '')

  const providersQuery = useQuery({
    queryKey: ['auth', 'oauth-providers'],
    queryFn: async () => {
      const res = await apiV2<unknown>('/api/v2/user/oauth/providers', { method: 'GET', noAuth: true })
      return extractOAuthProviders(res)
    },
    staleTime: 300_000,
    retry: false,
  })

  const loginMutation = useMutation({
    mutationFn: () =>
      apiV2<{ token: string }>('/api/v2/user/login', {
        form: { email: email.trim(), password, turnstile: captcha },
        noAuth: true,
      }),
    onSuccess: (res) => {
      if (!res?.token) {
        setFormError(bi('登录失败', 'Sign in failed'))
        return
      }
      setToken(res.token)
      toast.success(bi('已登录', 'Signed in'))
      navigate(redirectTo, { replace: true })
    },
    onError: (err) => {
      setFormError(err instanceof ApiError ? err.message : bi('登录失败', 'Sign in failed'))
      turnstileRef.current?.reset()
    },
  })

  const passkeyMutation = useMutation({
    mutationFn: async () => {
      if (IS_MOCK_DEMO) {
        return apiV2<{ token?: string }>('/api/v2/user/passkey/login/verify', {
          body: { id: 'mock-passkey' },
          noAuth: true,
        })
      }
      const rawOpts = await apiV2<unknown>('/api/v2/user/passkey/login/options', { noAuth: true })
      const optionsJSON = unwrapWebAuthnOptions<PublicKeyCredentialRequestOptionsJSON>(rawOpts)
      const assertion = await startAuthentication({ optionsJSON })
      return apiV2<{ token?: string }>('/api/v2/user/passkey/login/verify', {
        body: assertion,
        noAuth: true,
      })
    },
    onSuccess: (res) => {
      if (!res?.token) {
        setFormError(bi('通行密钥验证失败', 'Passkey verification failed'))
        return
      }
      setToken(res.token)
      toast.success(bi('已登录', 'Signed in'))
      navigate(redirectTo, { replace: true })
    },
    onError: (err) => {
      // The user closing the browser prompt is not an error worth shouting about.
      if (err instanceof Error && err.name === 'NotAllowedError') return
      setFormError(err instanceof Error ? err.message : bi('通行密钥登录失败', 'Passkey sign in failed'))
    },
  })

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    setFormError('')
    if (!email.trim() || !password) return
    if (TURNSTILE_SITE_KEY && !captcha) {
      setFormError(bi('请先完成人机验证', 'Please complete the captcha first', '先に認証を完了してください'))
      return
    }
    loginMutation.mutate()
  }

  const handleOAuth = (provider: string) => {
    if (IS_MOCK_DEMO) {
      navigate(`/oauth/callback?token=mock-jwt-sora-admin&provider=${encodeURIComponent(provider)}`)
      return
    }
    const base = (siteConfig.api?.oauthHost || API_HOST || '').replace(/\/$/, '')
    window.location.assign(`${base}/oauth2/authorization/${encodeURIComponent(provider)}`)
  }

  const providers = providersQuery.data ?? []

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-base font-semibold tracking-tight text-fg">{t('auth.signIn')}</h1>
        {IS_MOCK_DEMO ? <Badge tone="success">{t('common.demoMode')}</Badge> : null}
      </div>

      {registered ? (
        <div role="status" className="rounded-md border border-success/30 bg-success-subtle px-3 py-2 text-xs text-success">
          {registered === 'email'
            ? bi('注册成功。验证邮件已发出，请点击邮件里的链接后再登录。', 'Account created. We sent a confirmation email; open the link in it, then sign in.', '登録しました。確認メールのリンクを開いてからログインしてください。')
            : bi('注册成功，请登录。若服务器开启了邮箱验证，请先点击验证邮件里的链接。', 'Account created. Please sign in. If this server requires email confirmation, open the link we sent first.', '登録しました。ログインしてください。メール確認が必要な場合は、先に確認メールのリンクを開いてください。')}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <Field label={t('auth.emailOrUsername')} htmlFor="login-email" required>
          <Input
            id="login-email"
            type="text"
            autoComplete="username"
            leadingIcon={<Mail className="h-3.5 w-3.5" />}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            required
          />
        </Field>

        <Field label={t('auth.password')} htmlFor="login-password" required>
          <Input
            id="login-password"
            type="password"
            autoComplete="current-password"
            leadingIcon={<Lock className="h-3.5 w-3.5" />}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            required
          />
        </Field>

        <div className="flex items-center justify-end">
          <Link
            to="/reset-password"
            className="text-xs text-fg-muted hover:text-fg transition-colors"
          >
            {t('auth.forgotPassword')}
          </Link>
        </div>

        <Turnstile ref={turnstileRef} onToken={setCaptcha} />
        <FormAlert>{formError}</FormAlert>

        <Button type="submit" variant="primary" className="w-full" loading={loginMutation.isPending}>
          {t('auth.signIn')}
          <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </form>

      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-border" />
        </div>
        <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
          <span className="bg-surface px-2 text-fg-subtle">{bi('或', 'or')}</span>
        </div>
      </div>

      <div className="space-y-2">
        <Button
          variant="outline"
          className="w-full"
          loading={passkeyMutation.isPending}
          onClick={() => {
            setFormError('')
            passkeyMutation.mutate()
          }}
        >
          <KeyRound className="h-3.5 w-3.5" />
          {t('auth.passkey')}
        </Button>

        {providers.length > 0 ? (
          <div className="grid grid-cols-2 gap-2">
            {providers.map((provider) => (
              <Button
                key={provider}
                variant="outline"
                size="sm"
                className="capitalize"
                onClick={() => handleOAuth(provider)}
              >
                {provider}
              </Button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="pt-1 text-center text-xs text-fg-muted">
        {t('auth.noAccount')}{' '}
        <Link to="/register" className="font-medium text-fg hover:underline">
          {t('auth.signUp')}
        </Link>
      </div>
    </div>
  )
}
