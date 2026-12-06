import type { GameId } from '@/lib/config'

// Ported from the old frontend (src/lib/scoring.ts): rank table + per-chart rating formulas.

const multTable: Record<GameId, (number | string)[][]> = {
  mai2: [
    [100.5, 22.4, 'SSSp'],
    [100.0, 21.6, 'SSS'],
    [99.5, 21.1, 'SSp'],
    [99, 20.8, 'SS'],
    [98, 20.3, 'Sp'],
    [97, 20, 'S'],
    [94, 16.8, 'AAA'],
    [90, 15.2, 'AA'],
    [80, 13.6, 'A'],
    [75, 12, 'BBB'],
    [70, 11.2, 'BB'],
    [60, 9.6, 'B'],
    [50, 8, 'C'],
    [40, 6.4, 'D'],
    [30, 4.8, 'D'],
    [20, 3.2, 'D'],
    [10, 1.6, 'D'],
    [0, 0, 'D'],
  ],
  chu3: [
    [100.9, 215, 'SSS+'],
    [100.75, 200, 'SSS'],
    [100.0, 0, 'SS'],
    [97.5, 0, 'S'],
    [95.0, 0, 'AAA'],
    [92.5, 0, 'AA'],
    [90.0, 0, 'A'],
    [80.0, 0, 'BBB'],
    [70.0, 0, 'BB'],
    [60.0, 0, 'B'],
    [50.0, 0, 'C'],
    [0.0, 0, 'D'],
  ],
  // オンゲキ のランクは A の下がいきなり B——BBB/BB は存在しない。
  ongeki: [
    [100.75, 0, 'SSS+'],
    [100.0, 0, 'SSS'],
    [99.0, 0, 'SS'],
    [97.0, 0, 'S'],
    [94.0, 0, 'AAA'],
    [90.0, 0, 'AA'],
    [85.0, 0, 'A'],
    [80.0, 0, 'B'],
    [50.0, 0, 'C'],
    [0.0, 0, 'D'],
  ],
  wacca: [
    [100.0, 0, 'AP'],
    [98.0, 0, 'SSS'],
    [95.0, 0, 'SS'],
    [90.0, 0, 'S'],
    [85.0, 0, 'AAA'],
    [80.0, 0, 'AA'],
    [70.0, 0, 'A'],
    [60.0, 0, 'B'],
    [1.0, 0, 'C'],
    [0.0, 0, 'D'],
  ],
}

export function getMult(achievement: number, game: GameId) {
  const ach = achievement / 10000
  const mt = multTable[game]
  for (let i = 0; i < mt.length; i++) {
    if (ach >= (mt[i][0] as number)) return mt[i]
  }
  return [0, 0, 0]
}

export function roundFloor(achievement: number, game: GameId, digits = 2) {
  const mult = getMult(achievement, game)
  const ach = achievement / 10000
  const rounded = ach.toFixed(digits)
  if (
    getMult(+rounded * 10000, game)[2] === mult[2] &&
    rounded !== '101.0'
  )
    return rounded
  return (+rounded - Math.pow(10, -digits)).toFixed(digits)
}

export function chusanRating(lv: number, score: number) {
  lv *= 100
  if (score >= 1009000) return lv + 215
  if (score >= 1007500) return lv + 200 + (score - 1007500) / 100
  if (score >= 1005000) return lv + 150 + (score - 1005000) / 50
  if (score >= 1000000) return lv + 100 + (score - 1000000) / 100
  if (score >= 975000) return lv + (score - 975000) / 250
  if (score >= 925000) return lv - 300 + ((score - 925000) * 3) / 500
  if (score >= 900000) return lv - 500 + ((score - 900000) * 4) / 500
  if (score >= 800000) return (lv - 500) / 2 + ((score - 800000) * ((lv - 500) / 2)) / 100000
  return 0
}

/**
 * オンゲキ Re:Fresh の単曲レーティング。CHUNITHM の式とは別物なので使い回せない
 * （chusanRating は内部で lv を 100 倍して返すが、こちらは素の値を返す）。
 *
 * テクニカルスコアの区切りと加算値は線形補間：
 * 1,010,000 → +2.00 / 1,007,500 → +1.75 / 1,000,000 → +1.25 /
 * 990,000 → +0.75 / 970,000 → ±0 / 900,000 → -4.00 / 800,000 → -6.00。
 * 500,000〜800,000 は (定数-6) を頭打ちにした比例、500,000 以下は 0。
 */
