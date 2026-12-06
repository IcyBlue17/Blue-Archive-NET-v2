/// <reference types="vite/client" />

declare const __BUILD_INFO__: {
  commit: string
  builtAt: string
  bunVersion: string
}

interface ImportMetaEnv {
  readonly VITE_MOCK_DEMO?: string
  readonly VITE_AQUA_HOST?: string
  readonly VITE_DEV_PROXY_TARGET?: string
  readonly VITE_DATA_HOST?: string
  readonly VITE_TURNSTILE_SITE_KEY?: string
  readonly VITE_IMAGE_HOST?: string
  readonly VITE_CHU3_ASSET_BASE?: string
  readonly VITE_MAI2_ASSET_BASE?: string
  readonly VITE_ON9_ASSET_BASE?: string
  readonly VITE_SENTRY_DSN?: string
  readonly VITE_SENTRY_TRACES_SAMPLE_RATE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
