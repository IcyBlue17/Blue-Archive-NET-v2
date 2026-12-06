import type { GameId } from '@/lib/config'

/**
 * CHUNITHM (chu3) and O.N.G.E.K.I. (mu3) stamp each song with a data version,
 * not the generation name. AquaDX `all-music.json` uses:
 *   chu3   "v2 2.25.00"  (major.minor of the SDHD/SDBT data version)
 *   ongeki 1050          (1.50 stored as 1000 + the minor)
 * A later ROM bump such as 2.47 still belongs to the generation that started
 * at 2.45. Anything past the newest generation we know stays as the raw number.
 */
const CHU3_GENERATIONS: ReadonlyArray<readonly [number, string]> = [
  [100, 'CHUNITHM'],
  [105, 'CHUNITHM PLUS'],
  [110, 'AIR'],
  [115, 'AIR PLUS'],
  [120, 'STAR'],
  [125, 'STAR PLUS'],
  [130, 'AMAZON'],
  [135, 'AMAZON PLUS'],
  [140, 'CRYSTAL'],
  [145, 'CRYSTAL PLUS'],
  [150, 'PARADISE'],
  [155, 'PARADISE LOST'],
  [200, 'NEW'],
  [205, 'NEW PLUS'],
  [210, 'SUN'],
  [215, 'SUN PLUS'],
  [220, 'LUMINOUS'],
  [225, 'LUMINOUS PLUS'],
  [230, 'VERSE'],
  [240, 'X-VERSE'],
  [245, 'X-VERSE-X'],
  [250, 'Mate'],
]

const ONGEKI_GENERATIONS: ReadonlyArray<readonly [number, string]> = [
  [1000, 'O.N.G.E.K.I.'],
  [1005, 'PLUS'],
  [1010, 'SUMMER'],
  [1015, 'SUMMER PLUS'],
  [1020, 'R.E.D.'],
  [1025, 'R.E.D. PLUS'],
  [1030, 'bright'],
  [1035, 'bright MEMORY'],
  [1040, 'bright MEMORY Act.2'],
  [1045, 'bright MEMORY Act.3'],
  [1050, 'Re:Fresh'],
  [1060, 'Re:Fresh Act.2'],
]

const CHU3_RANK = new Map(CHU3_GENERATIONS.map(([, name], index) => [name, index]))
const ONGEKI_RANK = new Map(ONGEKI_GENERATIONS.map(([, name], index) => [name, index]))

function lookup(table: ReadonlyArray<readonly [number, string]>, code: number): string | null {
  const newest = table[table.length - 1]?.[0] ?? 0
  if (code > newest) return null
  let name: string | null = null
  for (const [at, label] of table) {
    if (at <= code) name = label
    else break
  }
  return name
}

/** "v2 2.25.00" / "2.25" -> 225. Ongeki "1.40.00" -> 140, before the 1000 offset. */
function dottedCode(text: string): number | null {
  const match = /(\d+)\.(\d{1,2})/.exec(text)
  if (!match) return null
  return Number(match[1]) * 100 + Number(match[2])
}

function chu3Code(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    if (raw >= 100 && raw < 1000 && Number.isInteger(raw)) return raw
    const dotted = dottedCode(String(raw))
    return dotted
  }
  if (typeof raw !== 'string') return null
  return dottedCode(raw.trim())
}

function ongekiCode(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    if (raw >= 1000) return Math.trunc(raw)
    const dotted = dottedCode(String(raw))
    return dotted == null ? null : 1000 + (dotted % 100)
  }
  if (typeof raw !== 'string') return null
  const text = raw.trim()
  if (/^\d{3,4}$/.test(text)) return Number(text)
  const dotted = dottedCode(text)
  return dotted == null ? null : 1000 + (dotted % 100)
}

/** Generation name for a chu3 / ongeki version stamp. Null for other games or an unknown value. */
export function gameGeneration(game: GameId, raw: unknown): string | null {
  if (raw == null || raw === '') return null
  if (game === 'chu3') {
    const code = chu3Code(raw)
    return code == null ? null : lookup(CHU3_GENERATIONS, code)
  }
  if (game === 'ongeki') {
    const code = ongekiCode(raw)
    return code == null ? null : lookup(ONGEKI_GENERATIONS, code)
  }
  return null
}

/** Catalog order, oldest first. Unknown names sort after the known generations. */
export function generationRank(game: GameId, name: string): number {
  if (game === 'chu3') return CHU3_RANK.get(name) ?? 1000
  if (game === 'ongeki') return ONGEKI_RANK.get(name) ?? 1000
  return 1000
}
