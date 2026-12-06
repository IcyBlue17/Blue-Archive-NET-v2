/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_OAUTH_HOST?: string
  readonly [key: string]: string | boolean | undefined
}

interface Window {
  __BANET_CONFIG__?: import('@/lib/siteConfig').PartialSiteConfig
}

declare const __BUILD_INFO__: {
  readonly commit: string
  readonly builtAt: string
  readonly bunVersion: string
}

declare module '~icons/*' {
  import type { ComponentType, SVGProps } from 'react'
  const Icon: ComponentType<SVGProps<SVGSVGElement>>
  export default Icon
}
