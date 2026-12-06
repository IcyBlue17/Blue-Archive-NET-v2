import { siteConfig } from '@/lib/siteConfig'

const imgHost = siteConfig.assets.imageHost
const authOn = siteConfig.assets.imageAuth
const cookieName = siteConfig.assets.imageCookieName
const cookieDomain = siteConfig.assets.imageCookieDomain
const cookiePath = siteConfig.assets.imageCookiePath
const cookieSameSite = siteConfig.assets.imageCookieSameSite
const cookieSecure = siteConfig.assets.imageCookieSecure
const cookieMaxAge = siteConfig.assets.imageCookieMaxAge

export function imageCdnOn(): boolean {
  return !!imgHost
}

export function imageAuthOn(): boolean {
  return authOn && !!imgHost
}

export function imageCookieOn(): boolean {
  return imageAuthOn()
}

function host(raw: string): string {
  return raw.trim().toLowerCase().replace(/:\d+$/, '')
}

function imgHostUrl(): URL | null {
  if (!imgHost) return null
  try {
    return new URL(imgHost)
  } catch {
    return null
  }
}

function shouldBypass(url: URL): boolean {
  return url.pathname.startsWith('/api/') || url.pathname.startsWith('/uploads/') || url.pathname.startsWith('/d/')
}

export function imgUrl(raw?: string | null): string {
  const src = String(raw ?? '').trim()
  if (!src) return ''
  if (/^(data|blob|about):/i.test(src)) return src
  try {
    const base = imgHost || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost')
    const url = src.startsWith('/') ? new URL(src, `${base}/`) : new URL(src)
    if (shouldBypass(url)) return src
    if (imageCdnOn()) return new URL(`${url.pathname}${url.search}${url.hash}`, `${imgHost}/`).toString()
    return url.toString()
  } catch {
    return src
  }
}

export function imgUrlOnHost(raw?: string | null): string {
  const src = String(raw ?? '').trim()
  if (!src) return ''
  if (/^(data|blob|about):/i.test(src)) return src
  try {
    const base = imgHost || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost')
    const url = src.startsWith('/') ? new URL(src, `${base}/`) : new URL(src)
    if (imageCdnOn()) return new URL(`${url.pathname}${url.search}${url.hash}`, `${imgHost}/`).toString()
    return url.toString()
  } catch {
    return src
  }
}

export function imgCross(raw?: string | null): 'use-credentials' | undefined {
  if (!imageAuthOn()) return undefined
  const src = imgUrl(raw)
  if (!src) return undefined
  const hostUrl = imgHostUrl()
  if (!hostUrl) return undefined
  try {
    const base = typeof window !== 'undefined' ? window.location.origin : hostUrl.origin
    const url = src.startsWith('/') ? new URL(src, `${base}/`) : new URL(src)
    return host(url.host) === host(hostUrl.host) ? 'use-credentials' : undefined
  } catch {
    return undefined
  }
}

export function syncImgJwtCookie(token?: string | null) {
  if (!imageCookieOn()) return
  if (typeof document === 'undefined') return
  const bits = [`${cookieName}=${token ? encodeURIComponent(token) : ''}`, `Path=${cookiePath}`]
  bits.push(`SameSite=${cookieSameSite}`)
  bits.push(`Max-Age=${token ? cookieMaxAge : 0}`)
  if (cookieDomain) bits.push(`Domain=${cookieDomain}`)
  if (cookieSecure || cookieSameSite === 'None') bits.push('Secure')
  document.cookie = bits.join('; ')
}
