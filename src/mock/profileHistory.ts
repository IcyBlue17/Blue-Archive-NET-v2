/**
 * Demo-mode play history for the player profile page.
 *
 * The seeded mock state only carries a dozen recent plays per game, which is not
 * enough to show a rating trend, a year-long heatmap, a B50 wall or per-level
 * completion. This module grows a deterministic year of plays on top of it
 * (same seed every load, nothing is written to localStorage) and derives the
 * endpoints the profile reads from it, the way AquaDX would:
 *
 * - `/d/{game}/00/all-music.json`  catalog + extra charts
 * - `/api/v2/game/{game}/recent`   every playlog
 * - `/api/v2/game/{game}/trend`    per-day rating + play count
 * - `/api/v2/game/{game}/user-summary` plays / FC / AP / ratingComposition from the history
 * - `/api/v2/game/{game}/user-music-from-list` best score per chart
 *
 * Only loaded in demo mode (through the mock router).
 */
import type { GenericGamePlaylog, GenericGameSummary, MusicMeta, TrendEntry } from '@/api/types'
import type { GameId } from '@/lib/config'
import { chusanRating, getMult, ongekiRating } from '@/lib/scoring'
import { coverSvg } from './art'
import type { MockState } from './state'

type ExtraSong = [id: number, name: string, artist: string, genre: string, bpm: number, lvs: number[], isNew?: boolean]

