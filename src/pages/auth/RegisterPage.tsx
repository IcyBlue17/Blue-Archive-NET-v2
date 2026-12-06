import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { ArrowRight, Lock, Mail, User } from 'lucide-react'
import { apiV2, ApiError } from '@/api/client'
import { useAuth } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { Button, Field, FormAlert, Input, toast } from '@/components/ui'
import { Turnstile, type TurnstileHandle } from '@/components/Turnstile'
import { TURNSTILE_SITE_KEY } from '@/lib/config'

/** Same rules as AquaDX `checkUsername` / `checkPwHash`, checked before the request. */
function validateUsername(name: string, bi: (zh: string, en: string, ja?: string) => string): string | undefined {
  if (!name) return undefined
  if (name.length < 2) return bi('至少 2 个字符', 'At least 2 characters', '2文字以上にしてください')
  if (name.length > 32) return bi('最多 32 个字符', 'At most 32 characters', '32文字以内にしてください')
  if (/\s/.test(name)) return bi('不能包含空格', 'No spaces allowed', '空白は使えません')
  if (/^user\d+$/i.test(name)) return bi('“user+数字”格式为系统保留', '"user" + a number is reserved', '「user＋数字」は予約されています')
  const bad = [...name].find((c) => !/[\p{L}\p{N}_\-~.]/u.test(c))
  if (bad) return bi(`不能包含「${bad}」`, `Cannot contain "${bad}"`, `「${bad}」は使えません`)
  return undefined
}

export function RegisterPage() {
  const { bi, t } = useI18n()
  const { setToken } = useAuth()
  const navigate = useNavigate()

  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [formError, setFormError] = useState('')
  const [captcha, setCaptcha] = useState('')
  const [touched, setTouched] = useState(false)
  const turnstileRef = useRef<TurnstileHandle>(null)

  const usernameError = validateUsername(username.trim(), bi)
  const passwordError =
    password.length > 0 && password.length < 8
      ? bi('密码至少 8 位', 'At least 8 characters', '8文字以上にしてください')
      : undefined
  const mismatch = confirmPassword.length > 0 && password !== confirmPassword

  const registerMutation = useMutation({
    mutationFn: async () => {
      await apiV2<{ success?: boolean; token?: string }>('/api/v2/user/register', {
        form: {
          username: username.trim(),
          email: email.trim(),
          password,
          turnstile: captcha,
        },
        noAuth: true,
      })
      // Captcha tokens are single-use, so we can only sign in straight away
      // when the server has captcha disabled.
      if (TURNSTILE_SITE_KEY) return { token: undefined, needsEmail: false }
      try {
        const res = await apiV2<{ token?: string }>('/api/v2/user/login', {
          form: { email: email.trim(), password, turnstile: '' },
          noAuth: true,
        })
        return { token: res?.token, needsEmail: false }
      } catch (err) {
        const raw = err instanceof ApiError ? err.raw : ''
        return { token: undefined, needsEmail: raw.startsWith('Email not verified') }
      }
    },
    onSuccess: ({ token, needsEmail }) => {
      if (token) {
        setToken(token)
        toast.success(bi('注册成功，欢迎！', 'Account created. Welcome!', '登録しました。ようこそ！'))
        navigate('/', { replace: true })
        return
      }
      navigate('/login', { replace: true, state: { registered: needsEmail ? 'email' : 'login' } })
    },
    onError: (err) => {
      setFormError(err instanceof ApiError ? err.message : bi('注册失败', 'Sign up failed'))
      turnstileRef.current?.reset()
    },
  })

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    setTouched(true)
    setFormError('')
    if (!username.trim() || !email.trim() || !password || usernameError || passwordError || mismatch) return
    if (TURNSTILE_SITE_KEY && !captcha) {
      setFormError(bi('请先完成人机验证', 'Please complete the captcha first', '先に認証を完了してください'))
      return
    }
    registerMutation.mutate()
  }

  return (
    <div className="space-y-5">
      <h1 className="text-base font-semibold tracking-tight text-fg">{t('auth.signUp')}</h1>

      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate={false}>
        <Field
          label={t('auth.username')}
          htmlFor="reg-username"
          required
          error={username ? usernameError : undefined}
          hint={bi('2–32 位，字母、数字和 _-~.，之后可另设显示名称', '2–32 letters, digits or _-~. You can set a display name later.', '2〜32文字（英数字と _-~.）。表示名は後で設定できます')}
        >
          <Input
            id="reg-username"
            autoComplete="username"
            leadingIcon={<User className="h-3.5 w-3.5" />}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="sora"
            error={Boolean(username && usernameError)}
            required
          />
        </Field>

        <Field label={t('auth.email')} htmlFor="reg-email" required>
          <Input
            id="reg-email"
            type="email"
            autoComplete="email"
            leadingIcon={<Mail className="h-3.5 w-3.5" />}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            required
          />
        </Field>

        <Field
          label={t('auth.password')}
          htmlFor="reg-password"
          required
          error={touched || password.length >= 1 ? passwordError : undefined}
          hint={bi('至少 8 位', 'At least 8 characters', '8文字以上')}
        >
          <Input
            id="reg-password"
            type="password"
            autoComplete="new-password"
            leadingIcon={<Lock className="h-3.5 w-3.5" />}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            minLength={8}
            error={Boolean(passwordError)}
            required
          />
        </Field>

        <Field
          label={bi('确认密码', 'Confirm password')}
          htmlFor="reg-confirm"
          error={mismatch ? bi('两次密码不一致', 'Passwords do not match') : undefined}
          required
        >
          <Input
            id="reg-confirm"
            type="password"
            autoComplete="new-password"
            leadingIcon={<Lock className="h-3.5 w-3.5" />}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="••••••••"
            error={mismatch}
            required
          />
        </Field>

        <Turnstile ref={turnstileRef} onToken={setCaptcha} />
        <FormAlert>{formError}</FormAlert>

        <Button type="submit" variant="primary" className="w-full" loading={registerMutation.isPending}>
          {t('auth.signUp')}
          <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </form>

      <div className="pt-1 text-center text-xs text-fg-muted">
        {t('auth.hasAccount')}{' '}
        <Link to="/login" className="font-medium text-fg hover:underline">
          {t('auth.signIn')}
        </Link>
      </div>
    </div>
  )
}
