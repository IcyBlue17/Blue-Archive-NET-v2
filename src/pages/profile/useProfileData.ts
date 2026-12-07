import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { apiSdx } from '@/api/client'
import type { GenericGamePlaylog, GenericGameSummary, TrendEntry } from '@/api/types'
import type { GameId } from '@/lib/config'
import type { ProfileCustomization } from './customization'
import { sortLogs, type UserMusicRow } from './profileStats'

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
  best: GenericGamePlaylog | null
}

const EMPTY: never[] = []

/**
 * Everything the profile shows for one game: one call to /api/sdx/profile/{game}, already
 * filtered by the owner's privacy settings and with the best play computed server-side.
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
  const bundleQuery = useQuery({
    queryKey: ['profile', 'bundle', username, game, musicIds.length],
    queryFn: () =>
      apiSdx<ProfileBundle>(`/api/sdx/profile/${game}`, {
        method: 'POST',
        query: { username },
        body: rich ? musicIds : [],
        noAuth: !isAuthenticated,
      }),
    enabled: enabled && catalogReady,
  })

  const bundle = bundleQuery.data
  const bundleLogs = useMemo(() => sortLogs(bundle?.recent ?? EMPTY), [bundle?.recent])

  return {
    summary: bundle?.summary,
    summaryLoading: bundleQuery.isLoading || (enabled && !catalogReady),
    trend: bundle?.trend ?? EMPTY,
    trendLoading: bundleQuery.isLoading,
    logs: bundleLogs,
    detail: bundle?.detail,
    userMusic: bundle?.userMusic ?? EMPTY,
    musicLoading: bundleQuery.isLoading,
    best: bundle?.activity?.bestPlay ?? null,
  }
}
