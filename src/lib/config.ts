import rawSiteConfig from '../../site.config.json'

export type GameId = 'mai2' | 'chu3' | 'ongeki' | 'wacca'

export interface SiteConfig {
  app: {
    name: string
    shortName: string
    title: string
    description: string
    favicon: string
    logoPath: string
    markPath: string
    defaultLocale: 'zh' | 'en' | 'ja'
    defaultTheme: 'light' | 'dark' | 'system'
  }
  api: {
    host: string
    oauthHost: string
    dataHost: string
    devProxyTarget: string
  }
  connection: {
    primary: string
    accel: string
    sampleKeychip: string
  }
  assets: {
    imageHost: string
    imageAuth: boolean
    imageCookieName?: string
    imageCookieDomain?: string
    imageCookiePath?: string
    imageCookieSameSite?: 'Lax' | 'Strict' | 'None'
    imageCookieSecure?: boolean
    imageCookieMaxAge?: number
    chu3Base: string
    on9Base: string
    mai2Base: string
  }
  auth: {
    turnstileSiteKey: string
  }
  community: {
    discord: string
    telegram: string
    qq: string
    github: string
  }
  analytics?: {
    umamiScriptUrl?: string
    umamiWebsiteId?: string
  }
  sentry?: {
    dsn?: string
    tracesSampleRate?: number
  }
  matching?: {
    chu3?: Array<{ id: string; ui: string; guide: string; matching: string; reflector: string }>
  }
  features: {
    sorutoSdx: boolean
    sdgbBridge: 'auto' | 'on' | 'off'
  }
}

type Env = Record<string, string | undefined>

function envStr(env: Env, ...keys: string[]): string | undefined {
  for (const k of keys) {
    const v = env[k]?.trim()
    if (v) return v
  }
  return undefined
}

function envBool(env: Env, ...keys: string[]): boolean | undefined {
  const v = envStr(env, ...keys)
  if (v === undefined) return undefined
  return ['1', 'true', 'on', 'yes'].includes(v.toLowerCase())
}

/**
 * The old frontend (IcyBlue17/blue-archive-net) was configured only through `VITE_*`
 * env vars. Deployments still set them, so every one of those names overrides the
 * matching `site.config.json` field here. Env wins; unset or blank keeps the file value.
 */
function applyEnv(base: SiteConfig, env: Env): SiteConfig {
  const c: SiteConfig = structuredClone(base)
  const set = <T>(v: T | undefined, apply: (v: T) => void) => {
    if (v !== undefined) apply(v)
  }
  set(envStr(env, 'VITE_APP_NAME'), (v) => {
    c.app.name = v
    c.app.title = v
    if (!base.app.shortName || base.app.shortName === base.app.name) c.app.shortName = v
  })
  set(envStr(env, 'VITE_AQUA_HOST'), (v) => (c.api.host = v))
  set(envStr(env, 'VITE_OAUTH_HOST'), (v) => (c.api.oauthHost = v))
  set(envStr(env, 'VITE_DATA_HOST'), (v) => (c.api.dataHost = v))
  set(envStr(env, 'VITE_DEV_PROXY_TARGET'), (v) => (c.api.devProxyTarget = v))
  set(envStr(env, 'VITE_AQUA_CONNECTION'), (v) => (c.connection.primary = v))
  set(envStr(env, 'VITE_AQUA_CONNECTION_ACCEL'), (v) => (c.connection.accel = v))
  set(envStr(env, 'VITE_IMAGE_HOST'), (v) => (c.assets.imageHost = v))
  set(envBool(env, 'VITE_IMAGE_AUTH', 'VITE_IMAGE_AUTHING'), (v) => (c.assets.imageAuth = v))
  set(envStr(env, 'VITE_IMAGE_COOKIE_NAME'), (v) => (c.assets.imageCookieName = v))
  set(envStr(env, 'VITE_IMAGE_COOKIE_DOMAIN'), (v) => (c.assets.imageCookieDomain = v))
  set(envStr(env, 'VITE_IMAGE_COOKIE_PATH'), (v) => (c.assets.imageCookiePath = v))
  set(envStr(env, 'VITE_IMAGE_COOKIE_SAMESITE'), (v) => {
    const l = v.toLowerCase()
    c.assets.imageCookieSameSite = l === 'strict' ? 'Strict' : l === 'lax' ? 'Lax' : 'None'
  })
  set(envBool(env, 'VITE_IMAGE_COOKIE_SECURE'), (v) => (c.assets.imageCookieSecure = v))
  set(envStr(env, 'VITE_IMAGE_COOKIE_MAX_AGE'), (v) => {
    const n = Number.parseInt(v, 10)
    if (Number.isFinite(n) && n > 0) c.assets.imageCookieMaxAge = n
  })
  set(envStr(env, 'VITE_CHU3_ASSET_BASE'), (v) => (c.assets.chu3Base = v))
  set(envStr(env, 'VITE_MAI2_ASSET_BASE'), (v) => (c.assets.mai2Base = v))
  set(envStr(env, 'VITE_ON9_ASSET_BASE'), (v) => (c.assets.on9Base = v))
  set(envStr(env, 'VITE_TURNSTILE_SITE_KEY'), (v) => (c.auth.turnstileSiteKey = v))
  set(envStr(env, 'VITE_DISCORD_INVITE'), (v) => (c.community.discord = v))
  set(envStr(env, 'VITE_TELEGRAM_INVITE'), (v) => (c.community.telegram = v))
  set(envStr(env, 'VITE_QQ_INVITE'), (v) => (c.community.qq = v))
  set(envStr(env, 'VITE_GITHUB_REPOSITORY'), (v) => (c.community.github = v))
  set(envStr(env, 'VITE_UMAMI_SCRIPT_URL'), (v) => (c.analytics = { ...c.analytics, umamiScriptUrl: v }))
  set(envStr(env, 'VITE_UMAMI_WEBSITE_ID'), (v) => (c.analytics = { ...c.analytics, umamiWebsiteId: v }))
  return c
}

