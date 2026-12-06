import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { ArrowRight, Lock, Mail, User } from 'lucide-react'
import { apiV2, ApiError } from '@/api/client'
import { useAuth } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { Button, Field, Input, toast } from '@/components/ui'

export function RegisterPage() {
  const { bi, t } = useI18n()
  const { setToken } = useAuth()
  const navigate = useNavigate()

  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const registerMutation = useMutation({
    mutationFn: () =>
      apiV2<{ token?: string }>('/api/v2/user/register', {
        query: {
          username: username.trim(),
          email: email.trim(),
          password,
          turnstile: '',
        },
        noAuth: true,
      }),
    onSuccess: (res) => {
      if (res && typeof res === 'object' && res.token) {
        setToken(res.token)
        toast.success(bi('注册成功', 'Account created'))
        navigate('/', { replace: true })
        return
      }
      toast.success(bi('注册成功，请查收验证邮件', 'Account created. Check your email'))
      navigate('/login', { replace: true })
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('注册失败', 'Sign up failed'))
    },
  })

  const mismatch = confirmPassword.length > 0 && password !== confirmPassword

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !email.trim() || !password || mismatch) return
    registerMutation.mutate()
  }

  return (
    <div className="space-y-5">
      <h1 className="text-base font-semibold tracking-tight text-fg">{t('auth.signUp')}</h1>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <Field label={t('auth.username')} htmlFor="reg-username" required>
          <Input
            id="reg-username"
            autoComplete="username"
            leadingIcon={<User className="h-3.5 w-3.5" />}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="sora"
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

        <Field label={t('auth.password')} htmlFor="reg-password" required>
          <Input
            id="reg-password"
            type="password"
            autoComplete="new-password"
            leadingIcon={<Lock className="h-3.5 w-3.5" />}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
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

        <Button
          type="submit"
          variant="primary"
          className="w-full"
          disabled={mismatch}
          loading={registerMutation.isPending}
        >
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
