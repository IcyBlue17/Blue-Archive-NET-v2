/**
 * Everything the profile derives on the client from AquaDX's existing /api/v2 data:
 * `trend` (per-day rating + plays), `recent` (every playlog) and
 * `user-music-from-list` (best score per chart).
 */
import type {
  Chu3UserMusicDetail,
  GenericGamePlaylog,
  Mai2UserMusicDetail,
  MusicMeta,
  OngekiUserMusicDetail,
  TrendEntry,
} from '@/api/types'
import type { GameId } from '@/lib/config'
import { getMult } from '@/lib/scoring'
import { tierIndex } from '@/lib/ratingTiers'

const DAY = 86_400_000

export function parsePlayTime(s: string | null | undefined): number {
  if (!s) return NaN
  return Date.parse(s.includes('T') ? s : s.replace(' ', 'T'))
}

export function dayKeyOf(ms: number): string {
  const d = new Date(ms)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function dayIndex(key: string): number {
  const [y, m, d] = key.split('-').map(Number)
  return Math.round(Date.UTC(y, m - 1, d) / DAY)
}

/* ── Activity ─────────────────────────────────────────────────────────── */

export interface StreakInfo {
  activeDays: number
  longest: number
  longestEnd: string | null
  current: number
  busiestDay: { date: string; plays: number } | null
}

export function streaks(trend: TrendEntry[]): StreakInfo {
  const days = [...new Set(trend.filter((t) => (t.plays ?? 1) > 0).map((t) => t.date.slice(0, 10)))].sort()
  let longest = 0
  let longestEnd: string | null = null
  let run = 0
  let prev = NaN
  for (const key of days) {
    const idx = dayIndex(key)
    run = idx === prev + 1 ? run + 1 : 1
    prev = idx
    if (run > longest) {
      longest = run
      longestEnd = key
    }
  }
  // Current streak counts if the last active day is today or yesterday.
  const todayIdx = dayIndex(dayKeyOf(Date.now()))
  let current = 0
  if (days.length && todayIdx - dayIndex(days[days.length - 1]) <= 1) {
    current = 1
    for (let i = days.length - 1; i > 0; i--) {
      if (dayIndex(days[i]) - dayIndex(days[i - 1]) === 1) current++
      else break
    }
  }
  let busiestDay: StreakInfo['busiestDay'] = null
  for (const t of trend) {
    const plays = t.plays ?? 0
    if (!busiestDay || plays > busiestDay.plays) busiestDay = { date: t.date.slice(0, 10), plays }
  }
  return { activeDays: days.length, longest, longestEnd, current, busiestDay }
}

/* ── Rating trend ─────────────────────────────────────────────────────── */

export interface TrendPoint {
  date: string
  rating: number
  plays: number
}

/** Daily points, rating gaps (0) dropped. */
export function dailyTrend(trend: TrendEntry[]): TrendPoint[] {
  return trend
    .filter((t) => Number(t.rating) > 0)
    .map((t) => ({ date: t.date.slice(0, 10), rating: Number(t.rating), plays: t.plays ?? 0 }))
    .sort((a, b) => a.date.localeCompare(b.date))
}

/** One point per ISO week (Monday), keeping the week's last rating and summing plays. */
export function weeklyTrend(daily: TrendPoint[]): TrendPoint[] {
  const out = new Map<string, TrendPoint>()
  for (const p of daily) {
    const [y, m, d] = p.date.split('-').map(Number)
    const dt = new Date(Date.UTC(y, m - 1, d))
    const dow = (dt.getUTCDay() + 6) % 7
    const monday = new Date(dt.getTime() - dow * DAY).toISOString().slice(0, 10)
    const row = out.get(monday)
    if (!row) out.set(monday, { date: monday, rating: p.rating, plays: p.plays })
    else {
      row.rating = p.rating
      row.plays += p.plays
    }
  }
  return [...out.values()]
}

export interface TierUp {
  date: string
  rating: number
  tier: number
}

/** Days on which the rating first reached a new colour tier. */
export function tierUps(game: GameId, points: TrendPoint[]): TierUp[] {
  const out: TierUp[] = []
  let best = -1
  for (const p of points) {
    const t = tierIndex(game, p.rating)
    if (t < 0) continue
    if (best >= 0 && t > best) out.push({ date: p.date, rating: p.rating, tier: t })
    best = Math.max(best, t)
  }
  return out
}

/* ── Playlogs ─────────────────────────────────────────────────────────── */

export function isNewRecord(log: GenericGamePlaylog): boolean {
  return Boolean(log.isNewRecord || log.isAchieveNewRecord || log.newRecord || log.isTechNewRecord)
}

export function isAllPerfectLog(log: GenericGamePlaylog): boolean {
  return Boolean(log.isAllPerfect || log.isAllJustice || log.isAllBreak || (log.comboStatus ?? 0) >= 3)
}

export function sortLogs(logs: GenericGamePlaylog[]): GenericGamePlaylog[] {
  return [...logs].sort((a, b) => (parsePlayTime(b.userPlayDate ?? b.playDate) || 0) - (parsePlayTime(a.userPlayDate ?? a.playDate) || 0))
}

export interface TopSong {
  musicId: number
  plays: number
  /** Most played chart of the song. */
  level: number
  lastPlayed: string
}

export function topSongs(logs: GenericGamePlaylog[], limit = 8): TopSong[] {
  const map = new Map<number, { plays: number; levels: Map<number, number>; last: number; lastStr: string }>()
  for (const l of logs) {
    const row = map.get(l.musicId) ?? { plays: 0, levels: new Map(), last: 0, lastStr: l.playDate }
    row.plays++
    row.levels.set(l.level, (row.levels.get(l.level) ?? 0) + 1)
    const t = parsePlayTime(l.playDate) || 0
    if (t > row.last) {
      row.last = t
      row.lastStr = l.playDate
    }
    map.set(l.musicId, row)
  }
  return [...map.entries()]
    .map(([musicId, r]) => ({
      musicId,
      plays: r.plays,
      level: [...r.levels.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0,
      lastPlayed: r.lastStr,
    }))
    .sort((a, b) => b.plays - a.plays)
    .slice(0, limit)
}

export interface TopPlace {
  name: string
  plays: number
  days: number
}

export function topPlaces(logs: GenericGamePlaylog[], limit = 5): TopPlace[] {
  const map = new Map<string, { plays: number; days: Set<string> }>()
  for (const l of logs) {
    const name = l.placeName?.trim()
    if (!name) continue
    const row = map.get(name) ?? { plays: 0, days: new Set<string>() }
    row.plays++
    row.days.add(l.playDate.slice(0, 10))
    map.set(name, row)
  }
  return [...map.entries()]
    .map(([name, r]) => ({ name, plays: r.plays, days: r.days.size }))
    .sort((a, b) => b.plays - a.plays)
    .slice(0, limit)
}

export interface TimelineEvent {
  log: GenericGamePlaylog
  newRecord: boolean
  /** Tier index reached, when this play crossed into a new rating colour. */
  tierUp: number | null
  delta: number
}

export interface TimelineDay {
  date: string
  plays: number
  events: TimelineEvent[]
  ratingAfter: number
}

/** Recent days, each with its plays (newest first). Days keep at most `perDay` plays, highlights first. */
export function timeline(game: GameId, logs: GenericGamePlaylog[], dayLimit = 6, perDay = 5): TimelineDay[] {
  const days = new Map<string, GenericGamePlaylog[]>()
  for (const l of sortLogs(logs)) {
    const key = (l.userPlayDate ?? l.playDate).slice(0, 10)
    if (!days.has(key)) {
      if (days.size >= dayLimit) break
      days.set(key, [])
    }
    days.get(key)!.push(l)
  }
  return [...days.entries()].map(([date, list]) => {
    const events = list.map((log) => {
      const before = tierIndex(game, log.beforeRating)
      const after = tierIndex(game, log.afterRating)
      return {
        log,
        newRecord: isNewRecord(log),
        tierUp: before >= 0 && after > before ? after : null,
        delta: (log.afterRating ?? 0) - (log.beforeRating ?? 0),
      }
    })
    const score = (e: TimelineEvent) => (e.tierUp != null ? 4 : 0) + (e.newRecord ? 2 : 0) + (e.delta > 0 ? 1 : 0)
    const picked = [...events].sort((a, b) => score(b) - score(a)).slice(0, perDay)
    const keep = events.filter((e) => picked.includes(e))
    return { date, plays: list.length, events: keep, ratingAfter: list[0]?.afterRating ?? 0 }
  })
}

/** Highest single-chart score, preferring the hardest chart on ties. */
export function bestPlay(logs: GenericGamePlaylog[]): GenericGamePlaylog | null {
  let best: GenericGamePlaylog | null = null
  for (const l of logs) {
    if (!best || l.achievement > best.achievement || (l.achievement === best.achievement && l.level > best.level)) best = l
  }
  return best
}

/* ── Best scores per chart (user-music-from-list) ──────────────────────── */

export interface ChartBest {
  musicId: number
  level: number
  score: number
  fc: boolean
  ap: boolean
  playCount: number
}

export type UserMusicRow = Mai2UserMusicDetail | Chu3UserMusicDetail | OngekiUserMusicDetail | Record<string, unknown>

export function normalizeUserMusic(game: GameId, rows: UserMusicRow[] | undefined): ChartBest[] {
  return (rows ?? []).map((raw) => {
    const r = raw as Record<string, unknown>
    const n = (k: string) => Number(r[k] ?? 0)
    if (game === 'mai2') {
      return {
        musicId: n('musicId'),
        level: n('level'),
        score: n('achievement'),
        fc: n('comboStatus') >= 1,
        ap: n('comboStatus') >= 3,
        playCount: n('playCount'),
      }
    }
    if (game === 'ongeki') {
      return {
        musicId: n('musicId'),
        level: n('level'),
        score: n('techScoreMax'),
        fc: Boolean(r.isFullCombo),
        ap: Boolean(r.isAllBreake ?? r.isAllBreak),
        playCount: n('playCount'),
      }
    }
    return {
      musicId: n('musicId'),
      level: n('level'),
      score: n('scoreMax'),
      fc: Boolean(r.isFullCombo),
      ap: Boolean(r.isAllJustice),
      playCount: n('playCount'),
    }
  })
}

/** Displayed level bucket: "13" or "13+". */
export function levelBucket(game: GameId, lv: number): string {
  const whole = Math.floor(lv + 1e-6)
  const frac = lv - whole
  const plusLine = game === 'chu3' ? 0.5 : 0.7
  return frac + 1e-6 >= plusLine ? `${whole}+` : String(whole)
}

function bucketOrder(b: string): number {
  return parseFloat(b) + (b.endsWith('+') ? 0.5 : 0)
}

export interface CompletionRow {
  bucket: string
  total: number
  played: number
  sss: number
  fc: number
  ap: number
}

export function isSssOrBetter(game: GameId, score: number): boolean {
  const rank = String(getMult(score, game)[2])
  return rank.startsWith('SSS')
}

/** Per level bucket: how many charts the catalog has and how many are SSS / FC / AP. */
export function completion(game: GameId, catalog: Record<string, MusicMeta> | undefined, bests: ChartBest[], minLevel = 10): CompletionRow[] {
  const rows = new Map<string, CompletionRow>()
  const bestByChart = new Map(bests.map((b) => [`${b.musicId}:${b.level}`, b]))
  for (const [id, meta] of Object.entries(catalog ?? {})) {
    ;(meta.notes ?? []).forEach((note, level) => {
      const lv = Number(note?.lv)
      if (!Number.isFinite(lv) || lv < minLevel) return
      const bucket = levelBucket(game, lv)
      const row = rows.get(bucket) ?? { bucket, total: 0, played: 0, sss: 0, fc: 0, ap: 0 }
      row.total++
      const b = bestByChart.get(`${id}:${level}`)
      if (b && b.score > 0) {
        row.played++
        if (isSssOrBetter(game, b.score)) row.sss++
        if (b.fc || b.ap) row.fc++
        if (b.ap) row.ap++
      }
      rows.set(bucket, row)
    })
  }
  return [...rows.values()].sort((a, b) => bucketOrder(b.bucket) - bucketOrder(a.bucket))
}
