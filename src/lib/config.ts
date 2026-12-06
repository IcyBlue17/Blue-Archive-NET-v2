import { siteConfig } from '@/lib/siteConfig'
import type { ChusanMatchingOption } from '@/lib/types'

export const APP_NAME = siteConfig.app.name
export const APP_SHORT_NAME = siteConfig.app.shortName
export const APP_TITLE = siteConfig.app.title

export const AQUA_HOST = siteConfig.api.host
export const OAUTH_HOST = siteConfig.api.oauthHost
export const DATA_HOST = siteConfig.api.dataHost

export function apiBase(): string {
  const h = AQUA_HOST.replace(/\/$/, '')
  if (h) return h
  if (typeof window !== 'undefined') return window.location.origin
  return ''
}

export function apiUrl(path: string): URL {
  const p = path.startsWith('/') ? path : `/${path}`
  return new URL(p, apiBase())
}

export function oauthApiOrigin(): string {
  const h = OAUTH_HOST.replace(/\/$/, '')
  if (h) return h
  return apiBase()
}

export const OAUTH_API_ORIGIN = oauthApiOrigin

export function dataUrl(path: string): URL {
  const p = path.startsWith('/') ? path : `/${path}`
  const base = DATA_HOST.replace(/\/$/, '')
  return new URL(p, base)
}

export const AQUA_CONNECTION = siteConfig.connection.primary
export const AQUA_CONNECTION_ACCEL = siteConfig.connection.accel
export const SAMPLE_KEYCHIP = siteConfig.connection.sampleKeychip
export const TURNSTILE_SITE_KEY = siteConfig.auth.turnstileSiteKey
export const DISCORD_INVITE = siteConfig.community.discord
export const TELEGRAM_INVITE = siteConfig.community.telegram
export const QQ_INVITE = siteConfig.community.qq
export const GITHUB_REPOSITORY = siteConfig.community.github

export const CHU3_MATCHINGS: ChusanMatchingOption[] = siteConfig.matching.chu3
