import { API_HOST, IS_MOCK_DEMO } from '@/lib/config'
import { mockDispatch } from '@/mock/router'
import { getMockState, MOCK_TOKEN } from '@/mock/state'

const TOKEN_STORAGE_KEY = 'banet-token'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null
  const stored = window.localStorage.getItem(TOKEN_STORAGE_KEY)
  if (stored) return stored
  if (IS_MOCK_DEMO) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, MOCK_TOKEN)
    return MOCK_TOKEN
  }
  return null
}

export function setStoredToken(token: string): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(TOKEN_STORAGE_KEY, token)
}

export function clearStoredToken(): void {
  if (typeof window === 'undefined') return
  window.localStorage.removeItem(TOKEN_STORAGE_KEY)
}

export type QueryParams = Record<string, string | number | boolean | undefined | null>

function buildUrl(path: string, query?: QueryParams, tokenInQuery?: string | null): string {
  const params = new URLSearchParams()
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') {
        params.set(k, String(v))
      }
    }
  }
  if (tokenInQuery) {
    params.set('token', tokenInQuery)
  }
  const qs = params.toString()
  const base = path.startsWith('http') ? path : `${API_HOST}${path}`
  return qs ? `${base}${base.includes('?') ? '&' : '?'}${qs}` : base
}

async function parseResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    let message = text || res.statusText || `HTTP ${res.status}`
    try {
      const parsed = JSON.parse(text) as { error?: string; message?: string }
      if (parsed.error) message = parsed.error
      else if (parsed.message) message = parsed.message
    } catch {
      // plain text error (AquaDX convention)
    }
    if (message.trim() === 'Invalid token') {
      clearStoredToken()
      if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
        window.location.assign('/login')
      }
    }
    throw new ApiError(res.status, message)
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
    const mockPath = url.startsWith(API_HOST) ? url.slice(API_HOST.length) : url
    return (await mockDispatch(method, mockPath, opts.formData ?? opts.body)) as T
  }

  const headers: Record<string, string> = {}
  if (opts.useBearer && token) headers['Authorization'] = `Bearer ${token}`
  let reqBody: BodyInit | undefined
  if (opts.formData) {
    reqBody = opts.formData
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
  body?: unknown
  noAuth?: boolean
  reason?: string
  confirmToken?: string
}

export async function apiSdx<T>(path: string, opts: ApiSdxOptions = {}): Promise<T> {
  const method = opts.method ?? 'GET'
  const token = opts.noAuth ? null : getToken()
  const url = buildUrl(path, opts.query)

  if (IS_MOCK_DEMO) {
    const mockPath = url.startsWith(API_HOST) ? url.slice(API_HOST.length) : url
    return (await mockDispatch(method, mockPath, opts.body)) as T
  }

  const headers: Record<string, string> = {}
  if (token) headers['Authorization'] = `Bearer ${token}`
  if (opts.reason) headers['X-SDX-Reason'] = opts.reason
  if (opts.confirmToken) headers['X-SDX-Confirm-Token'] = opts.confirmToken
  let reqBody: BodyInit | undefined
  if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    reqBody = JSON.stringify(opts.body)
  }

  const res = await fetch(url, { method, headers, body: reqBody })
  return parseResponse<T>(res)
}

export async function apiStatic<T>(path: string): Promise<T> {
  if (IS_MOCK_DEMO) {
    return (await mockDispatch('GET', path)) as T
  }
  const url = path.startsWith('http') ? path : `${API_HOST}${path}`
  const res = await fetch(url)
  return parseResponse<T>(res)
}

export function getPhotoUrl(fileName: string): string {
  if (IS_MOCK_DEMO) {
    const found = getMockState().mai2Photos.find((p) => p.fileName === fileName)
    return found?.dataUri ?? ''
  }
  const token = getToken() ?? ''
  return `${API_HOST}/api/v2/game/mai2/my-photo/${encodeURIComponent(fileName)}?token=${encodeURIComponent(token)}`
}

export function getPortraitUrl(version?: number): string {
  if (IS_MOCK_DEMO) {
    return getMockState().mai2Portrait.dataUri
  }
  const token = getToken() ?? ''
  const v = version ? `&v=${version}` : ''
  return `${API_HOST}/api/v2/game/mai2/my-portrait/image?token=${encodeURIComponent(token)}${v}`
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
  const url = buildUrl(path, undefined, token)
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    throw new ApiError(res.status, await res.text())
  }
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
