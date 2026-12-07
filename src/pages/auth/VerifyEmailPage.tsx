import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { CheckCircle2, Loader2, XCircle } from 'lucide-react'
import { apiSdx, ApiError } from '@/api/client'
import { useAuth } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { Button, toast } from '@/components/ui'

export function VerifyEmailPage() {
  const { bi, t } = useI18n()
  const { isAuthenticated, refetchMe } = useAuth()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? searchParams.get('code') ?? ''

  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>(
    token ? 'loading' : 'idle',
  )
  const [errorMsg, setErrorMsg] = useState('')
  const attempted = useRef(false)

  useEffect(() => {
    if (!token || attempted.current) return
    attempted.current = true
    apiSdx('/api/sdx/auth/email/confirm', { method: 'POST', body: { token }, noAuth: true })
      .then(() => {
        setStatus('success')
        void refetchMe()
      })
      .catch((err) => {
        setStatus('error')
        setErrorMsg(err instanceof ApiError ? err.message : bi('验证失败', 'Verification failed'))
      })
  }, [token, bi, refetchMe])

  const resendMutation = useMutation({
    mutationFn: () => apiSdx('/api/sdx/auth/email/resend', { method: 'POST' }),
    onSuccess: () => toast.success(bi('验证邮件已重新发送', 'Confirmation email resent')),
    onError: (err) => toast.error(err instanceof ApiError ? err.message : bi('发送失败', 'Failed')),
  })

  return (
    <div className="space-y-4">
      <h1 className="text-base font-semibold tracking-tight text-fg">{t('auth.confirmEmail')}</h1>

      {status === 'loading' ? (
        <div className="flex items-center gap-2.5 text-sm text-fg-muted py-4">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{bi('正在验证…', 'Verifying…')}</span>
        </div>
      ) : null}

      {status === 'success' ? (
        <div className="flex items-center gap-2.5 rounded-md border border-success/20 bg-success-subtle p-3 text-xs text-success">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{bi('邮箱验证成功', 'Email confirmed')}</span>
        </div>
      ) : null}

      {status === 'error' ? (
        <div className="flex items-center gap-2.5 rounded-md border border-danger/20 bg-danger-subtle p-3 text-xs text-danger">
          <XCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg || bi('无效或已过期的链接', 'Invalid or expired token')}</span>
        </div>
      ) : null}

      {status === 'idle' ? (
        <p className="text-xs text-fg-muted">
          {bi('缺少验证令牌', 'Missing confirmation token')}
        </p>
      ) : null}

      <div className="flex items-center justify-between gap-2 pt-2">
        {isAuthenticated && status !== 'success' ? (
          <Button
            variant="outline"
            size="sm"
            loading={resendMutation.isPending}
            onClick={() => resendMutation.mutate()}
          >
            {bi('重发验证邮件', 'Resend email')}
          </Button>
        ) : (
          <span />
        )}
        <Link to={isAuthenticated ? '/' : '/login'}>
          <Button variant="primary" size="sm">
            {isAuthenticated ? t('nav.overview') : t('auth.signIn')}
          </Button>
        </Link>
      </div>
    </div>
  )
}
