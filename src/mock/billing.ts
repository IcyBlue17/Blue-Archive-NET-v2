// Demo data for the admin billing page (/api/sdx/admin/billing*).
import type {
  SdxBillingCharge,
  SdxBillingFleetItem,
  SdxBillingRollupResp,
  SdxBillingSerialResp,
  SdxBillingState,
} from '@/api/types'

const CABS: Array<{ serial: string; gameId: string; gameVer: string; arcadeId?: number; arcadeName?: string; free?: boolean }> = [
  { serial: 'A63E01A1234', gameId: 'SDEZ', gameVer: '1.50', arcadeId: 1, arcadeName: 'Shibuya Arcade' },
  { serial: 'A63E01A1235', gameId: 'SDEZ', gameVer: '1.50', arcadeId: 1, arcadeName: 'Shibuya Arcade' },
  { serial: 'A69E01A5678', gameId: 'SDHD', gameVer: '2.30', arcadeId: 1, arcadeName: 'Shibuya Arcade', free: true },
  { serial: 'A69E01A5679', gameId: 'SDHD', gameVer: '2.30', arcadeId: 2, arcadeName: 'Akiba Game Center' },
  { serial: 'A72E01A9012', gameId: 'SDDT', gameVer: '1.45', arcadeId: 2, arcadeName: 'Akiba Game Center' },
  { serial: 'A63E01A4444', gameId: 'SDEZ', gameVer: '1.45' },
]

function seed(s: string): number {
  let h = 0
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return h
}

function monthsBack(n: number): Array<{ year: number; month: number }> {
  const now = new Date()
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1))
    return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 }
  })
}

function plays(serial: string, i: number): number {
  return 80 + ((seed(serial) >>> (i % 16)) % 400)
}

function state(c: (typeof CABS)[number], idx: number): SdxBillingState {
  const total = monthsBack(12).reduce((a, _, i) => a + plays(c.serial, i), 0)
  return {
    serial: c.serial,
    gameId: c.gameId,
    machineId: c.arcadeId ? 100 + idx : undefined,
    lastPlayCount: total,
    lastPlayLimit: Math.ceil((total + 1) / 1024) * 1024,
    lastCheckinAt: new Date(Date.now() - (idx + 1) * 17 * 60_000).toISOString(),
    lastIp: `203.0.113.${10 + idx}`,
    gameVer: c.gameVer,
    creditUpdatedAt: new Date(Date.now() - 86_400_000 * (idx + 2)).toISOString(),
    chuteType: 1,
    serviceType: 0,
    operationType: c.free ? 1 : 0,
    coinRate0: 1,
    coinRate1: 1,
    coinBonus: 0,
    creditRate: c.free ? 1 : 2,
    coinCountSlot0: c.free ? 0 : total * 2,
    coinCountSlot1: 0,
    coinCountSlot2: 0,
    coinCountSlot3: 0,
    coinCountSlot4: 0,
    coinCountSlot5: 0,
    coinCountSlot6: 0,
    coinCountSlot7: 0,
  }
}

export function mockBillingFleet(q: string, gameId: string): SdxBillingFleetItem[] {
  const needle = q.trim().toLowerCase()
  return CABS.map((c, idx) => ({ c, s: state(c, idx) }))
    .filter(({ c }) => !gameId || c.gameId === gameId)
    .filter(
      ({ c, s }) =>
        !needle ||
        c.serial.toLowerCase().includes(needle.replace(/-/g, '')) ||
        c.gameId.toLowerCase().includes(needle) ||
        (c.arcadeName ?? '').toLowerCase().includes(needle) ||
        s.lastIp.includes(needle),
    )
    .map(({ c, s }) => ({
      serial: s.serial,
      gameId: s.gameId,
      machineId: s.machineId,
      arcadeId: c.arcadeId,
      arcadeName: c.arcadeName,
      lastPlayCount: s.lastPlayCount,
      lastPlayLimit: s.lastPlayLimit,
      lastCheckinAt: s.lastCheckinAt,
      lastIp: s.lastIp,
      gameVer: s.gameVer,
      operationType: s.operationType,
      creditRate: s.creditRate,
      monthPlayCount: plays(c.serial, 0),
    }))
}

export function mockBillingRollup(gameId: string): SdxBillingRollupResp {
  const items: SdxBillingRollupResp['items'] = []
  monthsBack(12).forEach(({ year, month }, i) => {
    const byGame = new Map<string, { cabinets: number; playCount: number }>()
    for (const c of CABS) {
      if (gameId && c.gameId !== gameId) continue
      const cur = byGame.get(c.gameId) ?? { cabinets: 0, playCount: 0 }
      cur.cabinets++
      cur.playCount += plays(c.serial, i)
      byGame.set(c.gameId, cur)
    }
    for (const [g, v] of [...byGame.entries()].sort()) items.push({ year, month, gameId: g, ...v })
  })
  return { items, totalPlays: items.reduce((a, r) => a + r.playCount, 0) }
}

function charges(serial: string): SdxBillingCharge[] {
  const c = CABS.find((x) => x.serial === serial)
  if (!c) return []
  return Array.from({ length: 120 }, (_, i) => {
    const id = 10_000 + seed(serial) % 1000 * 200 + (120 - i)
    const at = new Date(Date.now() - i * 23 * 60_000).toISOString()
    return {
      id,
      serial,
      gameId: c.gameId,
      gameVer: c.gameVer,
      recordNo: 120 - i,
      playCount: 5000 - i,
      playLimit: 5120,
      productCode: 0x00000001,
      productCount: 1,
      funcType: 0,
      playerNumber: (i % 2) + 1,
      tracedAt: at,
      createdAt: at,
    }
  })
}

export function mockBillingSerial(serial: string, limit: number): SdxBillingSerialResp | null {
  const idx = CABS.findIndex((x) => x.serial === serial)
  if (idx < 0) return { serial, states: [], months: {}, charges: [] }
  const c = CABS[idx]
  return {
    serial,
    states: [state(c, idx)],
    months: { [c.gameId]: monthsBack(12).map((m, i) => ({ ...m, playCount: plays(serial, i) })) },
    charges: charges(serial).slice(0, limit > 0 ? limit : 100),
  }
}

export function mockBillingCharges(serial: string, before: number, limit: number) {
  const all = charges(serial).filter((c) => !before || c.id < before)
  const items = all.slice(0, limit)
  return { serial, items, nextBefore: items.length >= limit ? items[items.length - 1].id : null }
}

export function mockBillingCounts() {
  return {
    billingTrackedCabinets: CABS.length,
    billingMonthPlays: CABS.reduce((a, c) => a + plays(c.serial, 0), 0),
  }
}
