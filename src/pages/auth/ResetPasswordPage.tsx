import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react'
import { apiV2, ApiError } from '@/api/client'
import { useI18n } from '@/lib/i18n'
import { Button, Field, Input, toast } from '@/components/ui'
import { ChangePasswordPage } from './ChangePasswordPage'

export function ResetPasswordPage() {
  const { bi, t } = useI18n()
  const [searchParams] = useSearchParams()
  const resetToken = searchParams.get('token')

  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)

  const resetMutation = useMutation({
    mutationFn: () =>
      apiV2('/api/v2/user/reset-password', {
        query: { email: email.trim(), turnstile: '' },
        noAuth: true,
      }),
    onSuccess: () => {
      setSent(true)
      toast.success(bi('重置邮件已发送', 'Reset email sent'))
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('发送失败', 'Request failed'))
    },
  })

  if (resetToken) {
    return <ChangePasswordPage />
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!email.trim()) return
    resetMutation.mutate()
  }

  return (
    <div className="space-y-5">
      <h1 className="text-base font-semibold tracking-tight text-fg">{t('auth.resetPassword')}</h1>

      {sent ? (
        <div className="flex items-start gap-2.5 rounded-md border border-success/20 bg-success-subtle p-3 text-xs text-success">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{bi('重置链接已发往该邮箱', 'Reset link sent to your email')}</span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <Field label={t('auth.email')} htmlFor="reset-email" required>
            <Input
              id="reset-email"
              type="email"
              autoComplete="email"
              leadingIcon={<Mail className="h-3.5 w-3.5" />}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              required
            />
          </Field>

          <Button type="submit" variant="primary" className="w-full" loading={resetMutation.isPending}>
            {bi('发送重置链接', 'Send reset link')}
          </Button>
        </form>
      )}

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
