import { API_HOST, ASSETS, DATA_HOST, IS_MOCK_DEMO, siteConfig } from '@/lib/config'
import { getMockBridge } from '@/mock/bridge'
import { translateServerError } from '@/lib/errors'

const TOKEN_STORAGE_KEY = 'banet-token'

export class ApiError extends Error {
  status: number
  /** Untranslated server message, kept for logic that matches on it. */
  raw: string
  /** Stable machine code from `/api/sdx` errors (`{ code, message }`), '' when absent. */
  code: string
  constructor(status: number, message: string, raw?: string, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.raw = raw ?? message
    this.code = code ?? ''
  }
}

function logoutOnInvalidToken(): void {
  clearStoredToken()
  if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
    window.location.assign('/login')
  }
}

function mock() {
  const m = getMockBridge()
  if (!m) throw new Error('Demo mode is enabled but the mock backend was not installed')
  return m
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null
  const stored = window.localStorage.getItem(TOKEN_STORAGE_KEY)
  if (stored) return stored
  if (IS_MOCK_DEMO) {
    const token = mock().token
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token)
    return token
  }
  return null
}

export function setStoredToken(token: string): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(TOKEN_STORAGE_KEY, token)
  syncImageCookie(token)
}

export function clearStoredToken(): void {
  if (typeof window === 'undefined') return
  window.localStorage.removeItem(TOKEN_STORAGE_KEY)
  syncImageCookie(null)
}

/**
 * When `assets.imageAuth` is on, the image host checks a cookie instead of a
 * query token (an <img> cannot send headers). Keep that cookie in step with the
 * stored token.
 */
export function syncImageCookie(token: string | null): void {
  const a = siteConfig.assets
  if (typeof document === 'undefined' || !a?.imageAuth) return
  const name = a.imageCookieName || 'aqua_jwt'
  const parts = [`${name}=${token ? encodeURIComponent(token) : ''}`, `Path=${a.imageCookiePath || '/'}`]
  if (a.imageCookieDomain) parts.push(`Domain=${a.imageCookieDomain}`)
  parts.push(`SameSite=${a.imageCookieSameSite || 'Lax'}`)
  if (a.imageCookieSecure !== false || a.imageCookieSameSite === 'None') parts.push('Secure')
  parts.push(`Max-Age=${token ? (a.imageCookieMaxAge ?? 604800) : 0}`)
  document.cookie = parts.join('; ')
}

export type QueryParams = Record<string, string | number | boolean | undefined | null>

function toSearchParams(values?: QueryParams, keepEmpty = false): URLSearchParams {
  const params = new URLSearchParams()
  if (values) {
    for (const [k, v] of Object.entries(values)) {
      // Form bodies keep '' so a setting can be cleared (e.g. value=); query strings drop it.
      if (v !== undefined && v !== null && (keepEmpty || v !== '')) params.set(k, String(v))
    }
  }
  return params
}

function buildUrl(path: string, query?: QueryParams, tokenInQuery?: string | null, host = API_HOST, keepEmpty = false): string {
  const params = toSearchParams(query, keepEmpty)
  if (tokenInQuery) params.set('token', tokenInQuery)
  const qs = params.toString()
  const base = path.startsWith('http') ? path : `${host}${path}`
  return qs ? `${base}${base.includes('?') ? '&' : '?'}${qs}` : base
}

function stripHost(url: string, host = API_HOST): string {
  return host && url.startsWith(host) ? url.slice(host.length) : url
}

async function parseResponse<T>(res: Response, hadToken = true): Promise<T> {
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    let message = text || res.statusText || `HTTP ${res.status}`
    let code = ''
    try {
      // /api/sdx: { code, message }. Older routes: { error } or plain text.
      const parsed = JSON.parse(text) as { code?: string; error?: string; message?: string }
      if (typeof parsed.code === 'string') code = parsed.code
      if (parsed.message) message = parsed.message
      else if (parsed.error) message = parsed.error
    } catch {
      // plain text error
    }
    message = message.trim()
    // /api/sdx answers 401 only for a missing or invalid token.
    if (code === 'unauthorized' || (res.status === 401 && hadToken) || message === 'Invalid token') {
      if (hadToken) logoutOnInvalidToken()
    }
    throw new ApiError(res.status, translateServerError(message), message, code)
  }
  if (res.status === 204) return undefined as T
  const ct = res.headers.get('content-type') || ''
  if (ct.includes('application/json')) {
    return (await res.json()) as T
  }
  const text = await res.text()
  if (!text) return undefined as T
  try {
    return JSON.parse(text) as T
  } catch {
    return text as unknown as T
  }
}