export const siteConfig = applyEnv(rawSiteConfig as unknown as SiteConfig, import.meta.env as unknown as Env)

export const IS_MOCK_DEMO: boolean =
  import.meta.env.VITE_MOCK_DEMO === 'true' || import.meta.env.VITE_MOCK_DEMO === '1'

export const API_HOST: string = (
  siteConfig.api?.host?.trim() ||
  ''
).replace(/\/$/, '')

/**
 * Host for public static game data (`/d/{game}/00/all-music.json` etc.).
 * SorutoDX does not serve these files, so they come from `api.dataHost`
 * (AquaDX's public CDN by default) and fall back to the API host.
 */
export const DATA_HOST: string = (
  siteConfig.api?.dataHost?.trim() ||
  API_HOST
).replace(/\/$/, '')

/**
 * Where game art lives (jackets, nameplates, icons, characters …).
 * Same keys as the old frontend: the `VITE_*` env vars win over `site.config.json`.
 * Empty means "same origin as the frontend" (`/chara/...`, `/d/chu3/music/...`).
 */
export const ASSETS = {
  imageHost: (siteConfig.assets?.imageHost?.trim() || '').replace(/\/$/, ''),
  chu3Base: siteConfig.assets?.chu3Base?.trim() || '',
  mai2Base: siteConfig.assets?.mai2Base?.trim() || '',
  on9Base: siteConfig.assets?.on9Base?.trim() || '',
}

/** Cloudflare Turnstile site key from `auth.turnstileSiteKey`; empty means captcha is off. */
export const TURNSTILE_SITE_KEY: string =
  siteConfig.auth?.turnstileSiteKey?.trim() || ''

/** Default game server address shown in the setup guide. */
export function defaultServerHost(): string {
  const configured = siteConfig.connection?.primary?.trim()
  if (configured) return configured
  if (typeof window !== 'undefined') return window.location.hostname
  return ''
}

export const BUILD_INFO =
  typeof __BUILD_INFO__ !== 'undefined'
    ? __BUILD_INFO__
    : { commit: 'dev', builtAt: '', bunVersion: '' }

export interface GameMeta {
  id: GameId
  code: string
  name: string
  shortName: string
  accent: string
  ratingDivisor: number
  scoreLabel: string
}

export const GAMES: readonly GameMeta[] = [
  {
    id: 'mai2',
    code: 'SDEZ',
    name: 'maimai DX',
    shortName: 'mai2',
    accent: '#0ea5e9',
    ratingDivisor: 1,
    scoreLabel: '%',
  },
  {
    id: 'chu3',
    code: 'SDHD',
    name: 'CHUNITHM',
    shortName: 'chu3',
    accent: '#eab308',
    ratingDivisor: 100,
    scoreLabel: 'pts',
  },
  {
    id: 'ongeki',
    code: 'SDDT',
    name: 'O.N.G.E.K.I.',
    shortName: 'ongeki',
    accent: '#ec4899',
    ratingDivisor: 100,
    scoreLabel: 'pts',
  },
  {
    id: 'wacca',
    code: 'SDEY',
    name: 'WACCA',
    shortName: 'wacca',
    accent: '#8b5cf6',
    ratingDivisor: 1,
    scoreLabel: 'pts',
  },
] as const

export const GAME_MAP: Record<GameId, GameMeta> = Object.fromEntries(
  GAMES.map((g) => [g.id, g]),
) as Record<GameId, GameMeta>

export function isGameId(value: string | undefined): value is GameId {
  return value === 'mai2' || value === 'chu3' || value === 'ongeki' || value === 'wacca'
}
