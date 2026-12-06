import type { GameId } from './config'

export function fmtNumber(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return '—'
  return new Intl.NumberFormat('en-US').format(value)
}

export function fmtRating(game: GameId | string, value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return '—'
  if (game === 'chu3' || game === 'ongeki') {
    return (value / 100).toFixed(2)
  }
  return fmtNumber(Math.round(value))
}

export function fmtAccuracy(game: GameId | string, value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return '—'
  if (game === 'mai2') {
    const pct = value > 1000 ? value / 10000 : value
    return `${pct.toFixed(4)}%`
  }
  return fmtNumber(Math.round(value))
}

export function fmtDate(input: string | number | Date | null | undefined): string {
  if (input == null || input === '') return '—'
  const d =
    typeof input === 'number'
      ? new Date(input > 1e12 ? input : input * 1000)
      : input instanceof Date
        ? input
        : new Date(input)
  if (Number.isNaN(d.getTime())) return String(input)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function fmtDateTime(input: string | number | Date | null | undefined): string {
  if (input == null || input === '') return '—'
  const d =
    typeof input === 'number'
      ? new Date(input > 1e12 ? input : input * 1000)
      : input instanceof Date
        ? input
        : new Date(input)
  if (Number.isNaN(d.getTime())) return String(input)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${y}-${m}-${day} ${hh}:${mm}`
}

export function fmtRelative(input: string | number | Date | null | undefined, locale: 'zh' | 'en' = 'zh'): string {
  if (input == null || input === '') return '—'
  const d =
    typeof input === 'number'
      ? new Date(input > 1e12 ? input : input * 1000)
      : input instanceof Date
        ? input
        : new Date(input)
  if (Number.isNaN(d.getTime())) return String(input)
  const diffSec = Math.floor((Date.now() - d.getTime()) / 1000)
  if (diffSec < 60) return locale === 'zh' ? '刚刚' : 'just now'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return locale === 'zh' ? `${diffMin}m 前` : `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return locale === 'zh' ? `${diffHr}h 前` : `${diffHr}h ago`
  const diffDay = Math.floor(diffHr / 24)
  if (diffDay < 30) return locale === 'zh' ? `${diffDay}d 前` : `${diffDay}d ago`
  return fmtDate(d)
}

export function fmtDuration(seconds: number | null | undefined): string {
  if (seconds == null || Number.isNaN(seconds) || seconds < 0) return '—'
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (d > 0) return `${d}d ${h}h`
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

export function formatCardLuid(luid: string | null | undefined): string {
  if (!luid) return '—'
  const clean = luid.replace(/\s+/g, '')
  return clean.replace(/(.{4})/g, '$1 ').trim()
}

export function levelLabel(game: GameId | string, level: number): string {
  if (game === 'chu3') {
    return ['BAS', 'ADV', 'EXP', 'MAS', 'ULT', 'WE'][level] ?? `LV${level}`
  }
  if (game === 'mai2') {
    return ['BAS', 'ADV', 'EXP', 'MAS', 'Re:MAS'][level] ?? `LV${level}`
  }
  if (game === 'ongeki') {
    return ['BAS', 'ADV', 'EXP', 'MAS', 'LUN'][level] ?? `LV${level}`
  }
  return ['NOR', 'HRD', 'EXP', 'INF'][level] ?? `LV${level}`
}
