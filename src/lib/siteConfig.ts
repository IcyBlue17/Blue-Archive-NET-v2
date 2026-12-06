import rawJsonConfig from '../../site.config.json'
import type { ChusanMatchingOption } from '@/lib/types'

export type LocaleCode = 'zh' | 'en'
export type ThemePreference = 'system' | 'light' | 'dark'
export type SameSiteMode = 'None' | 'Lax' | 'Strict'
export type SdgbBridgeFeatureMode = 'auto' | 'on' | 'off'

export type SiteConfig = {
  app: {
    name: string
    shortName: string
    title: string
    description: string
    favicon: string
    logoPath: string
    markPath: string
    defaultLocale: LocaleCode
    defaultTheme: ThemePreference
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
    imageCookieName: string
    imageCookieDomain: string
    imageCookiePath: string
    imageCookieSameSite: SameSiteMode
    imageCookieSecure: boolean
    imageCookieMaxAge: number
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
  analytics: {
    sentryDsn: string
    sentryTracesSampleRate: number
    umamiScriptUrl: string
    umamiWebsiteId: string
    vercelAnalytics: boolean
  }
  matching: {
    chu3: ChusanMatchingOption[]
  }
  features: {
    sorutoSdx: boolean
    sdgbBridge: SdgbBridgeFeatureMode
  }
}

export type PartialSiteConfig = {
  [K in keyof SiteConfig]?: Partial<SiteConfig[K]>
}

const CODE_DEFAULTS: SiteConfig = {
  app: {
    name: 'Blue Archive NET',
    shortName: 'BANET',
    title: 'Blue Archive NET',
    description: 'SorutoDX Arcade Network Portal',
    favicon: 'https://cdn.icyblue.ink/favicon.png',
    logoPath: '/blue-archive-logo.png',
    markPath: '/favicon.png',
    defaultLocale: 'zh',
    defaultTheme: 'system',
  },
  api: {
    host: '',
    oauthHost: '',
    dataHost: 'https://aquadx.net',
    devProxyTarget: 'http://127.0.0.1:8080',
  },
  connection: {
    primary: '',
    accel: '',
    sampleKeychip: 'A39E-01R94432534',
  },
  assets: {
    imageHost: '',
    imageAuth: false,
    imageCookieName: 'aqua_jwt',
    imageCookieDomain: '',
    imageCookiePath: '/',
    imageCookieSameSite: 'None',
    imageCookieSecure: true,
    imageCookieMaxAge: 7 * 86400,
    chu3Base: '',
    on9Base: '',
    mai2Base: '',
  },
  auth: {
    turnstileSiteKey: '',
  },
  community: {
    discord: '',
    telegram: '',
    qq: '',
    github: '',
  },
  analytics: {
    sentryDsn: '',
    sentryTracesSampleRate: 1.0,
    umamiScriptUrl: '',
    umamiWebsiteId: '',
    vercelAnalytics: false,
  },
  matching: {
    chu3: [
      {
        id: 'yukiotoko',
        ui: 'https://yukiotoko.metatable.sh/',
        guide: 'https://github.com/MewoLab/AquaDX/blob/v1-dev/docs/chu3-national-matching.md',
        matching: 'http://yukiotoko.chara.lol:9004/',
        reflector: 'http://yukiotoko.chara.lol:50201/',
      },
      {
        id: 'linguo',
        ui: 'https://chu3-match.sega.ink/rooms',
        guide: 'https://performai.evilleaker.com/manual/games/chunithm/national_battle/',
        matching: 'https://chu3-match.sega.ink/',
        reflector: 'http://reflector.naominet.live:18080/',
      },
    ],
  },
  features: {
    sorutoSdx: true,
    sdgbBridge: 'auto',
  },
}

function strVal(v: unknown, fallback = ''): string {
  if (typeof v === 'string') return v.trim()
  if (typeof v === 'number' || typeof v === 'boolean') return String(v).trim()
  return fallback
}

function boolVal(v: unknown, fallback: boolean): boolean {
  if (typeof v === 'boolean') return v
  if (typeof v !== 'string') return fallback
  const s = v.trim().toLowerCase()
  if (s === '1' || s === 'true' || s === 'on' || s === 'yes') return true
  if (s === '0' || s === 'false' || s === 'off' || s === 'no') return false
  return fallback
}

function numVal(v: unknown, fallback: number, min = -Infinity, max = Infinity): number {
  const n = typeof v === 'number' ? v : Number.parseFloat(String(v ?? ''))
  if (!Number.isFinite(n) || n < min || n > max) return fallback
  return n
}

function sameSiteVal(v: unknown, fallback: SameSiteMode): SameSiteMode {
  const s = strVal(v).toLowerCase()
  if (s === 'strict') return 'Strict'
  if (s === 'lax') return 'Lax'
  if (s === 'none') return 'None'
  return fallback
}

function mergePartial(base: SiteConfig, ...layers: (PartialSiteConfig | undefined)[]): SiteConfig {
  const out: SiteConfig = {
    app: { ...base.app },
    api: { ...base.api },
    connection: { ...base.connection },
    assets: { ...base.assets },
    auth: { ...base.auth },
    community: { ...base.community },
    analytics: { ...base.analytics },
    matching: { chu3: [...base.matching.chu3] },
    features: { ...base.features },
  }

  for (const layer of layers) {
    if (!layer) continue
    if (layer.app) Object.assign(out.app, layer.app)
    if (layer.api) Object.assign(out.api, layer.api)
    if (layer.connection) Object.assign(out.connection, layer.connection)
    if (layer.assets) Object.assign(out.assets, layer.assets)
    if (layer.auth) Object.assign(out.auth, layer.auth)
    if (layer.community) Object.assign(out.community, layer.community)
    if (layer.analytics) Object.assign(out.analytics, layer.analytics)
    if (layer.matching?.chu3 && Array.isArray(layer.matching.chu3)) {
      out.matching.chu3 = layer.matching.chu3
    }
    if (layer.features) Object.assign(out.features, layer.features)
  }

  return out
}

function envOverrides(): PartialSiteConfig {
  const env = import.meta.env as Record<string, unknown>
  const pick = (key: string): string | undefined => {
    const val = env[key]
    return typeof val === 'string' && val.trim() !== '' ? val.trim() : undefined
  }
  const has = (key: string): boolean => typeof env[key] === 'string' && String(env[key]).trim() !== ''

  const out: PartialSiteConfig = {}

  if (has('VITE_APP_NAME')) {
    out.app = { name: pick('VITE_APP_NAME') }
  }
  if (has('VITE_AQUA_HOST') || has('VITE_OAUTH_HOST') || has('VITE_DATA_HOST')) {
    out.api = {
      ...(has('VITE_AQUA_HOST') ? { host: pick('VITE_AQUA_HOST') } : {}),
      ...(has('VITE_OAUTH_HOST') ? { oauthHost: pick('VITE_OAUTH_HOST') } : {}),
      ...(has('VITE_DATA_HOST') ? { dataHost: pick('VITE_DATA_HOST') } : {}),
    }
  }
  if (has('VITE_AQUA_CONNECTION') || has('VITE_AQUA_CONNECTION_ACCEL')) {
    out.connection = {
      ...(has('VITE_AQUA_CONNECTION') ? { primary: pick('VITE_AQUA_CONNECTION') } : {}),
      ...(has('VITE_AQUA_CONNECTION_ACCEL') ? { accel: pick('VITE_AQUA_CONNECTION_ACCEL') } : {}),
    }
  }
  if (
    has('VITE_IMAGE_HOST') ||
    has('VITE_IMAGE_AUTH') ||
    has('VITE_IMAGE_AUTHING') ||
    has('VITE_IMAGE_COOKIE_NAME') ||
    has('VITE_IMAGE_COOKIE_DOMAIN') ||
    has('VITE_IMAGE_COOKIE_PATH') ||
    has('VITE_IMAGE_COOKIE_SAMESITE') ||
    has('VITE_IMAGE_COOKIE_SECURE') ||
    has('VITE_IMAGE_COOKIE_MAX_AGE') ||
    has('VITE_CHU3_ASSET_BASE') ||
    has('VITE_ON9_ASSET_BASE') ||
    has('VITE_MAI2_ASSET_BASE')
  ) {
    const authRaw = env.VITE_IMAGE_AUTH ?? env.VITE_IMAGE_AUTHING
    out.assets = {
      ...(has('VITE_IMAGE_HOST') ? { imageHost: pick('VITE_IMAGE_HOST') } : {}),
      ...(authRaw !== undefined && String(authRaw).trim() !== ''
        ? { imageAuth: boolVal(authRaw, false) }
        : {}),
      ...(has('VITE_IMAGE_COOKIE_NAME') ? { imageCookieName: pick('VITE_IMAGE_COOKIE_NAME') } : {}),
      ...(has('VITE_IMAGE_COOKIE_DOMAIN') ? { imageCookieDomain: pick('VITE_IMAGE_COOKIE_DOMAIN') } : {}),
      ...(has('VITE_IMAGE_COOKIE_PATH') ? { imageCookiePath: pick('VITE_IMAGE_COOKIE_PATH') } : {}),
      ...(has('VITE_IMAGE_COOKIE_SAMESITE')
        ? { imageCookieSameSite: sameSiteVal(env.VITE_IMAGE_COOKIE_SAMESITE, 'None') }
        : {}),
      ...(has('VITE_IMAGE_COOKIE_SECURE')
        ? { imageCookieSecure: boolVal(env.VITE_IMAGE_COOKIE_SECURE, true) }
        : {}),
      ...(has('VITE_IMAGE_COOKIE_MAX_AGE')
        ? { imageCookieMaxAge: Math.floor(numVal(env.VITE_IMAGE_COOKIE_MAX_AGE, 7 * 86400, 1)) }
        : {}),
      ...(has('VITE_CHU3_ASSET_BASE') ? { chu3Base: pick('VITE_CHU3_ASSET_BASE') } : {}),
      ...(has('VITE_ON9_ASSET_BASE') ? { on9Base: pick('VITE_ON9_ASSET_BASE') } : {}),
      ...(has('VITE_MAI2_ASSET_BASE') ? { mai2Base: pick('VITE_MAI2_ASSET_BASE') } : {}),
    }
  }
  if (has('VITE_TURNSTILE_SITE_KEY')) {
    out.auth = { turnstileSiteKey: pick('VITE_TURNSTILE_SITE_KEY') }
  }
  if (
    has('VITE_DISCORD_INVITE') ||
    has('VITE_TELEGRAM_INVITE') ||
    has('VITE_QQ_INVITE') ||
    has('VITE_GITHUB_REPOSITORY')
  ) {
    out.community = {
      ...(has('VITE_DISCORD_INVITE') ? { discord: pick('VITE_DISCORD_INVITE') } : {}),
      ...(has('VITE_TELEGRAM_INVITE') ? { telegram: pick('VITE_TELEGRAM_INVITE') } : {}),
      ...(has('VITE_QQ_INVITE') ? { qq: pick('VITE_QQ_INVITE') } : {}),
      ...(has('VITE_GITHUB_REPOSITORY') ? { github: pick('VITE_GITHUB_REPOSITORY') } : {}),
    }
  }
  if (has('VITE_SENTRY_DSN') || has('VITE_SENTRY_TRACES_SAMPLE_RATE')) {
    out.analytics = {
      ...(has('VITE_SENTRY_DSN') ? { sentryDsn: pick('VITE_SENTRY_DSN') } : {}),
      ...(has('VITE_SENTRY_TRACES_SAMPLE_RATE')
        ? { sentryTracesSampleRate: numVal(env.VITE_SENTRY_TRACES_SAMPLE_RATE, 1.0, 0, 1) }
        : {}),
    }
  }
  return out
}

function normalizeSiteConfig(cfg: SiteConfig): SiteConfig {
  const defaultLoc = cfg.app.defaultLocale === 'en' ? 'en' : 'zh'
  const defaultTheme =
    cfg.app.defaultTheme === 'light' || cfg.app.defaultTheme === 'dark' ? cfg.app.defaultTheme : 'system'
  const bridgeMode =
    cfg.features.sdgbBridge === 'on' || cfg.features.sdgbBridge === 'off' ? cfg.features.sdgbBridge : 'auto'

  return {
    app: {
      name: strVal(cfg.app.name, CODE_DEFAULTS.app.name) || CODE_DEFAULTS.app.name,
      shortName: strVal(cfg.app.shortName, CODE_DEFAULTS.app.shortName) || CODE_DEFAULTS.app.shortName,
      title: strVal(cfg.app.title, CODE_DEFAULTS.app.title) || CODE_DEFAULTS.app.title,
      description: strVal(cfg.app.description, CODE_DEFAULTS.app.description),
      favicon: strVal(cfg.app.favicon, CODE_DEFAULTS.app.favicon),
      logoPath: strVal(cfg.app.logoPath, CODE_DEFAULTS.app.logoPath) || '/blue-archive-logo.png',
      markPath: strVal(cfg.app.markPath, CODE_DEFAULTS.app.markPath) || '/favicon.png',
      defaultLocale: defaultLoc,
      defaultTheme,
    },
    api: {
      host: strVal(cfg.api.host).replace(/\/+$/, ''),
      oauthHost: strVal(cfg.api.oauthHost).replace(/\/+$/, ''),
      dataHost: (strVal(cfg.api.dataHost, CODE_DEFAULTS.api.dataHost) || CODE_DEFAULTS.api.dataHost).replace(
        /\/+$/,
        '',
      ),
      devProxyTarget: strVal(cfg.api.devProxyTarget, CODE_DEFAULTS.api.devProxyTarget).replace(/\/+$/, ''),
    },
    connection: {
      primary: strVal(cfg.connection.primary),
      accel: strVal(cfg.connection.accel),
      sampleKeychip: strVal(cfg.connection.sampleKeychip, CODE_DEFAULTS.connection.sampleKeychip),
    },
    assets: {
      imageHost: strVal(cfg.assets.imageHost).replace(/\/+$/, ''),
      imageAuth: boolVal(cfg.assets.imageAuth, false),
      imageCookieName: strVal(cfg.assets.imageCookieName, 'aqua_jwt') || 'aqua_jwt',
      imageCookieDomain: strVal(cfg.assets.imageCookieDomain),
      imageCookiePath: strVal(cfg.assets.imageCookiePath, '/') || '/',
      imageCookieSameSite: sameSiteVal(cfg.assets.imageCookieSameSite, 'None'),
      imageCookieSecure: boolVal(cfg.assets.imageCookieSecure, true),
      imageCookieMaxAge: Math.floor(numVal(cfg.assets.imageCookieMaxAge, 7 * 86400, 1)),
      chu3Base: strVal(cfg.assets.chu3Base),
      on9Base: strVal(cfg.assets.on9Base),
      mai2Base: strVal(cfg.assets.mai2Base),
    },
    auth: {
      turnstileSiteKey: strVal(cfg.auth.turnstileSiteKey),
    },
    community: {
      discord: strVal(cfg.community.discord),
      telegram: strVal(cfg.community.telegram),
      qq: strVal(cfg.community.qq),
      github: strVal(cfg.community.github),
    },
    analytics: {
      sentryDsn: strVal(cfg.analytics.sentryDsn),
      sentryTracesSampleRate: numVal(cfg.analytics.sentryTracesSampleRate, 1.0, 0, 1),
      umamiScriptUrl: strVal(cfg.analytics.umamiScriptUrl),
      umamiWebsiteId: strVal(cfg.analytics.umamiWebsiteId),
      vercelAnalytics: boolVal(cfg.analytics.vercelAnalytics, false),
    },
    matching: {
      chu3: Array.isArray(cfg.matching.chu3) ? cfg.matching.chu3 : CODE_DEFAULTS.matching.chu3,
    },
    features: {
      sorutoSdx: boolVal(cfg.features.sorutoSdx, true),
      sdgbBridge: bridgeMode,
    },
  }
}

const runtimeOverride = typeof window !== 'undefined' ? window.__BANET_CONFIG__ : undefined

export const APP_MODE = strVal(import.meta.env.MODE, 'production')

export const siteConfig: SiteConfig = normalizeSiteConfig(
  mergePartial(
    CODE_DEFAULTS,
    rawJsonConfig as PartialSiteConfig,
    envOverrides(),
    runtimeOverride,
  ),
)
