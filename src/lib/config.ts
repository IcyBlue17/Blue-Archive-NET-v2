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
    defaultLocale: 'zh' | 'en'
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
  features: {
    sorutoSdx: boolean
    sdgbBridge: 'auto' | 'on' | 'off'
  }
}

export const siteConfig = rawSiteConfig as unknown as SiteConfig

export const IS_MOCK_DEMO: boolean =
  import.meta.env.VITE_MOCK_DEMO === 'true' || import.meta.env.VITE_MOCK_DEMO === '1'

export const API_HOST: string = (
  import.meta.env.VITE_AQUA_HOST?.trim() ||
  siteConfig.api?.host?.trim() ||
  ''
).replace(/\/$/, '')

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