const EXTRA_SONGS: Partial<Record<GameId, ExtraSong[]>> = {
  mai2: [
    [10101, 'BREaK! BREaK! BREaK!', 'HiTECH NINJA', 'maimai', 200, [5, 8, 12.4, 14.1]],
    [10133, 'Garakuta Doll Play', 't+pazolite', 'maimai', 210, [6, 9, 12.9, 14.4]],
    [10208, 'VIIIbit Explorer', 'Hommarju', 'maimai', 180, [5, 8, 12.2, 13.9]],
    [10255, 'Fragrance', 'Tsukasa', 'POPS', 156, [4, 7, 11.4, 13.2]],
    [10301, 'Contrapasso -paradiso-', 't+pazolite', 'maimai', 200, [6, 9, 13.0, 14.5]],
    [10377, 'ULTRA SYNERGY MATRIX', 'Hiro', 'maimai', 175, [5, 8, 12.3, 14.0]],
    [10402, 'Ultimate taste', 'ginkiha', 'VARIETY', 170, [5, 8, 12.0, 13.7]],
    [10455, 'Glorious Crown', 'xi vs sakuzyo', 'maimai', 205, [6, 9, 13.1, 14.6]],
    [10511, 'Xaleid◆scopiX', 'xi', 'maimai', 220, [6, 9, 13.3, 14.8]],
    [10560, 'Ragnarok', 'Hiro', 'maimai', 188, [5, 8, 12.7, 14.3]],
    [10612, 'Alea jacta est!', 'BlackY', 'VARIETY', 175, [5, 8, 12.6, 14.2]],
    [10688, 'Panopticon', 'cosMo@暴走P', 'VARIETY', 222, [6, 9, 13.2, 14.7]],
    [11600, 'Halcyon Days', 'Sound Souler', 'maimai', 172, [5, 8, 12.5, 14.0], true],
    [11612, 'Hydra', 'Cosmograph', 'maimai', 190, [6, 9, 13.0, 14.6], true],
    [11640, 'Rising on the horizon', 'BEMANI Sound Team', 'maimai', 168, [5, 8, 12.3, 13.9], true],
    [11655, 'Prophesy One', 'Team Grimoire', 'maimai', 200, [6, 9, 13.2, 14.7], true],
    [11670, 'Mystic Rainbow', 'xi', 'maimai', 210, [6, 9, 13.1, 14.5], true],
    [11688, 'Daydream café (DX)', 'Petit Rabbit\'s', 'POPS', 160, [4, 7, 11.0, 12.8], true],
  ],
  chu3: [
    [2301, 'Genesis', 'Morrigan feat.Lily', 'ORIGINAL', 200, [5, 8, 12.4, 14.3]],
    [2315, 'Trrricksters!!', 'BlackY', 'ORIGINAL', 175, [5, 8, 12.2, 14.0]],
    [2333, 'Last Celebration', 'void', 'ORIGINAL', 222, [5, 8, 13.0, 14.8]],
    [2347, 'GOODTEK', 'EBIMAYO', 'VARIETY', 190, [5, 8, 12.6, 14.4]],
    [2362, 'Air', 'nmk', 'ORIGINAL', 168, [4, 7, 11.8, 13.6]],
    [2378, 'Ascension to Heaven', 'xi', 'ORIGINAL', 220, [5, 8, 13.2, 14.9]],
    [2391, 'Aleph-0', 'LeaF', 'VARIETY', 250, [5, 8, 12.9, 14.6]],
    [2405, 'Arcahv', 'Feryquitous', 'ORIGINAL', 192, [5, 8, 12.3, 14.1]],
    [2420, 'Paqqin', 'BlackY', 'VARIETY', 185, [5, 8, 12.8, 14.5]],
    [2436, 'Ouroboros', 'Cranky', 'ORIGINAL', 188, [5, 8, 12.5, 14.2]],
    [2451, 'Halcyon', 'xi', 'VARIETY', 173, [5, 8, 13.1, 14.7]],
    [2466, 'Gate of Fate', 'void', 'ORIGINAL', 180, [5, 8, 12.4, 14.0]],
    [2600, 'MarbleBlue.', 'Tsukasa', 'ORIGINAL', 175, [4, 7, 12.0, 13.8], true],
    [2612, 'Lycoris', 'Ice', 'ORIGINAL', 200, [5, 8, 12.7, 14.4], true],
    [2625, 'Spica Cluster', 'Laur', 'ORIGINAL', 190, [5, 8, 12.9, 14.6], true],
    [2638, 'Aster', 'Feryquitous', 'ORIGINAL', 196, [5, 8, 13.0, 14.8], true],
  ],
  ongeki: [
    [3201, 'Brand-new Japanesque', 'TEMPLIME', 'ONGEKI', 172, [4, 7, 12.0, 13.8]],
    [3215, 'Sakura Fubuki', 'Nhato', 'VARIETY', 180, [5, 8, 12.5, 14.2]],
    [3230, 'Kattobi KEIKYU Rider', 'Ice', 'VARIETY', 190, [5, 8, 12.8, 14.5]],
    [3246, 'Infinite Rain', 'Hommarju', 'ONGEKI', 200, [5, 8, 13.0, 14.7]],
    [3260, 'Crazy Circle', 'BlackY', 'ONGEKI', 195, [5, 8, 12.6, 14.3]],
    [3275, 'Ignis Danse', 'ETIA.', 'VARIETY', 210, [5, 8, 13.2, 14.9]],
    [3290, 'Twilight Sky', 'Sta', 'ONGEKI', 165, [4, 7, 11.9, 13.7]],
    [3305, 'Dazzle Hop', 'Laur', 'ONGEKI', 188, [5, 8, 12.7, 14.4]],
    [3320, 'Final Phase', 'xi', 'VARIETY', 222, [5, 8, 13.3, 15.0]],
    [3600, 'Starlight Disco', 'kemu', 'ONGEKI', 170, [4, 7, 12.2, 14.0], true],
    [3612, 'Nebula Vortex', 'Camellia', 'ONGEKI', 200, [5, 8, 13.0, 14.8], true],
    [3625, 'Blossom Breeze', 'Tsukasa', 'ONGEKI', 176, [5, 8, 12.4, 14.1], true],
    [3640, 'Overdrive Gear', 'Hiro', 'ONGEKI', 190, [5, 8, 12.9, 14.6], true],
  ],
}

/** Songs from the seeded catalog treated as the "current version" (B15 / New 20 / Best 15). */
const SEEDED_NEW: Partial<Record<GameId, number[]>> = {
  mai2: [11521, 11432],
  chu3: [2041, 2088],
  ongeki: [3165, 3190],
}

const PLACES: Array<[string, number]> = [
  ['Shibuya Arcade', 0.5],
  ['Akihabara Base', 0.3],
  ['Ikebukuro GiGO', 0.14],
  ['Shinjuku Sports Land', 0.06],
]

