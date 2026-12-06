import type { MusicMeta } from '@/api/types'
import type { GameId } from '@/lib/config'
import { chu3UsesNew20, parseCompositionList, type CompositionEntry } from '@/lib/scoring'

export interface RatingGroup {
  key: string
  label: string
  items: CompositionEntry[]
}

/**
 * AquaDX `ratingComposition` → display groups, same blocks as the old frontend:
 * chu3 Best 30 + (New 20 | Recent 10 by version), mai2 B35 + B15, ongeki Best 30 + Best 15 + Recent 10.
 * Entries keep the game's own order (already ranked by single-chart rating).
 */
export function parseRatingComposition(
  game: GameId,
  raw: Record<string, unknown> | undefined,
  lastVersion: string | undefined,
  catalog: Record<string, MusicMeta> | undefined,
): RatingGroup[] {
  const c = raw ?? {}
  const lv = (musicId: number, level: number) => {
    const v = catalog?.[String(musicId)]?.notes?.[level]?.lv
    return v == null ? undefined : Number(v)
  }
  const blocks: Array<[string, string, unknown]> = []
  if (game === 'chu3') {
    blocks.push(['b30', 'Best 30', c.best30])
    // New 20 制的版本即使 New 20 为空也不退回 Recent 10
    if (chu3UsesNew20(lastVersion)) blocks.push(['n20', 'New 20', c.new])
    else blocks.push(['r10', 'Recent 10', c.recent10])
  } else if (game === 'mai2') {
    blocks.push(['b35', 'B35', c.best35], ['b15', 'B15', c.best15])
  } else if (game === 'ongeki') {
    blocks.push(['b30', 'Best 30', c.best30], ['b15', 'Best 15', c.best15], ['r10', 'Recent 10', c.recent10])
  }
  return blocks.map(([key, label, v]) => ({ key, label, items: parseCompositionList(v, game, lv) }))
}
