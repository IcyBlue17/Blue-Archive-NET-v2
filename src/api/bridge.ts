import { ApiError, userGet, userPost } from '@/api/client'
import { siteConfig } from '@/lib/siteConfig'

export type SdgbStatus = {
  enabled: boolean
  ready: boolean
  localOnlyMusicAbove: number
  liveSessions: number
  socks: boolean
  maiEncoding: string
}

export type SdgbForward = {
  id: number
  api: string
  succeeded: boolean
  detail: string
  officialUserId: number
  createdAt: string
}

export function isBridgeMissingError(err: unknown): boolean {
  return err instanceof ApiError && (err.status === 404 || err.status === 405 || err.status === 501)
}

export async function sdgbQrLogin(qr: string) {
  return userPost('/api/v2/bridge/qr-login', {}, { json: { qr } }) as Promise<{ accessCode: string }>
}

export async function sdgbStatus(): Promise<SdgbStatus | null> {
  if (siteConfig.features.sdgbBridge === 'off') return null
  try {
    return (await userGet('/api/v2/bridge/status')) as SdgbStatus
  } catch (err) {
    if (siteConfig.features.sdgbBridge === 'auto' && isBridgeMissingError(err)) {
      return null
    }
    throw err
  }
}

export async function sdgbForwards(): Promise<SdgbForward[]> {
  if (siteConfig.features.sdgbBridge === 'off') return []
  try {
    return (await userGet('/api/v2/bridge/forwards')) as SdgbForward[]
  } catch (err) {
    if (siteConfig.features.sdgbBridge === 'auto' && isBridgeMissingError(err)) {
      return []
    }
    throw err
  }
}