const DAY = 86_400_000

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pickWeighted<T>(rows: Array<[T, number]>, r: number): T {
  const total = rows.reduce((s, [, w]) => s + w, 0)
  let x = r * total
  for (const [v, w] of rows) {
    x -= w
    if (x <= 0) return v
  }
  return rows[rows.length - 1][0]
}

function localDate(ms: number): string {
  const d = new Date(ms)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function localDateTime(ms: number): string {
  const d = new Date(ms)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${localDate(ms)}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

export function catalogWithExtras(state: MockState, game: GameId): Record<string, MusicMeta> {
  const extra = EXTRA_SONGS[game] ?? []
  const out: Record<string, MusicMeta> = { ...state.musicCatalog[game] }
  for (const [id, name, artist, genre, bpm, lvs] of extra) {
    out[String(id)] = {
      id,
      name,
      artist,
      genre,
      bpm,
      cover: coverSvg(id, name, game.toUpperCase()),
      notes: lvs.map((lv) => ({ lv })),
    }
  }
  return out
}

function isNewSong(game: GameId, id: number): boolean {
  if ((SEEDED_NEW[game] ?? []).includes(id)) return true
  return (EXTRA_SONGS[game] ?? []).some((s) => s[0] === id && s[6])
}

/** Rating one year ago; the history climbs from here to the summary's current rating. */
const START_RATING: Partial<Record<GameId, number>> = { mai2: 13650, chu3: 1488, ongeki: 1418 }

interface History {
  logs: GenericGamePlaylog[]
  catalog: Record<string, MusicMeta>
}

const cache = new Map<GameId, History>()

function chartLv(catalog: Record<string, MusicMeta>, musicId: number, level: number): number {
  return Number(catalog[String(musicId)]?.notes?.[level]?.lv ?? 0)
}

function singleRating(game: GameId, lv: number, score: number): number {
  if (game === 'mai2') return Math.floor(lv * Number(getMult(score, 'mai2')[1]) * (Math.min(100.5, score / 10000) / 100))
  if (game === 'chu3') return Math.floor(chusanRating(lv, score)) / 100
  return Math.floor(ongekiRating(lv, score) * 100) / 100
}

function generate(state: MockState, game: GameId): History {
  const catalog = catalogWithExtras(state, game)
  const seeded = state.gameRecents[game] ?? []
  if (game === 'wacca') return { logs: seeded, catalog }

  const rand = mulberry32(game === 'mai2' ? 0x5eed01 : game === 'chu3' ? 0x5eed02 : 0x5eed03)
  const songs = Object.values(catalog)
  // A few songs are the player's "mains": played far more often.
  const songWeights: Array<[MusicMeta, number]> = songs.map((s, i) => [s, i < 3 ? 6 : i % 5 === 0 ? 2.5 : 1])

  const endRating = state.gameSummary[game].rating
  // Keep the generated history strictly below the seeded recent plays.
  const seededMin = Math.min(endRating, ...seeded.map((p) => p.beforeRating || endRating))
  const startRating = START_RATING[game] ?? Math.round(endRating * 0.9)
  const best = new Map<string, number>()
  const logs: GenericGamePlaylog[] = []
  let id = 900_000
  let rating = startRating

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  for (let daysAgo = 364; daysAgo >= 2; daysAgo--) {
    const dayStart = today.getTime() - daysAgo * DAY
    const weekday = new Date(dayStart).getDay()
    const weekend = weekday === 0 || weekday === 6
    const inStreak = daysAgo <= 128 && daysAgo >= 102 // a 27-day streak
    const inBreak = daysAgo <= 230 && daysAgo >= 212 // three weeks off
    const p = inStreak ? 1 : inBreak ? 0 : weekend ? 0.68 : 0.3
    if (rand() > p) continue

    const progress = (364 - daysAgo) / 362
    const sessionPlays = 3 + Math.floor(rand() * (weekend ? 12 : 7))
    let t = dayStart + (13 + Math.floor(rand() * 7)) * 3_600_000 + Math.floor(rand() * 50) * 60_000
    const place = pickWeighted(PLACES, rand())
    // Ease-out climb with small plateaus, capped below the seeded recents.
    const target = Math.min(seededMin, startRating + (seededMin - startRating) * (1 - Math.pow(1 - progress, 1.7)))

    for (let k = 0; k < sessionPlays; k++) {
      const song = pickWeighted(songWeights, rand())
      const levels = (song.notes ?? []).map((_, i) => i).filter((i) => i >= 2)
      const level = levels.length === 0 ? 0 : rand() < 0.62 ? Math.min(3, levels[levels.length - 1]) : levels[Math.floor(rand() * levels.length)]
      const skill = progress * 0.85 + rand() * 0.25 - (level === 4 ? 0.15 : 0)
      let score: number
      if (game === 'mai2') {
        score = Math.round(Math.min(1008800, 958000 + skill * 40000 + rand() * 7000))
      } else {
        score = Math.round(Math.min(1009600, 968000 + skill * 34000 + rand() * 5000))
      }
      const key = `${song.id}:${level}`
      const prev = best.get(key) ?? 0
      const isNew = score > prev
      if (isNew) best.set(key, score)

      const before = Math.round(rating)
      if (isNew && rating < target) rating = Math.min(target, rating + (target - rating) * (0.3 + rand() * 0.5))
      const after = Math.round(rating)

      const fcLine = game === 'mai2' ? 1000500 : 1003000
      const apLine = game === 'mai2' ? 1004500 : 1007000
      const isFullCombo = score >= fcLine && rand() < 0.75
      const isAllPerfect = isFullCombo && score >= apLine && rand() < 0.6
      const notes = 700 + ((song.id * 37 + level * 113) % 900)
      const log: GenericGamePlaylog = {
        id: id++,
        musicId: song.id,
        level,
        playDate: localDateTime(t),
        userPlayDate: localDateTime(t),
        achievement: score,
        score,
        maxCombo: isFullCombo ? notes : Math.floor(notes * (0.4 + rand() * 0.5)),
        totalCombo: notes,
        afterRating: after,
        beforeRating: before,
        isFullCombo,
        isAllPerfect,
        isNewRecord: isNew && prev > 0,
        track: (k % 4) + 1,
        placeName: place,
      }
      if (game === 'mai2') {
        log.comboStatus = isAllPerfect ? 3 : isFullCombo ? 1 : 0
        log.syncStatus = 0
        log.scoreRank = scoreRankIndex(score, 'mai2')
      } else if (game === 'chu3') {
        log.isAllJustice = isAllPerfect
        log.scoreRank = scoreRankIndex(score, 'chu3')
      } else {
        log.techScore = score
        log.isAllBreak = isAllPerfect
        log.isTechNewRecord = isNew && prev > 0
        log.isFullBell = rand() < 0.6
      }
      logs.push(log)
      t += (3 + Math.floor(rand() * 3)) * 60_000
    }
  }

  // Newest first, seeded plays on top.
  logs.reverse()
  return { logs: [...seeded, ...logs], catalog }
}

function scoreRankIndex(score: number, game: 'mai2' | 'chu3'): number {
  const mai = [0, 500000, 600000, 700000, 750000, 800000, 900000, 940000, 970000, 980000, 990000, 995000, 1000000, 1005000]
  const chu = [0, 500000, 600000, 700000, 800000, 900000, 925000, 950000, 975000, 990000, 1000000, 1005000, 1007500, 1009000]
  const table = game === 'mai2' ? mai : chu
  let idx = 0
  table.forEach((line, i) => {
    if (score >= line) idx = i
  })
  return idx
}

function history(state: MockState, game: GameId): History {
  let h = cache.get(game)
  if (!h) {
    h = generate(state, game)
    cache.set(game, h)
  }
  return h
}

export function mockRecent(state: MockState, game: GameId): GenericGamePlaylog[] {
  return history(state, game).logs
}

/** Same shape as AquaDX `findTrend`: one row per day with the day's last rating and its play count. */
export function mockTrend(state: MockState, game: GameId): TrendEntry[] {
  const { logs } = history(state, game)
  const byDay = new Map<string, { rating: number; plays: number; t: number }>()
  for (const log of logs) {
    const t = Date.parse(log.playDate)
    if (!Number.isFinite(t)) continue
    const day = localDate(t)
    const row = byDay.get(day)
    if (!row) byDay.set(day, { rating: log.afterRating, plays: 1, t })
    else {
      row.plays++
      if (t > row.t) {
        row.t = t
        row.rating = log.afterRating
      }
    }
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, r]) => ({ date, rating: r.rating, plays: r.plays }))
}