export interface ApiV2Options {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  query?: QueryParams
  /**
   * Fields sent as an `application/x-www-form-urlencoded` body instead of the
   * query string. Use it for anything sensitive (passwords, emails, reset
   * tokens) so it never lands in access logs. AquaDX and SorutoDX read
   * `@RequestParam` from the query and the form body alike.
   */
  form?: QueryParams
  body?: unknown
  formData?: FormData
  noAuth?: boolean
  useBearer?: boolean
}

export async function apiV2<T>(path: string, opts: ApiV2Options = {}): Promise<T> {
  const method = opts.method ?? 'POST'
  const token = opts.noAuth ? null : getToken()
  const url = buildUrl(path, opts.query, opts.useBearer ? null : token)

  if (IS_MOCK_DEMO) {
    // The mock router reads every parameter from the query string.
    const mockUrl = opts.form ? buildUrl(stripHost(url), opts.form, undefined, API_HOST, true) : stripHost(url)
    return (await mock().dispatch(method, mockUrl, opts.formData ?? opts.body)) as T
  }

  const headers: Record<string, string> = {}
  if (opts.useBearer && token) headers['Authorization'] = `Bearer ${token}`
  let reqBody: BodyInit | undefined
  if (opts.formData) {
    reqBody = opts.formData
  } else if (opts.form) {
    headers['Content-Type'] = 'application/x-www-form-urlencoded;charset=UTF-8'
    reqBody = toSearchParams(opts.form, true)
  } else if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    reqBody = JSON.stringify(opts.body)
  }

  const res = await fetch(url, { method, headers, body: reqBody })
  return parseResponse<T>(res)
}

export async function apiV2Admin<T>(path: string, opts: ApiV2Options = {}): Promise<T> {
  return apiV2<T>(path, { method: 'GET', ...opts })
}

export interface ApiSdxOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  query?: QueryParams
  /** JSON body. */
  body?: unknown
  /** multipart/form-data body (file uploads). Takes precedence over `body`. */
  formData?: FormData
  noAuth?: boolean
  reason?: string
  confirmToken?: string
  signal?: AbortSignal
}

/**
 * The SorutoDX web API (`/api/sdx/*`, contract in SorutoDX `docs/api/README.md`):
 * Bearer auth, JSON bodies, `{ code, message }` errors, 204 for empty results.
 */
export async function apiSdx<T>(path: string, opts: ApiSdxOptions = {}): Promise<T> {
  const method = opts.method ?? 'GET'
  const token = opts.noAuth ? null : getToken()
  const url = buildUrl(path, opts.query)

  if (IS_MOCK_DEMO) {
    return (await mock().dispatch(method, stripHost(url), opts.formData ?? opts.body)) as T
  }

  const headers: Record<string, string> = {}
  if (token) headers['Authorization'] = `Bearer ${token}`
  if (opts.reason) headers['X-SDX-Reason'] = opts.reason
  if (opts.confirmToken) headers['X-SDX-Confirm-Token'] = opts.confirmToken
  let reqBody: BodyInit | undefined
  if (opts.formData) {
    reqBody = opts.formData
  } else if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    reqBody = JSON.stringify(opts.body)
  }

  const res = await fetch(url, { method, headers, body: reqBody, signal: opts.signal })
  return parseResponse<T>(res, Boolean(token))
}

/**
 * Public static files. `/d/{game}/...` (music and item catalogs) come from
 * `api.dataHost` because SorutoDX does not serve them; everything else from
 * the API host.
 */
/** AquaDX's public game data, the old frontend's last resort for `/d/**`. */
const PUBLIC_DATA_HOST = 'https://aquadx.net'

