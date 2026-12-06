import type { GameId } from '@/lib/config'

/**
 * Rating colour tiers ("段位" in the profile's trend chart and timeline).
 * Thresholds are in the raw units AquaDX sends: mai2 integer DX rating,
 * chu3 / ongeki rating × 100.
 */
export interface RatingTier {
  min: number
  zh: string
  en: string
  color: string
}

const RAINBOW = '#ec4899'

const TIERS: Partial<Record<GameId, RatingTier[]>> = {
  // maimai DX rating plate colours.
  mai2: [
    { min: 0, zh: '白', en: 'White', color: '#a1a1aa' },
    { min: 1000, zh: '蓝', en: 'Blue', color: '#3b82f6' },
    { min: 2000, zh: '绿', en: 'Green', color: '#22c55e' },
    { min: 4000, zh: '黄', en: 'Yellow', color: '#eab308' },
    { min: 7000, zh: '红', en: 'Red', color: '#ef4444' },
    { min: 10000, zh: '紫', en: 'Purple', color: '#a855f7' },
    { min: 12000, zh: '铜', en: 'Bronze', color: '#b45309' },
    { min: 13000, zh: '银', en: 'Silver', color: '#94a3b8' },
    { min: 14000, zh: '金', en: 'Gold', color: '#f59e0b' },
    { min: 14500, zh: '白金', en: 'Platinum', color: '#06b6d4' },
    { min: 15000, zh: '彩', en: 'Rainbow', color: RAINBOW },
  ],
  // CHUNITHM rating colours (LUMINOUS and later).
  chu3: [
    { min: 0, zh: '绿', en: 'Green', color: '#22c55e' },
    { min: 400, zh: '橙', en: 'Orange', color: '#f97316' },
    { min: 700, zh: '红', en: 'Red', color: '#ef4444' },
    { min: 1000, zh: '紫', en: 'Purple', color: '#a855f7' },
    { min: 1200, zh: '铜', en: 'Bronze', color: '#b45309' },
    { min: 1325, zh: '银', en: 'Silver', color: '#94a3b8' },
    { min: 1450, zh: '金', en: 'Gold', color: '#f59e0b' },
    { min: 1525, zh: '白金', en: 'Platinum', color: '#06b6d4' },
    { min: 1600, zh: '彩', en: 'Rainbow', color: RAINBOW },
    { min: 1700, zh: '极彩', en: 'Rainbow EX', color: '#d946ef' },
  ],
  // QUESTION: O.N.G.E.K.I. Re:Fresh colour lines are approximate; confirm against the game before relying on them.
  ongeki: [
    { min: 0, zh: '绿', en: 'Green', color: '#22c55e' },
    { min: 700, zh: '橙', en: 'Orange', color: '#f97316' },
    { min: 1000, zh: '红', en: 'Red', color: '#ef4444' },
    { min: 1200, zh: '紫', en: 'Purple', color: '#a855f7' },
    { min: 1300, zh: '铜', en: 'Bronze', color: '#b45309' },
    { min: 1400, zh: '银', en: 'Silver', color: '#94a3b8' },
    { min: 1450, zh: '金', en: 'Gold', color: '#f59e0b' },
    { min: 1500, zh: '白金', en: 'Platinum', color: '#06b6d4' },
    { min: 1550, zh: '彩', en: 'Rainbow', color: RAINBOW },
  ],
}

export function ratingTiers(game: GameId): RatingTier[] {
  return TIERS[game] ?? []
}

/** Index of the tier a rating falls in, or -1 when the game has no tiers. */
export function tierIndex(game: GameId, rating: number | null | undefined): number {
  const list = TIERS[game]
  if (!list || rating == null || !Number.isFinite(rating)) return -1
  let idx = 0
  for (let i = 0; i < list.length; i++) if (rating >= list[i].min) idx = i
  return idx
}

export function tierOf(game: GameId, rating: number | null | undefined): RatingTier | null {
  const i = tierIndex(game, rating)
  return i < 0 ? null : TIERS[game]![i]
}
