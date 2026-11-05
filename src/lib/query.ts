import { QueryClient } from '@tanstack/react-query'
import type { GameName } from '@/lib/types'

const MINUTE = 60 * 1000

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10 * MINUTE,
      gcTime: 30 * MINUTE,
      refetchOnMount: false,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      retry: 1,
    },
    mutations: {
      retry: 0,
    },
  },
})

export const qk = {
  oauthProviders: ['oauth-providers'] as const,
  oauthLinked: ['oauth-linked'] as const,
  passkeys: ['passkeys'] as const,
  me: ['me'] as const,
  adminStatus: ['admin-status'] as const,
  settings: ['settings'] as const,
  botBinding: ['bot-binding'] as const,
  homeSummary: (username: string) => ['home-summary', username] as const,
  homeChu3Box: (username: string) => ['home-chu3-box', username] as const,
  homeOn9Box: (username: string) => ['home-on9-box', username] as const,
  chu3Rivals: ['chu3-rivals'] as const,
  chu3Favorites: ['chu3-favorites'] as const,
  chu3FavoriteCharas: ['chu3-favorite-charas'] as const,
  ongekiRivals: ['ongeki-rivals'] as const,
  chu3Team: ['chu3-team'] as const,
  chu3TeamDetailBase: ['chu3-team-detail'] as const,
  chu3TeamDetail: (teamId: number | 'me' = 'me') => ['chu3-team-detail', teamId] as const,
  chu3TeamRanking: (limit: number) => ['chu3-team-ranking', limit] as const,
  chu3TeamRequests: ['chu3-team-requests'] as const,
  mai2Circle: ['mai2-circle'] as const,
  mai2CircleDetail: (circleId: number | 'me' = 'me') => ['mai2-circle-detail', circleId] as const,
  mai2CircleRanking: (limit: number) => ['mai2-circle-ranking', limit] as const,
  mai2CircleRequests: ['mai2-circle-requests'] as const,
  mai2Rivals: ['mai2-rivals'] as const,
  mai2RivalMusic: (rivalId: number) => ['mai2-rival-music', rivalId] as const,
  mai2MusicStatsSummary: ['mai2-music-stats-summary'] as const,
  mai2MusicStats: (musicId: number) => ['mai2-music-stats', musicId] as const,
  chu3UserOption: ['chu3-user-option'] as const,
  cardSummary: (luid: string) => ['card-summary', luid] as const,
  gameDash: (username: string, game: GameName) => ['game-dashboard', username, game] as const,
  gameAllMusic: (game: GameName) => ['game-all-music', game] as const,
  gameLibrary: (username: string, game: GameName) => ['game-library', username, game] as const,
  gamePlaylog: (username: string, game: GameName) => ['game-playlog', username, game] as const,
  collectiblesChu3: ['collectibles', 'chu3'] as const,
  collectiblesOngeki: ['collectibles', 'ongeki'] as const,
  collectiblesMai2: ['collectibles', 'mai2'] as const,
  on9Story: ['on9-story'] as const,
  adminOngekiRanking: (type: number) => ['admin-ongeki-ranking', type] as const,
  adminChusanRanking: (type: number) => ['admin-chusan-ranking', type] as const,
  adminOngekiEvents: ['admin-ongeki-events'] as const,
  adminOngekiEventsUnscheduled: ['admin-ongeki-events-unscheduled'] as const,
}
