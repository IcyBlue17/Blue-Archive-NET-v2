import type { CardSummary } from '@/api/types'
import { GAMES, isGameId, type GameId } from '@/lib/config'

const LAST_GAME_KEY = 'ban.lastGame'

/** Last game the user opened (dashboard / ranking), so links without a game param land there. */
export function getLastGame(): GameId | null {
  try {
    const v = localStorage.getItem(LAST_GAME_KEY)
    return isGameId(v ?? undefined) ? (v as GameId) : null
  } catch {
    return null
  }
}

export function setLastGame(game: GameId) {
  try {
    localStorage.setItem(LAST_GAME_KEY, game)
  } catch {
    /* storage unavailable */
  }
}

function ts(v?: string | null): number {
  if (!v) return 0
  const n = Date.parse(v.includes('T') || v.includes('Z') ? v : v.replace(' ', 'T'))
  return Number.isFinite(n) ? n : 0
}

/** Games that have a save on the user's card, most recently played first. */
export function playedGames(summary: CardSummary | undefined | null): GameId[] {
  if (!summary) return []
  return GAMES.filter((g) => Boolean(summary[g.id]))
    .map((g) => ({ id: g.id, t: ts(summary[g.id]?.lastLogin) }))
    .sort((a, b) => b.t - a.t)
    .map((g) => g.id)
}

/** Pick the game to show by default: explicit > last opened (if played) > most recently played > fallback. */
export function pickDefaultGame(summary?: CardSummary | null, fallback: GameId = 'mai2'): GameId {
  const played = playedGames(summary)
  const last = getLastGame()
  if (last && (played.length === 0 || played.includes(last))) return last
  return played[0] ?? last ?? fallback
}
