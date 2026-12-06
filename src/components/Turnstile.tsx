import { TURNSTILE_SITE_KEY } from '@/lib/config'
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { useI18n } from '@/lib/i18n'
import { useTheme } from '@/lib/theme'

interface TurnstileApi {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string
  reset: (id?: string) => void
  remove: (id: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'



let scriptPromise: Promise<TurnstileApi> | null = null

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile)
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = SCRIPT_URL
      s.async = true
      s.defer = true
      s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('turnstile missing')))
      s.onerror = () => {
        scriptPromise = null
        reject(new Error('Failed to load Turnstile'))
      }
      document.head.appendChild(s)
    })
  }
  return scriptPromise
}

export interface TurnstileHandle {
  /** Turnstile tokens are single-use: call after every submit attempt. */
  reset: () => void
}

interface TurnstileProps {
  onToken: (token: string) => void
}

/**
 * Cloudflare Turnstile widget. Renders nothing when no site key is
 * configured, in which case callers send an empty token (the server then
 * has captcha disabled).
 */
export const Turnstile = forwardRef<TurnstileHandle, TurnstileProps>(function Turnstile({ onToken }, ref) {
  const box = useRef<HTMLDivElement>(null)
  const widgetId = useRef<string | null>(null)
  const onTokenRef = useRef(onToken)
  const { locale, bi } = useI18n()
  const { resolved: resolvedTheme } = useTheme()

  useEffect(() => {
    onTokenRef.current = onToken
  }, [onToken])

  useImperativeHandle(ref, () => ({
    reset: () => {
      onTokenRef.current('')
      if (widgetId.current && window.turnstile) window.turnstile.reset(widgetId.current)
    },
  }))

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !box.current) return
    let cancelled = false
    const el = box.current
    loadTurnstile()
      .then((api) => {
        if (cancelled) return
        widgetId.current = api.render(el, {
          sitekey: TURNSTILE_SITE_KEY,
          theme: resolvedTheme,
          language: locale === 'zh' ? 'zh-cn' : locale,
          size: 'flexible',
          callback: (token: string) => onTokenRef.current(token),
          'expired-callback': () => onTokenRef.current(''),
          'error-callback': () => onTokenRef.current(''),
        })
      })
      .catch(() => {
        if (!cancelled) el.textContent = bi('人机验证加载失败，请检查网络后刷新页面', 'Could not load the captcha. Check your connection and reload.', '認証を読み込めませんでした。接続を確認して再読み込みしてください')
      })
    return () => {
      cancelled = true
      if (widgetId.current && window.turnstile) window.turnstile.remove(widgetId.current)
      widgetId.current = null
    }
    // Re-render the widget when the theme or language changes.
  }, [locale, resolvedTheme, bi])

  if (!TURNSTILE_SITE_KEY) return null
  return <div ref={box} className="min-h-[65px] text-xs text-danger" />
})
