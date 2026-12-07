import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { apiSdx, apiV2 } from '@/api/client'
import type { GenericGamePlaylog, GenericGameSummary, TrendEntry } from '@/api/types'
import type { GameId } from '@/lib/config'
import { PROFILE_FROM_SDX, type ProfileCustomization } from './customization'
import { bestPlay, sortLogs, topPlaces, topSongs, type TopPlace, type TopSong, type UserMusicRow } from './profileStats'

/** Response of SorutoDX GET|POST /api/sdx/profile/{game}; sections the viewer may not see are absent. */
export interface ProfileBundle {
  owner: boolean
  customization: ProfileCustomization
  summary?: GenericGameSummary
  trend?: TrendEntry[]
  recent?: GenericGamePlaylog[]
  detail?: Record<string, unknown>
  userMusic?: UserMusicRow[]
  activity?: {
    totalPlays: number
    bestPlay?: GenericGamePlaylog | null
    topSongs: TopSong[]
    topPlaces: TopPlace[]
  }
}

export interface ProfileData {
  summary?: GenericGameSummary
  summaryLoading: boolean
  trend: TrendEntry[]
  trendLoading: boolean
  logs: GenericGamePlaylog[]
  detail?: Record<string, unknown>
  userMusic: UserMusicRow[]
  musicLoading: boolean
  songs: TopSong[]
  places: TopPlace[]
  best: GenericGamePlaylog | null
}

const EMPTY: never[] = []

/**
 * Everything the profile shows for one game.
 * SorutoDX: one call to /api/sdx/profile/{game}, already filtered by the owner's privacy settings
 * and with the heavy aggregates (most played, best play) computed server-side.
 * AquaDX: the plain /api/v2 endpoints, aggregated here.
 */
export function useProfileData({
  username,
  game,
  rich,
  enabled,
  musicIds,
  catalogReady,
  isAuthenticated,
}: {
  username: string
  game: GameId
  rich: boolean
  enabled: boolean
  musicIds: number[]
  catalogReady: boolean
  isAuthenticated: boolean
}): ProfileData {
  const noAuth = !isAuthenticated

  const bundleQuery = useQuery({
    queryKey: ['profile', 'bundle', username, game, musicIds.length],
    queryFn: () =>
      apiSdx<ProfileBundle>(`/api/sdx/profile/${game}`, {
        method: 'POST',
        query: { username },
        body: rich ? musicIds : [],
        noAuth,
      }),
    enabled: PROFILE_FROM_SDX && enabled && catalogReady,
  })

  const v2 = !PROFILE_FROM_SDX && enabled
  const summaryQuery = useQuery({
    queryKey: ['profile', 'game-summary', username, game],
    queryFn: () => apiV2<GenericGameSummary>(`/api/v2/game/${game}/user-summary`, { query: { username }, noAuth }),
    enabled: v2,
  })
  const loaded = Boolean(summaryQuery.data)
  const trendQuery = useQuery({
    queryKey: ['profile', 'trend', username, game],
    queryFn: () => apiV2<TrendEntry[]>(`/api/v2/game/${game}/trend`, { query: { username }, noAuth }),
    enabled: v2 && loaded,
  })
  // Every playlog (AquaDX `recent` is not paged).
  const recentQuery = useQuery({
    queryKey: ['profile', 'recent', username, game],
    queryFn: () => apiV2<GenericGamePlaylog[]>(`/api/v2/game/${game}/recent`, { query: { username }, noAuth }),
    enabled: v2 && loaded,
  })
  const detailQuery = useQuery({
    queryKey: ['profile', 'user-detail', username, game],
    queryFn: () => apiV2<Record<string, unknown>>(`/api/v2/game/${game}/user-detail`, { query: { username }, noAuth }),
    enabled: v2 && loaded && rich,
  })
  const musicQuery = useQuery({
    queryKey: ['profile', 'user-music', username, game, musicIds.length],
    queryFn: () =>
      apiV2<UserMusicRow[]>(`/api/v2/game/${game}/user-music-from-list`, { query: { username }, body: musicIds, noAuth }),
    enabled: v2 && loaded && rich && musicIds.length > 0,
  })

  const bundle = bundleQuery.data
  const v2Logs = recentQuery.data ?? summaryQuery.data?.recent ?? EMPTY
  const aggregates = useMemo(() => {
    if (PROFILE_FROM_SDX) return null
    return { songs: topSongs(v2Logs, 6), places: topPlaces(v2Logs, 5), best: bestPlay(v2Logs) }
  }, [v2Logs])
  const bundleLogs = useMemo(() => sortLogs(bundle?.recent ?? EMPTY), [bundle?.recent])

  if (PROFILE_FROM_SDX) {
    return {
      summary: bundle?.summary,
      summaryLoading: bundleQuery.isLoading || (enabled && !catalogReady),
      trend: bundle?.trend ?? EMPTY,
      trendLoading: bundleQuery.isLoading,
      logs: bundleLogs,
      detail: bundle?.detail,
      userMusic: bundle?.userMusic ?? EMPTY,
      musicLoading: bundleQuery.isLoading,
      songs: (bundle?.activity?.topSongs ?? EMPTY).slice(0, 6),
      places: bundle?.activity?.topPlaces ?? EMPTY,
      best: bundle?.activity?.bestPlay ?? null,
    }
  }
  return {
    summary: summaryQuery.data,
    summaryLoading: summaryQuery.isLoading,
    trend: trendQuery.data ?? EMPTY,
    trendLoading: trendQuery.isLoading,
    logs: v2Logs,
    detail: detailQuery.data,
    userMusic: musicQuery.data ?? EMPTY,
    musicLoading: musicQuery.isLoading,
    songs: aggregates?.songs ?? EMPTY,
    places: aggregates?.places ?? EMPTY,
    best: aggregates?.best ?? null,
  }
}
