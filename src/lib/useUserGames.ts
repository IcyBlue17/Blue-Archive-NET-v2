import { useQuery } from '@tanstack/react-query'
import { apiSdx } from '@/api/client'
import type { CardSummary } from '@/api/types'
import { useAuth } from '@/lib/auth'
import { playedGames } from '@/lib/games'

/** Per-game save summary of the signed-in user's card (`GET /api/sdx/me/games`). */
export function useUserGames() {
  const { user } = useAuth()
  const username = user?.username
  const query = useQuery({
    queryKey: ['home', 'user-games', username],
    queryFn: () => apiSdx<CardSummary>('/api/sdx/me/games'),
    enabled: Boolean(username),
    staleTime: 60_000,
  })
  return { ...query, played: playedGames(query.data) }
}
