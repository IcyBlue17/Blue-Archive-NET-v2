import { userGet, userPost } from '@/api/client'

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

export async function sdgbQrLogin(qr: string) {
  return userPost('/api/v2/bridge/qr-login', {}, { json: { qr } }) as Promise<{ accessCode: string }>
}

export async function sdgbStatus() {
  return userGet('/api/v2/bridge/status') as Promise<SdgbStatus>
}

export async function sdgbForwards() {
  return userGet('/api/v2/bridge/forwards') as Promise<SdgbForward[]>
}
