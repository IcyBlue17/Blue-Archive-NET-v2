import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { ArrowLeft, KeyRound, Lock } from 'lucide-react'
import { apiSdx, ApiError } from '@/api/client'
import { useI18n } from '@/lib/i18n'
import { Button, Field, Input, toast } from '@/components/ui'

export function ChangePasswordPage() {
  const { bi, t } = useI18n()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [token, setToken] = useState(searchParams.get('token') ?? searchParams.get('code') ?? '')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')

  const mismatch = confirm.length > 0 && password !== confirm

  const changeMutation = useMutation({
    mutationFn: () =>
      apiSdx('/api/sdx/auth/password/reset', {
        method: 'POST',
        body: { token: token.trim(), password },
        noAuth: true,
      }),
    onSuccess: () => {
      toast.success(bi('密码已更新', 'Password updated'))
      navigate('/login', { replace: true })
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('更新失败', 'Update failed'))
    },
  })

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!token.trim() || !password || mismatch) return
    changeMutation.mutate()
  }

  return (
    <div className="space-y-4">
      <h1 className="text-base font-semibold tracking-tight text-fg">
        {bi('设置新密码', 'Set new password')}
      </h1>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        {!(searchParams.get('token') ?? searchParams.get('code')) ? (
          <Field label={bi('重置令牌', 'Reset token')} htmlFor="cp-token" required>
            <Input
              id="cp-token"
              leadingIcon={<KeyRound className="h-3.5 w-3.5" />}
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="token"
              required
            />
          </Field>
        ) : null}

        <Field label={bi('新密码', 'New password')} htmlFor="cp-password" required>
          <Input
            id="cp-password"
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
          htmlFor="cp-confirm"
          error={mismatch ? bi('两次密码不一致', 'Passwords do not match') : undefined}
          required
        >
          <Input
            id="cp-confirm"
            type="password"
            autoComplete="new-password"
            leadingIcon={<Lock className="h-3.5 w-3.5" />}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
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
          loading={changeMutation.isPending}
        >
          {t('common.confirm')}
        </Button>
      </form>

      <div className="pt-1 text-center">
        <Link
          to="/login"
          className="inline-flex items-center gap-1 text-xs text-fg-muted hover:text-fg transition-colors"
        >
          <ArrowLeft className="h-3 w-3" />
          {t('auth.signIn')}
        </Link>
      </div>
    </div>
  )
}
