import { apiUrl } from '@/lib/config'
import { imgUrl } from '@/lib/imgSign'
import { readToken } from '@/hooks/useAuth'

export function portraitImageUrl(updatedAtMs: number): string {
  const u = apiUrl('/api/v2/game/mai2/my-portrait/image')
  const token = readToken()
  if (token) u.searchParams.set('token', token)
  // Bust the cache so a re-upload actually shows the new image.
  if (updatedAtMs) u.searchParams.set('v', String(updatedAtMs))
  return imgUrl(u.toString())
}