const ON9_TS_CURVE: [score: number, bonus: number][] = [
  [1010000, 2.0],
  [1007500, 1.75],
  [1000000, 1.25],
  [990000, 0.75],
  [970000, 0],
  [900000, -4.0],
  [800000, -6.0],
]

export interface OngekiRatingFlags {
  /** オールブレイク。AB+ は判定材料が playlog に無いので AB 扱い。 */
  allBreak?: boolean
  /** MISS 0（フルコンボ）。 */
  fullCombo?: boolean
  fullBell?: boolean
}

function on9TechBonus(techScore: number): number {
  const top = ON9_TS_CURVE[0]
  if (techScore >= top[0]) return top[1]
  for (let i = 1; i < ON9_TS_CURVE.length; i++) {
    const [lo, loBonus] = ON9_TS_CURVE[i]
    if (techScore >= lo) {
      const [hi, hiBonus] = ON9_TS_CURVE[i - 1]
      return loBonus + ((techScore - lo) * (hiBonus - loBonus)) / (hi - lo)
    }
  }
  return ON9_TS_CURVE[ON9_TS_CURVE.length - 1][1]
}

export function ongekiRating(lv: number, techScore: number, flags: OngekiRatingFlags = {}): number {
  if (!Number.isFinite(lv) || lv <= 0 || !Number.isFinite(techScore)) return 0
  if (techScore <= 500000) return 0
  if (techScore <= 800000) {
    return Math.max(0, ((lv - 6) * (techScore - 500000)) / 300000)
  }

  let rating = lv + on9TechBonus(techScore)
  if (techScore >= 1007500) rating += 0.3
  else if (techScore >= 1000000) rating += 0.2
  else if (techScore >= 990000) rating += 0.1

  if (flags.allBreak) rating += 0.3
  else if (flags.fullCombo) rating += 0.1
  if (flags.fullBell) rating += 0.05

  return Math.max(0, rating)
}

/**
 * CHUNITHM 从 SDHD 2.30 / SDHJ 1.30 起，rating 的第二枠由 Recent 10 改为 New 20。
 * 版本解析不出来时按新制处理（现役版本都是新制）。
 */
export function chu3UsesNew20(version: string | null | undefined): boolean {
  const m = /^(\d+)\.(\d{1,2})/.exec((version ?? '').trim())
  if (!m) return true
  const major = Number(m[1])
  const minor = Number(m[2])
  if (major >= 3) return true
  if (major === 2 || major === 1) return minor >= 30
  return false
}

export interface CompositionEntry {
  musicId: number
  /** Chart index (0 BASIC … 4 ULTIMA/Re:MASTER; chu3 WORLD'S END = 10). */
  level: number
  score: number
  rank: string
  /** Chart constant from all-music.json, when known. */
  chartLv?: number
  /** Single-chart rating: mai2 integer, chu3 / ongeki 2-decimal. */
  rating?: number
}

/**
 * Parses one AquaDX `ratingComposition` block: `"musicId:diffId:score,..."`
 * (mai2 carries an extra field before the score). Order is kept as the game sent it —
 * the game already ranks the slots by single-chart rating.
 */
export function parseCompositionList(
  raw: unknown,
  game: GameId,
  chartLv: (musicId: number, level: number) => number | undefined,
): CompositionEntry[] {
  const s = typeof raw === 'string' ? raw.trim() : ''
  if (!s) return []
  return s
    .split(',')
    .filter((it) => it && it.split(':')[0] !== '0')
    .map((it) => {
      const parts = it.split(':').map(Number)
      if (game === 'mai2') parts.splice(2, 1)
      const [musicId, level, score] = parts
      const tup = getMult(score, game)
      const mult = Number(tup[1])
      const lv = chartLv(musicId, level === 10 ? 0 : level)
      let rating: number | undefined
      if (lv != null) {
        if (game === 'mai2') rating = Math.floor(lv * mult * (Math.min(100.5, score / 10000) / 100))
        else if (game === 'chu3') rating = Math.floor(chusanRating(lv, score)) / 100
        else if (game === 'ongeki') rating = Math.floor(ongekiRating(lv, score) * 100) / 100
      }
      return { musicId, level, score, rank: String(tup[2]), chartLv: lv, rating }
    })
    .filter((e) => Number.isFinite(e.musicId) && e.musicId > 0)
}
