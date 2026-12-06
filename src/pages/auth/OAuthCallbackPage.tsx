import { useEffect, useRef } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Loader2, XCircle } from 'lucide-react'
import { useAuth } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { Button, toast } from '@/components/ui'

export function OAuthCallbackPage() {
  const { bi, t } = useI18n()
  const { setToken } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const handled = useRef(false)

  const token = searchParams.get('token')
  const error = searchParams.get('error')
  const mode = searchParams.get('mode')

  useEffect(() => {
    if (handled.current) return
    if (error) {
      handled.current = true
      toast.error(error)
      return
    }
    if (token) {
      handled.current = true
      setToken(token)
      toast.success(bi('已通过 OAuth 登录', 'Signed in via OAuth'))
      navigate(mode === 'bind' ? '/settings/security' : '/', { replace: true })
    }
  }, [token, error, mode, setToken, navigate, bi])

  if (error || !token) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-fg">
          <XCircle className="h-4 w-4 text-danger" />
          <span>{bi('OAuth 登录失败', 'OAuth sign in failed')}</span>
        </div>
        {error ? <p className="text-xs text-danger break-all">{error}</p> : null}
        <Link to="/login">
          <Button variant="primary" size="sm" className="w-full">
            {t('auth.signIn')}
          </Button>
        </Link>
      </div>
    )
  }

  return (
    <div className="flex items-center justify-center gap-2.5 py-6 text-sm text-fg-muted">
      <Loader2 className="h-4 w-4 animate-spin" />
      <span>{bi('正在完成登录…', 'Completing sign in…')}</span>
    </div>
  )
}
