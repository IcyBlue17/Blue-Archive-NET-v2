import { useQuery } from '@tanstack/react-query'
import { apiV2 } from '@/api/client'
import type { CardSummary } from '@/api/types'
import { useAuth } from '@/lib/auth'
import { playedGames } from '@/lib/games'

/** Per-game save summary of the signed-in user's card (`/api/v2/card/user-games`). */
export function useUserGames() {
  const { user } = useAuth()
  const username = user?.username
  const query = useQuery({
    queryKey: ['home', 'user-games', username],
    queryFn: () => apiV2<CardSummary>('/api/v2/card/user-games', { query: { username } }),
    enabled: Boolean(username),
    staleTime: 60_000,
  })
  return { ...query, played: playedGames(query.data) }
}