interface BestRow {
  musicId: number
  level: number
  score: number
  playCount: number
  fc: boolean
  ap: boolean
}

function bests(state: MockState, game: GameId): BestRow[] {
  const map = new Map<string, BestRow>()
  for (const log of history(state, game).logs) {
    const key = `${log.musicId}:${log.level}`
    const row = map.get(key) ?? { musicId: log.musicId, level: log.level, score: 0, playCount: 0, fc: false, ap: false }
    row.playCount++
    row.score = Math.max(row.score, log.achievement)
    row.fc ||= Boolean(log.isFullCombo)
    row.ap ||= Boolean(log.isAllPerfect || log.isAllJustice || log.isAllBreak)
    map.set(key, row)
  }
  return [...map.values()]
}

/** user-music-from-list rows in each game's table shape. */
export function mockUserMusic(state: MockState, game: GameId, ids: Set<number> | null): unknown[] {
  return bests(state, game)
    .filter((b) => !ids || ids.size === 0 || ids.has(b.musicId))
    .map((b) => {
      if (game === 'mai2') {
        return {
          musicId: b.musicId,
          level: b.level,
          playCount: b.playCount,
          achievement: b.score,
          deluxscoreMax: 0,
          scoreRank: scoreRankIndex(b.score, 'mai2'),
          comboStatus: b.ap ? 3 : b.fc ? 1 : 0,
          syncStatus: 0,
        }
      }
      if (game === 'chu3') {
        return {
          musicId: b.musicId,
          level: b.level,
          playCount: b.playCount,
          scoreMax: b.score,
          missCount: 0,
          maxComboCount: 0,
          isFullCombo: b.fc,
          isAllJustice: b.ap,
          isSuccess: true,
          fullChain: 0,
          maxChain: 0,
          scoreRank: scoreRankIndex(b.score, 'chu3'),
          theoryCount: 0,
        }
      }
      return {
        musicId: b.musicId,
        level: b.level,
        playCount: b.playCount,
        techScoreMax: b.score,
        techScoreRank: 0,
        battleScoreMax: 0,
        battleScoreRank: 0,
        platinumScoreMax: 0,
        maxComboCount: 0,
        maxOverKill: 0,
        maxTeamOverKill: 0,
        isFullBell: false,
        isFullCombo: b.fc,
        isAllBreake: b.ap,
      }
    })
}

