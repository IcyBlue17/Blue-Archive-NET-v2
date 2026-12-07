import { useQuery } from '@tanstack/react-query'
import { apiSdx, apiV2 } from '@/api/client'
import type { Chu3MusicStats, Mai2MusicStats, Mai2MusicStatsSummary } from '@/api/types'
import type { GameId } from '@/lib/config'
import { mai2ComboLabel } from './shared'

/** Games whose server keeps a per-song nationwide leaderboard. */
export type RankedGame = 'mai2' | 'chu3'

export function hasMusicRanking(game: GameId): game is RankedGame {
  return game === 'mai2' || game === 'chu3'
}

export interface RankEntry {
  rank: number
  anonymous: boolean
  userName?: string
  username?: string
  profilePicture?: string
  iconId?: number
  characterId?: number
  score: number
  /** maimai DX score; CHUNITHM has none. */
  dx?: number
  scoreRank: number
  clear: string | null
}

export interface RankLevel {
  level: number
  plays: number
  players: number
  avg: number
  max: number
  myRank?: number
  /** FC / AP style counts shown next to the averages. */
  clears: Array<{ label: string; count: number }>
  leaderboard: RankEntry[]
}

const STATS_PATH: Record<RankedGame, string> = {
  mai2: '/api/v2/game/mai2/music-stats',
  chu3: '/api/sdx/game/chu3/music-stats',
}

const SUMMARY_PATH: Record<RankedGame, string> = {
  mai2: '/api/v2/game/mai2/music-stats-summary',
  chu3: '/api/sdx/game/chu3/music-stats-summary',
}

function normMai2(data: Mai2MusicStats): RankLevel[] {
  return data.levels.map((lv) => {
    const combos = lv.comboStatuses ?? {}
    const count = (keys: string[]) => keys.reduce((sum, k) => sum + Number(combos[k] ?? 0), 0)
    return {
      level: lv.level,
      plays: lv.plays,
      players: lv.players,
      avg: lv.avgAchievement,
      max: lv.maxAchievement,
      myRank: lv.myRank ?? undefined,
      clears: [
        // AquaDX keys the buckets by status number; the demo data uses labels.
        { label: 'AP', count: count(['3', '4', 'AP', 'AP+']) },
        { label: 'FC', count: count(['1', '2', '3', '4', 'FC', 'FC+', 'AP', 'AP+']) },
      ],
      leaderboard: lv.leaderboard.map((e) => ({
        rank: e.rank,
        anonymous: e.anonymous || !e.userName,
        userName: e.userName ?? undefined,
        username: e.username,
        profilePicture: e.profilePicture,
        iconId: e.iconId,
        score: e.achievement,
        dx: e.deluxscoreMax,
        scoreRank: e.scoreRank,
        clear: mai2ComboLabel(e.comboStatus),
      })),
    }
  })
}

function normChu3(data: Chu3MusicStats): RankLevel[] {
  return data.levels.map((lv) => ({
    level: lv.level,
    plays: lv.plays,
    players: lv.players,
    avg: lv.avgScore,
    max: lv.maxScore,
    myRank: lv.myRank,
    clears: [
      { label: 'AJ', count: lv.allJustices },
      { label: 'FC', count: lv.fullCombos },
    ],
    leaderboard: lv.leaderboard.map((e) => ({
      rank: e.rank,
      anonymous: e.anonymous || !e.userName,
      userName: e.userName,
      username: e.username,
      profilePicture: e.profilePicture,
      characterId: e.characterId,
      score: e.scoreMax,
      scoreRank: e.scoreRank,
      clear: e.isAllJustice ? 'AJ' : e.isFullCombo ? 'FC' : null,
    })),
  }))
}

export function useMusicStats(game: GameId, musicId: number | null, limit = 20) {
  const ranked = hasMusicRanking(game)
  return useQuery({
    queryKey: ['game', game, 'music-stats', musicId, limit],
    queryFn: async (): Promise<RankLevel[]> => {
      if (game === 'chu3') {
        const data = await apiSdx<Chu3MusicStats>(STATS_PATH.chu3, { query: { musicId: musicId ?? 0, limit } })
        return normChu3(data)
      }
      const data = await apiV2<Mai2MusicStats>(STATS_PATH.mai2, { query: { musicId: musicId ?? 0, limit } })
      return normMai2(data)
    },
    enabled: ranked && musicId != null && musicId > 0,
    staleTime: 60_000,
  })
}

/** Plays / players per song for the whole library, keyed by music id. */
export function useMusicStatsSummary(game: GameId, enabled: boolean) {
  return useQuery({
    queryKey: ['game', game, 'music-stats-summary'],
    queryFn: () =>
      game === 'chu3'
        ? apiSdx<Mai2MusicStatsSummary>(SUMMARY_PATH.chu3)
        : apiV2<Mai2MusicStatsSummary>(SUMMARY_PATH.mai2),
    enabled: enabled && hasMusicRanking(game),
    staleTime: 5 * 60_000,
  })
}

