import { useEffect } from 'react'
import { createRoutesFromChildren, matchRoutes, useLocation, useNavigationType } from 'react-router-dom'
import * as Sentry from '@sentry/react'
import { apiBase } from '@/lib/config'
import { APP_MODE, siteConfig } from '@/lib/siteConfig'

function scrubToken(value: string): string {
  return value.replace(/([?&](?:token|access_token)=)[^&#\s]*/gi, '$1[Filtered]')
}

function scrubDeep(value: unknown): unknown {
  if (typeof value === 'string') return scrubToken(value)
  if (Array.isArray(value)) return value.map(scrubDeep)
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) out[k] = scrubDeep(v)
    return out
  }
  return value
}

function tracePropagationTargets(): (string | RegExp)[] {
  const targets: (string | RegExp)[] = [/^\//, 'localhost']
  try {
    const base = apiBase()
    if (base) targets.push(new URL(base).origin)
  } catch {
    // ignore invalid base url
  }
  return targets
}

export function initSentry() {
  const dsn = siteConfig.analytics.sentryDsn
  if (!dsn) return

  Sentry.init({
    dsn,
    environment: APP_MODE,
    release: __BUILD_INFO__.commit || undefined,
    integrations: [
      Sentry.reactRouterBrowserTracingIntegration({
        useEffect,
        useLocation,
        useNavigationType,
        createRoutesFromChildren,
        matchRoutes,
      }),
    ],
    tracesSampleRate: siteConfig.analytics.sentryTracesSampleRate,
    tracePropagationTargets: tracePropagationTargets(),
    enableLogs: true,

    beforeBreadcrumb(crumb) {
      if (crumb.data) crumb.data = scrubDeep(crumb.data) as Record<string, unknown>
      if (typeof crumb.message === 'string') crumb.message = scrubToken(crumb.message)
      return crumb
    },
    beforeSend(event) {
      return scrubDeep(event) as typeof event
    },
    beforeSendTransaction(event) {
      return scrubDeep(event) as typeof event
    },
  })
}