function composition(game: GameId, rows: BestRow[], catalog: Record<string, MusicMeta>, count: number): string {
  return rows
    .map((r) => ({ r, rating: singleRating(game, chartLv(catalog, r.musicId, r.level), r.score) }))
    .sort((a, b) => b.rating - a.rating)
    .slice(0, count)
    .map(({ r }) => (game === 'mai2' ? `${r.musicId}:${r.level}:0:${r.score}` : `${r.musicId}:${r.level}:${r.score}`))
    .join(',')
}

/** user-summary with counts and ratingComposition taken from the generated history. */
export function mockSummary(state: MockState, game: GameId): GenericGameSummary {
  const base = state.gameSummary[game]
  if (game === 'wacca') return base
  const { logs, catalog } = history(state, game)
  const rows = bests(state, game)
  const oldRows = rows.filter((r) => !isNewSong(game, r.musicId))
  const newRows = rows.filter((r) => isNewSong(game, r.musicId))
  const recentRows: BestRow[] = logs.slice(0, 30).map((l) => ({
    musicId: l.musicId,
    level: l.level,
    score: l.achievement,
    playCount: 1,
    fc: false,
    ap: false,
  }))
  const ratingComposition: Record<string, string> =
    game === 'mai2'
      ? { best35: composition(game, oldRows, catalog, 35), best15: composition(game, newRows, catalog, 15) }
      : game === 'chu3'
        ? {
            best30: composition(game, rows, catalog, 30),
            new: composition(game, newRows, catalog, 20),
            recent10: composition(game, recentRows, catalog, 10),
          }
        : {
            best30: composition(game, oldRows, catalog, 30),
            best15: composition(game, newRows, catalog, 15),
            recent10: composition(game, recentRows, catalog, 10),
          }
  const firstPlay = logs[logs.length - 1]?.playDate ?? base.joined
  return {
    ...base,
    plays: logs.length,
    totalPlayTime: logs.length * 3,
    fullCombo: logs.filter((l) => l.isFullCombo).length,
    allPerfect: logs.filter((l) => l.isAllPerfect || l.isAllJustice || l.isAllBreak).length,
    maxCombo: Math.max(base.maxCombo ?? 0, ...logs.map((l) => l.maxCombo ?? 0)),
    joined: firstPlay,
    ratingComposition,
    recent: logs.slice(0, 100),
  }
}

