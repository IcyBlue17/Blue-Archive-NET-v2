import { useLocation, useNavigationType, createRoutesFromChildren, matchRoutes } from 'react-router-dom'
import * as Sentry from '@sentry/react'
import { API_HOST, BUILD_INFO, siteConfig } from '@/lib/config'

/**
 * The DSN is a public client identifier (it ships in the bundle), not a secret.
 * `site.config.json` holds the project default. Set `VITE_SENTRY_DSN` to point
 * at another project, or to an empty string to turn reporting off.
 */
function resolveDsn(): string {
  const fromEnv = import.meta.env.VITE_SENTRY_DSN
  if (fromEnv !== undefined) return fromEnv.trim()
  return siteConfig.sentry?.dsn?.trim() ?? ''
}

function sampleRate(raw: unknown, fallback: number): number {
  const n = Number.parseFloat(String(raw ?? ''))
  return Number.isFinite(n) && n >= 0 && n <= 1 ? n : fallback
}

/**
 * Almost every API call puts the auth token in the query string (`?token=…`).
 * Breadcrumbs, request URLs, and span descriptions would otherwise send that
 * token to Sentry. Every outbound string goes through this replacement.
 */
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

function scrub<T>(value: T): T {
  return scrubDeep(value) as T
}

/** Same-origin paths, localhost, and the configured API origin. Static CDNs are left alone so their CORS stays intact. */
function tracePropagationTargets(): (string | RegExp)[] {
  const targets: (string | RegExp)[] = [/^\//, 'localhost']
  if (API_HOST) {
    try {
      targets.push(new URL(API_HOST).origin)
    } catch {
      // An unparseable host just doesn't get trace headers.
    }
  }
  return targets
}

const dsn = resolveDsn()

if (dsn) {
  Sentry.init({
    dsn,
    environment: import.meta.env.MODE,
    release: BUILD_INFO.commit || undefined,
    integrations: [
      Sentry.reactRouterBrowserTracingIntegration({
        useLocation,
        useNavigationType,
        createRoutesFromChildren,
        matchRoutes,
      }),
    ],
    tracesSampleRate: sampleRate(
      import.meta.env.VITE_SENTRY_TRACES_SAMPLE_RATE,
      siteConfig.sentry?.tracesSampleRate ?? 1,
    ),
    tracePropagationTargets: tracePropagationTargets(),
    beforeBreadcrumb(crumb) {
      if (crumb.data) crumb.data = scrub(crumb.data)
      if (typeof crumb.message === 'string') crumb.message = scrubToken(crumb.message)
      return crumb
    },
    beforeSend(event) {
      return scrub(event)
    },
    beforeSendSpan(span) {
      return scrub(span)
    },
  })
}