function joinBase(base: string, rel: string): string {
  const b = base.trim()
  const r = rel.replace(/^\/+/, '')
  if (!b) return `/${r}`
  if (/^https?:\/\//i.test(b)) return `${b.replace(/\/+$/, '')}/${r}`
  const path = `/${b.replace(/^\/+|\/+$/g, '')}/${r}`
  const img = ASSETS.imageHost.replace(/\/+$/, '')
  return img ? `${img}${path}` : path
}

/**
 * Where a `/d/{game}/...` file can come from, best first. Same order as the old
 * frontend: chu3 / mai2 read their own asset base (VITE_CHU3_ASSET_BASE /
 * VITE_MAI2_ASSET_BASE, under VITE_IMAGE_HOST when relative), then the data host,
 * then aquadx.net.
 */
export function staticDataUrls(path: string): string[] {
  const m = /^\/d\/(chu3|mai2|ongeki|wacca)\//.exec(path)
  const urls: string[] = []
  if (m && (m[1] === 'chu3' || m[1] === 'mai2')) {
    const base = m[1] === 'chu3' ? ASSETS.chu3Base : ASSETS.mai2Base
    if (base || ASSETS.imageHost) urls.push(joinBase(base, path))
  }
  urls.push(`${DATA_HOST}${path}`)
  urls.push(`${PUBLIC_DATA_HOST}${path}`)
  return [...new Set(urls)]
}

export async function apiStatic<T>(path: string): Promise<T> {
  if (IS_MOCK_DEMO) {
    return (await mock().dispatch('GET', path)) as T
  }
  if (path.startsWith('http')) return parseResponse<T>(await fetch(path), false)
  // Asset-pack JSON (a relative asset base with no image host) lives on the frontend's own origin.
  if (!path.startsWith('/d/')) return parseResponse<T>(await fetch(path), false)
  let lastErr: unknown = null
  for (const url of staticDataUrls(path)) {
    try {
      const res = await fetch(url)
      // A host without the file often answers with the SPA's index.html (200); skip it.
      if (!res.ok || !(res.headers.get('content-type') || '').includes('json')) {
        lastErr = new ApiError(res.status || 404, `${url}: ${res.status}`)
        continue
      }
      return (await res.json()) as T
    } catch (err) {
      lastErr = err
    }
  }
  throw lastErr ?? new ApiError(404, `Not found: ${path}`)
}

export function getPhotoUrl(fileName: string): string {
  if (IS_MOCK_DEMO) return mock().photoUrl(fileName)
  const token = getToken() ?? ''
  return `${API_HOST}/api/v2/game/mai2/my-photo/${encodeURIComponent(fileName)}?token=${encodeURIComponent(token)}`
}

export function getPortraitUrl(version?: number): string {
  if (IS_MOCK_DEMO) return mock().portraitUrl()
  const token = getToken() ?? ''
  const v = version ? `&v=${version}` : ''
  return `${API_HOST}/api/v2/game/mai2/my-portrait/image?token=${encodeURIComponent(token)}${v}`
}

/**
 * Resolve `aqua_net_user.profile_picture` (stored as a filename like `1.jpg`,
 * a `/uploads/...` path, or an absolute URL / data URI) into a loadable `<img src>`.
 */
export function resolvePortraitUrl(profilePicture?: string | null): string | null {
  const raw = profilePicture?.trim()
  if (!raw) return null
  // Demo fixtures fill every user with a generated monogram. That is not an
  // uploaded portrait; the account falls through to the game-character default.
  if (IS_MOCK_DEMO && raw.startsWith('data:image/svg+xml')) return null
  if (/^(https?:|data:|blob:)/i.test(raw)) return raw
  if (IS_MOCK_DEMO) return null
  if (raw.startsWith('/')) return `${API_HOST}${raw}`
  if (raw.startsWith('uploads/')) return `${API_HOST}/${raw}`
  return `${API_HOST}/uploads/net/portrait/${encodeURIComponent(raw)}`
}

export async function apiStreamNDJSON<T>(
  path: string,
  body: unknown,
  onMessage: (msg: T) => void,
): Promise<void> {
  if (IS_MOCK_DEMO) {
    const steps = [
      { type: 'status', message: 'Connecting to remote ALL.Net server...' },
      { type: 'status', message: 'Fetching user profile and playlogs...' },
      { type: 'progress', message: 'Pulled 42 music records.' },
      { type: 'done', message: 'Transfer pull complete.' },
    ]
    for (const step of steps) {
      await new Promise((r) => setTimeout(r, 250))
      onMessage(step as unknown as T)
    }
    return
  }

  const token = getToken()
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (token) headers['Authorization'] = `Bearer ${token}`
  const res = await fetch(buildUrl(path), {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  })
  // Errors before the stream starts are `/api/sdx` `{ code, message }`.
  if (!res.ok) await parseResponse<never>(res, Boolean(token))
  const reader = res.body?.getReader()
  if (!reader) return
  const decoder = new TextDecoder()
  let buffer = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed) continue
      try {
        onMessage(JSON.parse(trimmed) as T)
      } catch {
        onMessage({ type: 'log', message: trimmed } as unknown as T)
      }
    }
  }
}
