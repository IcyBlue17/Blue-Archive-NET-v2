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
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