/* ── /api/sdx/profile/* (mirrors internal/webapi/gameapi/profile.go in SorutoDX) ── */

type Vis = 'public' | 'self' | 'hidden'
interface MockCustomization {
  version: 1
  banner: string
  bannerImage?: string
  accent: string | null
  about: string
  favoriteSongs: Record<string, number[]>
  favoriteCharacter: Record<string, number>
  pinned: Record<string, Array<{ musicId: number; level: number }>>
  visibility: Record<string, Vis>
}

const SECTIONS = ['stats', 'showcase', 'pinned', 'records', 'trend', 'best', 'completion', 'heatmap', 'timeline', 'top']
const CUSTOM_KEY = 'banet-mock-profile-custom-v1'

function defaultCustom(): MockCustomization {
  return {
    version: 1,
    banner: 'aurora',
    accent: null,
    about: '',
    favoriteSongs: {},
    favoriteCharacter: {},
    pinned: {},
    visibility: Object.fromEntries(SECTIONS.map((s) => [s, 'public'])) as Record<string, Vis>,
  }
}

/** The seeded user's page, so screenshots show a customised profile. */
function demoCustom(): MockCustomization {
  const c = defaultCustom()
  return {
    ...c,
    accent: '#6366f1',
    about: '周末常驻涩谷，主推 maimai 和 CHUNITHM。目标是今年把 Rating 推到彩框，欢迎一起拼机！',
    favoriteSongs: { mai2: [11521, 11204, 10511, 10455], chu3: [2041, 2190, 2378], ongeki: [3165, 3078] },
    favoriteCharacter: { chu3: 101, mai2: 17, ongeki: 1000 },
    pinned: {
      mai2: [
        { musicId: 11432, level: 3 },
        { musicId: 11521, level: 3 },
        { musicId: 11204, level: 3 },
      ],
      chu3: [
        { musicId: 2142, level: 3 },
        { musicId: 2041, level: 3 },
      ],
      ongeki: [{ musicId: 3165, level: 3 }],
    },
    visibility: { ...c.visibility, top: 'self' },
  }
}

function readCustoms(): Record<string, MockCustomization> {
  try {
    return JSON.parse(localStorage.getItem(CUSTOM_KEY) ?? '{}') as Record<string, MockCustomization>
  } catch {
    return {}
  }
}

function customFor(state: MockState, username: string): MockCustomization {
  const saved = readCustoms()[username.toLowerCase()]
  if (saved) return { ...defaultCustom(), ...saved, visibility: { ...defaultCustom().visibility, ...saved.visibility } }
  return username.toLowerCase() === state.me.username.toLowerCase() ? demoCustom() : defaultCustom()
}

function forViewer(c: MockCustomization, owner: boolean): MockCustomization {
  if (owner) return c
  const visibility = Object.fromEntries(Object.entries(c.visibility).map(([k, v]) => [k, v === 'public' ? 'public' : 'hidden'])) as Record<string, Vis>
  return {
    ...c,
    visibility,
    favoriteSongs: visibility.showcase === 'public' ? c.favoriteSongs : {},
    favoriteCharacter: visibility.showcase === 'public' ? c.favoriteCharacter : {},
    pinned: visibility.pinned === 'public' ? c.pinned : {},
  }
}

