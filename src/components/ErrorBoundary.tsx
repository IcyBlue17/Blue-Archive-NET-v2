/* eslint-disable react-refresh/only-export-components -- the chunk-error helpers belong with the boundary */
import { Suspense, useEffect, useRef, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import * as Sentry from '@sentry/react'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import { Button, PageSkeleton } from '@/components/ui'
import { useI18n } from '@/lib/i18n'

const RELOAD_KEY = 'banet:chunk-reload-at'

/** A page chunk from an older deploy is gone (Vercel serves only the current build's files). */
export function isChunkLoadError(err: unknown): boolean {
  const msg = err instanceof Error ? `${err.name} ${err.message}` : String(err ?? '')
  return /dynamically imported module|Importing a module script failed|error loading dynamically imported|ChunkLoadError|Loading chunk [\w-]+ failed|Unable to preload CSS/i.test(
    msg,
  )
}

/**
 * Reload once to pick up the new deploy. A second failure within 30s is shown
 * instead, so a real outage does not loop.
 */
export function reloadForNewDeploy(): boolean {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0)
    if (Date.now() - last < 30_000) return false
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
  } catch {
    // Storage blocked: we can't remember the attempt, so don't reload (it could loop).
    return false
  }
  window.location.reload()
  return true
}

function ErrorFallback({ error, resetError, full }: { error: unknown; resetError: () => void; full?: boolean }) {
  const { bi } = useI18n()
  const chunk = isChunkLoadError(error)
  const message = error instanceof Error ? error.message : String(error)
  return (
    <div
      role="alert"
      className={
        full
          ? 'min-h-screen flex items-center justify-center bg-bg p-4'
          : 'flex items-center justify-center py-12'
      }
    >
      <div className="w-full max-w-md rounded-lg border border-border bg-surface p-5 text-center shadow-sm">
        <AlertTriangle className="mx-auto h-6 w-6 text-warning" />
        <p className="mt-2 text-sm font-medium text-fg">
          {chunk
            ? bi('网站刚刚更新，需要刷新页面', 'The site was just updated. Reload to continue.', 'サイトが更新されました。再読み込みしてください。')
            : bi('这个页面出错了', 'Something went wrong on this page', 'このページでエラーが発生しました')}
        </p>
        {!chunk && message ? (
          <p className="mt-1 break-all font-mono text-[11px] text-fg-subtle line-clamp-3">{message}</p>
        ) : null}
        <div className="mt-4 flex justify-center gap-2">
          {!chunk ? (
            <Button size="sm" variant="secondary" onClick={resetError}>
              {bi('重试', 'Try again', '再試行')}
            </Button>
          ) : null}
          <Button size="sm" variant="primary" onClick={() => window.location.reload()}>
            <RefreshCw className="h-3.5 w-3.5" />
            {bi('刷新页面', 'Reload', '再読み込み')}
          </Button>
        </div>
      </div>
    </div>
  )
}

/** Catches render errors anywhere in the app so React never unmounts to a blank page. */
export function AppErrorBoundary({ children }: { children: ReactNode }) {
  return (
    <Sentry.ErrorBoundary
      fallback={({ error, resetError }) => <ErrorFallback error={error} resetError={resetError} full />}
      onError={(error) => {
        if (isChunkLoadError(error)) reloadForNewDeploy()
      }}
    >
      {children}
    </Sentry.ErrorBoundary>
  )
}

/**
 * Wraps a layout's <Outlet />: an error stays inside the page (nav and header
 * keep working) and clears itself on the next navigation.
 *
 * Only the page inside Suspense is keyed by path. Keying the boundaries
 * themselves would remount Suspense and flash a full skeleton on every
 * navigation; this way the router's transition keeps the old page on screen
 * while the next chunk loads, and the top progress bar shows the wait.
 */
export function RouteBoundary({
  children,
  pageKey = (pathname) => pathname,
}: {
  children: ReactNode
  /** Which part of the path identifies a page; a nested layout keeps its own key so it is not remounted. */
  pageKey?: (pathname: string) => string
}) {
  const { pathname } = useLocation()
  const key = pageKey(pathname)
  const boundaryRef = useRef<Sentry.ErrorBoundary>(null)
  const firstRender = useRef(true)

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    boundaryRef.current?.resetErrorBoundary()
  }, [key])

  return (
    <Sentry.ErrorBoundary
      ref={boundaryRef}
      fallback={({ error, resetError }) => <ErrorFallback error={error} resetError={resetError} />}
      onError={(error) => {
        if (isChunkLoadError(error)) reloadForNewDeploy()
      }}
    >
      <Suspense fallback={<PageSkeleton />}>
        <div key={key} className="anim-page">
          {children}
        </div>
      </Suspense>
    </Sentry.ErrorBoundary>
  )
}
