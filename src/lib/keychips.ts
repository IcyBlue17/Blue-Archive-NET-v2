import { apiSdx } from '@/api/client'
import type { Keychip } from '@/api/types'

/** Query key shared by every page that lists the signed-in user's keychips. */
export const MY_KEYCHIPS_KEY = ['settings', 'keychips'] as const

/** The signed-in user's keychips, in segatools form (`A63E-01234561337`). */
export async function fetchMyKeychips(): Promise<string[]> {
  const res = await apiSdx<{ items?: Keychip[] }>('/api/sdx/me/keychips')
  return (res?.items ?? []).map((k) => k.keychipId)
}

/** Adds a keychip; without an id the server generates one. Never removes others. */
export function addMyKeychip(keychipId?: string): Promise<Keychip> {
  return apiSdx<Keychip>('/api/sdx/me/keychips', {
    method: 'POST',
    body: keychipId ? { keychipId } : {},
  })
}

export function deleteMyKeychip(keychipId: string): Promise<void> {
  return apiSdx<void>(`/api/sdx/me/keychips/${encodeURIComponent(keychipId)}`, { method: 'DELETE' })
}