function playlogTime(l: GenericGamePlaylog): number {
  const s = l.userPlayDate ?? l.playDate
  const t = Date.parse(s.includes('T') ? s : s.replace(' ', 'T'))
  return Number.isFinite(t) ? t : 0
}

/**
 * Handles /api/sdx/profile/customization and /api/sdx/profile/{game}; returns undefined for other paths.
 * `userDetail` is the router's own user-detail handler, reused for the showcase.
 */
export async function mockProfileRoute(
  state: MockState,
  method: string,
  pathname: string,
  params: URLSearchParams,
  body: unknown,
  userDetail: (game: GameId, username: string) => Promise<unknown>,
): Promise<unknown> {
  const m = pathname.match(/^\/api\/sdx\/profile\/([^/]+)$/)
  if (!m) return undefined
  const username = params.get('username') || state.me.username
  const owner = username.toLowerCase() === state.me.username.toLowerCase()

  if (m[1] === 'customization') {
    if (method === 'GET') return forViewer(customFor(state, username), owner)
    const next = { ...defaultCustom(), ...(body as MockCustomization) }
    const all = readCustoms()
    all[state.me.username.toLowerCase()] = next
    try {
      localStorage.setItem(CUSTOM_KEY, JSON.stringify(all))
    } catch {
      throw new Error('Storage is full: try a smaller banner image')
    }
    return next
  }

  const game = m[1] as GameId
  const c = customFor(state, username)
  const visible = (...s: string[]) => owner || s.some((x) => c.visibility[x] === 'public')
  const summary: Record<string, unknown> = { ...mockSummary(state, game) }
  delete summary.recent
  if (!visible('best')) delete summary.ratingComposition

  const out: Record<string, unknown> = { owner, customization: forViewer(c, owner), summary }
  if (visible('trend', 'heatmap', 'records')) {
    const trend = mockTrend(state, game)
    out.trend = visible('trend') ? trend : trend.map(({ date, plays }) => ({ date, plays }))
  }
  if (visible('timeline', 'top', 'records')) {
    const logs = [...mockRecent(state, game)].sort((a, b) => playlogTime(b) - playlogTime(a))
    const songs = new Map<number, { plays: number; levels: Map<number, number>; last: string }>()
    const places = new Map<string, { plays: number; days: Set<string> }>()
    let best: GenericGamePlaylog | null = null
    for (const l of logs) {
      const s = songs.get(l.musicId) ?? { plays: 0, levels: new Map(), last: l.playDate }
      s.plays++
      s.levels.set(l.level, (s.levels.get(l.level) ?? 0) + 1)
      songs.set(l.musicId, s)
      if (l.placeName) {
        const p = places.get(l.placeName) ?? { plays: 0, days: new Set<string>() }
        p.plays++
        p.days.add(l.playDate.slice(0, 10))
        places.set(l.placeName, p)
      }
      if (!best || l.achievement > best.achievement || (l.achievement === best.achievement && l.level > best.level)) best = l
    }
    out.activity = {
      totalPlays: logs.length,
      bestPlay: visible('records') ? best : null,
      topSongs: visible('top')
        ? [...songs.entries()]
            .map(([musicId, s]) => ({ musicId, plays: s.plays, level: [...s.levels.entries()].sort((a, b) => b[1] - a[1])[0][0], lastPlayed: s.last }))
            .sort((a, b) => b.plays - a.plays)
            .slice(0, 8)
        : [],
      topPlaces: visible('top')
        ? [...places.entries()].map(([name, p]) => ({ name, plays: p.plays, days: p.days.size })).sort((a, b) => b.plays - a.plays).slice(0, 5)
        : [],
    }
    if (visible('timeline')) out.recent = logs.slice(0, 300)
  }
  if (visible('showcase')) out.detail = await userDetail(game, username)
  if (visible('best', 'completion', 'pinned')) {
    const ids = Array.isArray(body) ? new Set(body.map(Number)) : null
    let rows = mockUserMusic(state, game, ids) as Array<{ musicId: number; level: number }>
    if (!visible('best', 'completion')) {
      const pins = c.pinned[game] ?? []
      rows = rows.filter((r) => pins.some((p) => p.musicId === r.musicId && p.level === r.level))
    }
    out.userMusic = rows
  }
  return out
}
