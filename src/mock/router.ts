import type { Chu3TeamCourse, Chu3TeamCourseRanking, Chu3TeamCourseTrack } from '@/api/types'
import type { GameId } from '@/lib/config'
import { isGameId } from '@/lib/config'
import { avatarSvg } from './art'
import { mockBillingCharges, mockBillingCounts, mockBillingFleet, mockBillingRollup, mockBillingSerial } from './billing'
import { getCardSummaryForMock, getMockState, MOCK_TOKEN, saveMockState } from './state'
import { catalogWithExtras, mockProfileRoute, mockRecent, mockStatsPublic, mockSummary, mockTrend, mockUserMusic } from './profileHistory'

function paginate<T>(items: T[], page: number, size: number) {
  const safeSize = Math.max(1, size)
  const safePage = Math.max(0, page)
  const start = safePage * safeSize
  return {
    items: items.slice(start, start + safeSize),
    total: items.length,
    page: safePage,
    size: safeSize,
    totalPages: Math.max(1, Math.ceil(items.length / safeSize)),
  }
}

function addAudit(action: string, targetType: string, targetId: string, reason?: string) {
  const s = getMockState()
  s.adminAudit.unshift({
    id: ++s.nextId,
    actorAuId: s.me.auId ?? 1001,
    actorName: s.me.username,
    action,
    targetType,
    targetId,
    reason,
    ip: '127.0.0.1',
    createdAt: new Date().toISOString(),
  })
}

type MockState = ReturnType<typeof getMockState>

/** A player's game profile (user-detail): the demo user's real loadout, a seeded avatar for others. */
function mockUserDetail(state: MockState, game: GameId, username: string): Record<string, unknown> {
  const base = {
    userName: username === state.me.username ? state.gameSummary[game].name : username,
    playerRating: state.gameSummary[game].rating,
    highestRating: state.gameSummary[game].ratingHighest,
    classRank: game === 'mai2' ? state.mai2FriendBattle.classRank : 10,
    courseRank: 8,
    playCount: state.gameSummary[game].plays,
  }
  // Shiroko has no game save, so the account avatar stays the monogram.
  if (username === 'shiroko') return base
  // Yuuka has no CHUNITHM or maimai save; the default avatar is the ongeki (mu3) card.
  if (username === 'yuuka' && game !== 'ongeki') return base
  if (username === state.me.username) {
    if (game === 'chu3') {
      const u = state.chu3UserBox.user
      return { ...base, characterId: u.characterId, nameplateId: u.nameplateId, trophyId: u.trophyId, frameId: u.frameId }
    }
    if (game === 'mai2') {
      const u = state.mai2UserBox.user
      return { ...base, iconId: u.iconId, plateId: u.plateId, titleId: u.titleId, partnerId: u.partnerId, frameId: u.frameId }
    }
    if (game === 'ongeki') {
      return {
        ...base,
        cardId: state.ongekiUserBox.user.cardId,
        characterId: state.ongekiUserBox.user.characterId,
        nameplateId: state.ongekiUserBox.user.nameplateId,
        trophyId: state.ongekiUserBox.user.trophyId,
      }
    }
    return base
  }
  let seed = 0
  for (const ch of username) seed = (seed * 33 + ch.charCodeAt(0)) | 0
  const n = Math.abs(seed) % 8
  if (game === 'chu3') return { ...base, characterId: 101 + n }
  if (game === 'mai2') return { ...base, iconId: 101 + n }
  if (game === 'ongeki') return { ...base, cardId: 1001, characterId: 1000 + n }
  return base
}

/** Best score per chart (music/query); `ids` null or empty means every chart. */
function mockMusicRows(state: MockState, game: GameId, ids: Set<number> | null): unknown[] {
  if (game !== 'wacca') {
    // Seeded rows (edited by the claim pages) win over rows derived from the demo history.
    const seeded = (game === 'mai2' ? state.mai2Music : game === 'chu3' ? state.chu3Music : state.ongekiMusic) as Array<{ musicId: number; level: number }>
    const seen = new Set(seeded.map((r) => `${r.musicId}:${r.level}`))
    const derived = (mockUserMusic(state, game, ids) as Array<{ musicId: number; level: number }>).filter((r) => !seen.has(`${r.musicId}:${r.level}`))
    const own = ids && ids.size > 0 ? seeded.filter((r) => ids.has(r.musicId)) : seeded
    return [...own, ...derived]
  }
  const list = state.waccaMusic
  return ids && ids.size > 0 ? list.filter((r) => ids.has(r.musicId)) : list
}

export async function mockDispatch(
  method: string,
  pathWithQuery: string,
  body?: unknown,
): Promise<unknown> {
  const state = getMockState()
  const [pathname, qs = ''] = pathWithQuery.split('?')
  const params = new URLSearchParams(qs)
  const m = method.toUpperCase()
  const payload = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>

  // ── Static game data (/d/{game}/00/*.json) ─────────────────────────────────
  const staticMatch = pathname.match(/^\/d\/(mai2|chu3|ongeki|wacca)\/00\/(all-music|all-items)\.json$/)
  if (staticMatch) {
    const game = staticMatch[1] as GameId
    if (staticMatch[2] === 'all-music') return catalogWithExtras(state, game)
    return { items: [] }
  }

  // ── 1. Auth (/api/sdx/auth/*) & current user (/api/sdx/me/*) ──────────────
  if (pathname === '/api/sdx/auth/login') return { token: MOCK_TOKEN }
  if (pathname === '/api/sdx/auth/register') return { token: MOCK_TOKEN, emailConfirmRequired: false }
  if (pathname === '/api/sdx/auth/passkey/verify') return { token: MOCK_TOKEN }
  if (pathname === '/api/sdx/auth/passkey/options') {
    return { challenge: 'mock-challenge', timeout: 120000, rpId: 'localhost', userVerification: 'preferred', allowCredentials: [] }
  }
  if (pathname === '/api/sdx/auth/oauth/providers') return { items: ['discord', 'github'] }
  if (pathname.startsWith('/api/sdx/auth/')) return null // logout, password, email: 204
  if (pathname === '/api/sdx/me') {
    if (m === 'PATCH') {
      const str = (k: string) => (typeof payload[k] === 'string' ? (payload[k] as string) : undefined)
      if (str('displayName') !== undefined) state.me.displayName = str('displayName')!
      if (str('profileLocation') !== undefined) state.me.profileLocation = str('profileLocation')!
      if (str('profileBio') !== undefined) state.me.profileBio = str('profileBio')!
      if (str('country') !== undefined) state.me.country = str('country')!
      if (typeof payload.optOutOfLeaderboard === 'boolean') state.me.optOutOfLeaderboard = payload.optOutOfLeaderboard
      if (payload.regionId != null) state.me.region = String(payload.regionId)
      saveMockState()
    }
    if (m === 'DELETE') return null
    return { ...state.me, isAdmin: true }
  }
  if (pathname === '/api/sdx/me/password') return null
  if (pathname === '/api/sdx/me/avatar') {
    if (typeof FormData !== 'undefined' && body instanceof FormData) {
      const file = body.get('file')
      if (file instanceof File) {
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader()
          reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
          reader.onerror = () => resolve('')
          reader.readAsDataURL(file)
        })
        if (dataUrl) {
          state.me.profilePicture = dataUrl
          saveMockState()
        }
      }
    }
    return { profilePicture: state.me.profilePicture ?? '' }
  }

  // Keychips
  const toKeychip = (id: string) => {
    const n = id.replace(/[\s-]+/g, '').toUpperCase()
    return { keychipId: `${n.slice(0, 4)}-${n.slice(4)}`, serial: n, short: n.slice(0, 11) }
  }
  if (pathname === '/api/sdx/me/keychips') {
    if (m === 'POST') {
      const raw = String(payload.keychipId ?? '')
      let id = `A63E-${String(Math.floor(1000000 + Math.random() * 8999999))}1337`
      if (raw) {
        const n = raw.replace(/[\s-]+/g, '').toUpperCase()
        if (!/^A[0-9A-Z]{14}$/.test(n)) throw new Error('Invalid keychip format')
        id = `${n.slice(0, 4)}-${n.slice(4)}`
      }
      if (!state.keychips.includes(id)) {
        state.keychips.push(id)
        saveMockState()
      }
      return toKeychip(id)
    }
    return { items: state.keychips.map(toKeychip) }
  }
  const keychipDel = pathname.match(/^\/api\/sdx\/me\/keychips\/([^/]+)$/)
  if (keychipDel) {
    const serial = decodeURIComponent(keychipDel[1]).replace(/[\s-]+/g, '').toUpperCase()
    state.keychips = state.keychips.filter((k) => k.replace(/[\s-]+/g, '').toUpperCase() !== serial)
    saveMockState()
    return null
  }

  // Bot binding
  if (pathname === '/api/sdx/me/bot') {
    if (m === 'DELETE') {
      state.botBinding = null
      saveMockState()
      return null
    }
    return { binding: state.botBinding }
  }
  if (pathname === '/api/sdx/me/bot/code') {
    return { code: '492018', expiresAt: Date.now() + 600_000 }
  }

  // OAuth & Passkey
  if (pathname === '/api/sdx/me/oauth') return { items: state.oauthAccounts }
  const oauthDel = pathname.match(/^\/api\/sdx\/me\/oauth\/([^/]+)$/)
  if (oauthDel) {
    const provider = decodeURIComponent(oauthDel[1])
    state.oauthAccounts = state.oauthAccounts.filter((a) => a.provider !== provider)
    saveMockState()
    return null
  }
  if (pathname === '/api/sdx/me/passkeys/options') {
    return { challenge: 'mock-challenge', rp: { id: 'localhost', name: 'SorutoDX' }, user: { id: 'AQ', name: state.me.username, displayName: state.me.displayName }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }] }
  }
  if (pathname === '/api/sdx/me/passkeys') {
    if (m === 'POST') {
      const row = { credentialId: `mock-${Date.now()}`, label: String(payload.label ?? 'Passkey'), createdAt: new Date().toISOString() }
      state.passkeys.push(row)
      saveMockState()
      return row
    }
    return { items: state.passkeys }
  }
  const passkeyDel = pathname.match(/^\/api\/sdx\/me\/passkeys\/([^/]+)$/)
  if (passkeyDel) {
    const cid = decodeURIComponent(passkeyDel[1])
    state.passkeys = state.passkeys.filter((p) => p.credentialId !== cid)
    saveMockState()
    return null
  }

  // Game settings
  if (pathname === '/api/sdx/me/settings') {
    if (m === 'PATCH') {
      for (const [key, raw] of Object.entries(payload)) {
        const item = state.settings.find((x) => x.key === key)
        if (!item) continue
        const v = raw == null ? '' : String(raw)
        item.value = item.type === 'boolean' ? v === 'true' : item.type === 'number' ? Number(v) : v
      }
      saveMockState()
    }
    return { items: state.settings }
  }

  // ── 2. Cards, Bridge & Transfer ────────────────────────────────────────────
  if (pathname === '/api/sdx/me/games' && m === 'GET') return getCardSummaryForMock(state)
  if (pathname === '/api/sdx/me/cards' && m === 'GET') return { items: state.me.cards ?? [] }
  if (pathname === '/api/sdx/me/cards/preview' && m === 'POST') {
    const cardId = String(payload.cardId ?? '') || state.me.cards?.[0]?.luid || ''
    const card = state.me.cards?.find((c) => c.luid === cardId) ?? {
      id: ++state.nextId,
      extId: 100199,
      luid: cardId,
      registerTime: new Date().toISOString(),
      accessTime: new Date().toISOString(),
      isGhost: false,
      rankingBanned: false,
    }
    return { card, summary: getCardSummaryForMock(state) }
  }
  if (pathname === '/api/sdx/me/cards' && m === 'POST') {
    const cardId = String(payload.cardId ?? '').replace(/\s+/g, '')
    let card = state.me.cards?.find((c) => c.luid === cardId)
    if (cardId && !card) {
      card = {
        id: ++state.nextId,
        extId: 100100 + (state.me.cards?.length ?? 0) + 1,
        luid: cardId,
        registerTime: new Date().toISOString(),
        accessTime: new Date().toISOString(),
        isGhost: false,
        rankingBanned: false,
      }
      state.me.cards = [...(state.me.cards ?? []), card]
      saveMockState()
    }
    return card ?? null
  }
  const unlinkMatch = pathname.match(/^\/api\/sdx\/me\/cards\/([^/]+)$/)
  if (unlinkMatch && m === 'DELETE') {
    const cardId = decodeURIComponent(unlinkMatch[1])
    state.me.cards = (state.me.cards ?? []).filter((c) => c.luid !== cardId)
    saveMockState()
    return null
  }
  if (pathname === '/api/sdx/card/spad0') {
    const accessCode = '01145140998877665544'
    if (payload.bindToUser && !state.me.cards?.some((c) => c.luid === accessCode)) {
      state.me.cards = [
        ...(state.me.cards ?? []),
        {
          id: ++state.nextId,
          extId: 100198,
          luid: accessCode,
          registerTime: new Date().toISOString(),
          accessTime: new Date().toISOString(),
          isGhost: false,
          rankingBanned: false,
        },
      ]
      saveMockState()
    }
    return {
      accessCode,
      companyCode: 1,
      idm: '012E456789ABCDEF',
      dfc: 0,
      registered: true,
      linked: Boolean(payload.bindToUser),
    }
  }
  if (pathname === '/api/v2/bridge/status') return state.sdgbStatus
  if (pathname === '/api/v2/bridge/forwards') return state.sdgbForwards
  if (pathname === '/api/v2/bridge/qr-login') {
    const accessCode = '01145140191981000001'
    state.sdgbForwards.unshift({
      id: ++state.nextId,
      api: 'QrLoginApi',
      succeeded: true,
      detail: '200 OK (38ms)',
      officialUserId: 9012441,
      createdAt: new Date().toISOString(),
    })
    saveMockState()
    return { accessCode }
  }
  if (pathname === '/api/sdx/transfer/check') return { gameUrl: 'http://demo.sorutodx.invalid/g/', userId: 10001 }
  if (pathname === '/api/sdx/transfer/push') return null
  const saveMatch = pathname.match(/^\/api\/sdx\/me\/games\/([^/]+)\/(export|import)$/)
  if (saveMatch && isGameId(saveMatch[1])) {
    const game = saveMatch[1]
    if (saveMatch[2] === 'export' && m === 'GET') {
      return { game, exportedAt: new Date().toISOString(), summary: state.gameSummary[game] }
    }
    if (saveMatch[2] === 'import' && m === 'POST') return null
  }

  // ── CHUNITHM nationwide per-song stats (/api/sdx/game/chu3/music-stats[/{musicId}]) ────
  if (pathname === '/api/sdx/game/chu3/music-stats') {
    return Object.fromEntries(Object.keys(state.musicCatalog.chu3).map((id, i) => [id, { plays: 90 + i * 27, players: 31 + i * 7 }]))
  }
  const chu3Stats = pathname.match(/^\/api\/sdx\/game\/chu3\/music-stats\/(\d+)$/)
  if (chu3Stats) {
    const musicId = Number(chu3Stats[1])
    const mine = state.chu3Music.filter((row) => row.musicId === musicId)
    const names = [
      ['hina', 'HINA', 1002],
      ['arisu', 'ARISU', 1003],
      ['yuuka', 'YUUKA', 1004],
      ['noa', 'NOA', 1005],
      ['koyuki', 'KOYUKI', 1006],
      ['mika', 'MIKA', 1007],
    ] as const
    const levels = [0, 1, 2, 3].map((level) => {
      const top = 1010000 - level * 900 - (musicId % 7) * 350
      const myRow = mine.find((row) => row.level === level)
      type Entry = { rank: number; anonymous: boolean; username?: string; userName?: string; profilePicture?: string; characterId?: number; scoreMax: number; scoreRank: number; isFullCombo: boolean; isAllJustice: boolean }
      const board: Entry[] = names.map(([username, userName, seed], i) => ({
        rank: i + 1,
        anonymous: i === 3,
        ...(i === 3 ? {} : { username, userName, profilePicture: avatarSvg(seed, userName.slice(0, 2)), characterId: 100 + i }),
        scoreMax: Math.max(800000, top - i * (2100 + level * 300)),
        scoreRank: i < 2 ? 13 : i < 4 ? 12 : 11,
        isFullCombo: i < 4,
        isAllJustice: i === 0 && level >= 2,
      }))
      if (myRow) {
        const myRank = board.filter((e) => e.scoreMax > myRow.scoreMax).length + 1
        board.splice(myRank - 1, 0, {
          rank: myRank,
          anonymous: false,
          username: state.me.username,
          userName: state.gameSummary.chu3.name ?? 'SENSEI',
          profilePicture: state.me.profilePicture ?? undefined,
          characterId: 1,
          scoreMax: myRow.scoreMax,
          scoreRank: myRow.scoreRank,
          isFullCombo: Boolean(myRow.isFullCombo),
          isAllJustice: Boolean(myRow.isAllJustice),
        })
        board.forEach((e, i) => (e.rank = i + 1))
      }
      const players = 40 + level * 12 + (musicId % 5)
      return {
        level,
        plays: players * 3 + 7,
        players,
        avgScore: 968000 + level * 4000,
        maxScore: board[0].scoreMax,
        fullCombos: 9 + level * 2,
        allJustices: level >= 2 ? 2 : 0,
        scoreRanks: { '13': 4, '12': 8, '11': 10, '10': 12 },
        ...(myRow ? { myRank: board.findIndex((e) => e.username === state.me.username) + 1 } : {}),
        leaderboard: board.slice(0, Number(params.get('limit') || 20)),
      }
    })
    return { musicId, levels }
  }

  // ── delete a claimed chart (DELETE /api/sdx/game/{game}/claims/{musicId}/{level}) ──
  const claimDeleteNew = pathname.match(/^\/api\/sdx\/game\/(mai2|chu3)\/claims\/(\d+)\/(\d+)$/)
  const claimDelete = claimDeleteNew && m === 'DELETE' ? claimDeleteNew : pathname.match(/^\/api\/sdx\/game\/(chu3)\/claim\/delete$/)
  if (claimDelete && (m === 'POST' || m === 'DELETE')) {
    const game = claimDelete[1] as 'mai2' | 'chu3'
    const req = (
      claimDeleteNew
        ? { musicId: Number(claimDeleteNew[2]), level: Number(claimDeleteNew[3]), deletePlaylogs: params.get('deletePlaylogs') === 'true' }
        : (body ?? {})
    ) as { musicId?: number; level?: number; deletePlaylogs?: boolean }
    const musicId = Number(req.musicId ?? 0)
    const level = Number(req.level ?? 0)
    const drop = game === 'chu3' ? 20 : 35
    const ratingBefore = state.gameSummary[game].rating
    const ratingAfter = Math.max(0, ratingBefore - drop)
    if (game === 'mai2') {
      if (!state.mai2ClaimLog) state.mai2ClaimLog = []
      const idx = state.mai2Music.findIndex((row) => row.musicId === musicId && row.level === level)
      if (idx < 0) throw new Error('No score on this chart')
      const cur = state.mai2Music[idx]
      state.mai2Music.splice(idx, 1)
      let deletedPlaylogs = 0
      if (req.deletePlaylogs) {
        const beforeLen = state.gameRecents.mai2.length
        state.gameRecents.mai2 = state.gameRecents.mai2.filter((row) => !(row.musicId === musicId && row.level === level))
        deletedPlaylogs = beforeLen - state.gameRecents.mai2.length
      }
      state.gameSummary.mai2.rating = ratingAfter
      state.mai2ClaimLog.unshift({
        id: ++state.nextId,
        createdAt: new Date().toISOString(),
        musicId,
        level,
        beforeAchievement: cur.achievement,
        afterAchievement: 0,
        beforeScoreRank: cur.scoreRank,
        afterScoreRank: 0,
        beforeComboStatus: cur.comboStatus,
        afterComboStatus: 0,
        beforeSyncStatus: cur.syncStatus,
        afterSyncStatus: 0,
        beforeDeluxscore: cur.deluxscoreMax,
        afterDeluxscore: 0,
        ratingBefore,
        ratingAfter,
        wasNew: false,
        playlogId: 0,
      })
      saveMockState()
      return {
        deleted: true,
        musicId,
        level,
        before: {
          musicId,
          level,
          achievement: cur.achievement,
          scoreRank: cur.scoreRank,
          comboStatus: cur.comboStatus,
          syncStatus: cur.syncStatus,
          deluxscoreMax: cur.deluxscoreMax,
          playCount: cur.playCount,
          chartRating: null,
        },
        deletedPlaylogs,
        ratingBefore,
        ratingAfter,
        ratingRecomputed: true,
      }
    }
    if (!state.chu3ClaimLog) state.chu3ClaimLog = []
    const idx = state.chu3Music.findIndex((row) => row.musicId === musicId && row.level === level)
    if (idx < 0) throw new Error('No score on this chart')
    const cur = state.chu3Music[idx]
    state.chu3Music.splice(idx, 1)
    let deletedPlaylogs = 0
    if (req.deletePlaylogs) {
      const beforeLen = state.gameRecents.chu3.length
      state.gameRecents.chu3 = state.gameRecents.chu3.filter((row) => !(row.musicId === musicId && row.level === level))
      deletedPlaylogs = beforeLen - state.gameRecents.chu3.length
    }
    state.gameSummary.chu3.rating = ratingAfter
    state.chu3ClaimLog.unshift({
      id: ++state.nextId,
      createdAt: new Date().toISOString(),
      musicId,
      level,
      beforeScore: cur.scoreMax,
      afterScore: 0,
      beforeFullCombo: Boolean(cur.isFullCombo),
      afterFullCombo: false,
      beforeAllJustice: Boolean(cur.isAllJustice),
      afterAllJustice: false,
      ratingBefore,
      ratingAfter,
      wasNew: false,
    })
    saveMockState()
    return {
      deleted: true,
      musicId,
      level,
      before: {
        musicId,
        level,
        score: cur.scoreMax,
        rank: cur.scoreRank,
        isFullCombo: Boolean(cur.isFullCombo),
        isAllJustice: Boolean(cur.isAllJustice),
        chartRating: null,
      },
      deletedPlaylogs,
      ratingBefore,
      ratingAfter,
      ratingRecomputed: true,
    }
  }

  // ── maimai DX score claim (/api/sdx/game/mai2/claim/* and /claims) ─────────
  const mai2Claim = pathname.match(/^\/api\/sdx\/game\/mai2\/(claim\/overview|claim\/preview|claims)$/)
  if (mai2Claim) {
    const action =
      mai2Claim[1] === 'claims' ? (m === 'POST' ? 'save' : 'log') : mai2Claim[1].replace('claim/', '')
    const state = getMockState()
    if (!state.mai2ClaimLog) state.mai2ClaimLog = []
    const rankOf = (achievement: number) => {
      const pct = achievement / 10000
      const cuts = [50, 60, 70, 75, 80, 90, 94, 97, 98, 99, 99.5, 100, 100.5]
      let rank = 0
      for (const cut of cuts) {
        if (pct + 1e-9 >= cut) rank += 1
        else break
      }
      return Math.min(rank, 13)
    }
    const scoreOut = (musicId: number, level: number, achievement: number, comboStatus: number, syncStatus: number, deluxscoreMax: number, playCount: number) => ({
      musicId,
      level,
      achievement,
      scoreRank: rankOf(achievement),
      comboStatus,
      syncStatus,
      deluxscoreMax,
      playCount,
      chartRating: null as number | null,
    })
    if (action === 'overview') {
      const rating = state.gameSummary.mai2.rating
      const best35Total = Math.round(rating * 0.71)
      return {
        userName: state.gameSummary.mai2.name,
        playerRating: rating,
        highestRating: state.gameSummary.mai2.ratingHighest,
        lastVersion: state.gameSummary.mai2.lastVersion || '1.45.00',
        music: state.mai2Music.map((m) => scoreOut(m.musicId, m.level, m.achievement, m.comboStatus, m.syncStatus, m.deluxscoreMax, m.playCount)),
        rating: {
          playerRating: rating,
          best35Total,
          best15Total: rating - best35Total,
          recomputed: true,
        },
        maxAchievement: 1010000,
        levels: [0, 1, 2, 3, 4],
      }
    }
    if (action === 'log') {
      return paginate(state.mai2ClaimLog, Number(params.get('page') ?? 0), Number(params.get('size') ?? 50) || 50)
    }
    const req = (body ?? {}) as {
      musicId?: number
      level?: number
      achievement?: number
      comboStatus?: number
      syncStatus?: number
      deluxscoreMax?: number
      playCount?: number
    }
    const musicId = Number(req.musicId ?? 0)
    const level = Number(req.level ?? 3)
    const achievement = Number(req.achievement ?? 0)
    const comboStatus = Number(req.comboStatus ?? 0)
    const syncStatus = Number(req.syncStatus ?? 0)
    const cur = state.mai2Music.find((m) => m.musicId === musicId && m.level === level) ?? null
    const deluxscoreMax = req.deluxscoreMax != null ? Number(req.deluxscoreMax) : (cur?.deluxscoreMax ?? 0)
    const playCount = cur ? cur.playCount + Math.max(1, Number(req.playCount ?? 1)) : Math.max(1, Number(req.playCount ?? 1))
    const before = cur ? scoreOut(cur.musicId, cur.level, cur.achievement, cur.comboStatus, cur.syncStatus, cur.deluxscoreMax, cur.playCount) : null
    const after = scoreOut(musicId, level, achievement, comboStatus, syncStatus, deluxscoreMax, playCount)
    const ratingBefore = state.gameSummary.mai2.rating
    const ratingAfter = ratingBefore + Math.max(0, Math.round((achievement - (cur?.achievement ?? 0)) / 50000))
    const dryRun = action === 'preview'
    let playlogId = 0
    if (!dryRun) {
      if (cur) {
        cur.achievement = achievement
        cur.scoreRank = after.scoreRank
        cur.comboStatus = comboStatus
        cur.syncStatus = syncStatus
        cur.deluxscoreMax = deluxscoreMax
        cur.playCount = playCount
      } else {
        state.mai2Music.push({ musicId, level, playCount, achievement, deluxscoreMax, scoreRank: after.scoreRank, comboStatus, syncStatus })
      }
      state.gameSummary.mai2.rating = ratingAfter
      if (ratingAfter > state.gameSummary.mai2.ratingHighest) state.gameSummary.mai2.ratingHighest = ratingAfter
      playlogId = ++state.nextId
      state.mai2ClaimLog.unshift({
        id: ++state.nextId,
        createdAt: new Date().toISOString(),
        musicId,
        level,
        beforeAchievement: before?.achievement ?? 0,
        afterAchievement: achievement,
        beforeScoreRank: before?.scoreRank ?? 0,
        afterScoreRank: after.scoreRank,
        beforeComboStatus: before?.comboStatus ?? 0,
        afterComboStatus: comboStatus,
        beforeSyncStatus: before?.syncStatus ?? 0,
        afterSyncStatus: syncStatus,
        beforeDeluxscore: before?.deluxscoreMax ?? 0,
        afterDeluxscore: deluxscoreMax,
        ratingBefore,
        ratingAfter,
        wasNew: !before,
        playlogId,
      })
      saveMockState()
    }
    return {
      created: !before,
      dryRun,
      musicId,
      level,
      before,
      after,
      ratingBefore,
      ratingAfter,
      ratingRecomputed: true,
      playlogId: dryRun ? null : playlogId,
    }
  }

  // ── Public users (/api/sdx/users/{username}[/games|/avatar]) ───────────────
  const usersMatch = pathname.match(/^\/api\/sdx\/users\/([^/]+)(?:\/(games|avatar))?$/)
  if (usersMatch) {
    const uname = decodeURIComponent(usersMatch[1])
    const isMe = uname === state.me.username
    const found = state.adminUsers.find((u) => u.username === uname)
    if (usersMatch[2] === 'avatar') {
      for (const g of ['chu3', 'mai2', 'ongeki', 'wacca'] as GameId[]) {
        const d = mockUserDetail(state, g, uname)
        const ids = Object.fromEntries(['iconId', 'characterId', 'cardId'].filter((k) => Number(d[k]) > 0).map((k) => [k, d[k]]))
        if (Object.keys(ids).length > 0) return { game: g, ...ids }
      }
      return null
    }
    if (!isMe && !found) throw new Error('User not found')
    if (usersMatch[2] === 'games') {
      const sum = getCardSummaryForMock(state) as Record<string, Record<string, unknown> | null>
      if (isMe || mockStatsPublic(state, uname)) return sum
      return Object.fromEntries(
        Object.entries(sum).map(([g, v]) => [g, v ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'rating')) : v]),
      )
    }
    const u = isMe ? state.me : found!
    return {
      username: u.username,
      displayName: u.displayName,
      profilePicture: u.profilePicture,
      profileBio: isMe ? state.me.profileBio : `${u.displayName} · SorutoDX`,
      profileLocation: isMe ? state.me.profileLocation : found!.region,
      country: u.country,
      regTime: u.regTime,
    }
  }

  // ── maimai DX (/api/sdx/game/mai2/*) ───────────────────────────────────────
  const mai2Sdx = pathname.match(/^\/api\/sdx\/game\/mai2\/(.+)$/)
  if (mai2Sdx) {
    const sub = mai2Sdx[1]
    const seg = sub.split('/')
    const route = `${m} ${seg.map((s, i) => (i > 0 && /^\d+$/.test(s) ? ':id' : s)).join('/')}`
    const id = Number(seg.find((s, i) => i > 0 && /^\d+$/.test(s)) ?? 0)
    if (route === 'POST import/lxns') {
      return {
        playerName: state.me.displayName,
        friendCodeUsed: 123456789,
        lxnsRating: 14321,
        scoresFetched: 120,
        scoresInserted: 12,
        scoresUpdated: 20,
        scoresUnchanged: 86,
        scoresSkipped: 2,
        currentRating: 14350,
        highestRating: 14350,
        warnings: [],
      }
    }
    if (route === 'GET box') return state.mai2UserBox
    if (route === 'GET photos') return { items: state.mai2Photos.map((p) => p.fileName) }
    if (route === 'GET portrait') {
      return {
        hasPortrait: state.mai2Portrait.hasPortrait,
        updatedAtMs: state.mai2Portrait.updatedAtMs,
        dataUrl: (state.mai2Portrait as { dataUrl?: string }).dataUrl,
      }
    }
    if (route === 'PUT portrait') {
      let dataUrl: string | undefined
      if (typeof FormData !== 'undefined' && body instanceof FormData) {
        const file = body.get('file')
        if (file instanceof File) {
          dataUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader()
            reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
            reader.onerror = () => resolve('')
            reader.readAsDataURL(file)
          })
        }
      }
      state.mai2Portrait.hasPortrait = true
      state.mai2Portrait.updatedAtMs = Date.now()
      if (dataUrl) {
        ;(state.mai2Portrait as { dataUrl?: string }).dataUrl = dataUrl
      }
      saveMockState()
      return { hasPortrait: true, updatedAtMs: state.mai2Portrait.updatedAtMs }
    }
    if (route === 'GET music-stats') {
      return Object.fromEntries(Object.keys(state.musicCatalog.mai2).map((mid, i) => [mid, { plays: 120 + i * 35, players: 40 + i * 9 }]))
    }
    if (route === 'GET music-stats/:id') {
      const musicId = Number(seg[1]) || 11521
      return {
        musicId,
        levels: [
          {
            level: 3,
            plays: 420,
            players: 86,
            avgAchievement: 1001840,
            maxAchievement: 1009940,
            scoreRanks: { 'SSS+': 28, SSS: 34, 'SS+': 16, SS: 8 },
            comboStatuses: { AP: 12, FC: 31 },
            syncStatuses: { FDX: 8 },
            myRank: 3,
            leaderboard: [
              { rank: 1, username: 'hina', userName: 'Hina', profilePicture: avatarSvg(1002, 'HI'), iconId: 102, anonymous: false, achievement: 1009940, deluxscoreMax: 2890, comboStatus: 3, syncStatus: 2, scoreRank: 13 },
              { rank: 2, username: 'arisu', userName: 'Arisu', profilePicture: avatarSvg(1003, 'AR'), iconId: 103, anonymous: false, achievement: 1008410, deluxscoreMax: 2790, comboStatus: 2, syncStatus: 1, scoreRank: 13 },
              { rank: 3, username: 'sora', userName: 'Sora', profilePicture: state.me.profilePicture, iconId: 101, anonymous: false, achievement: 1006821, deluxscoreMax: 2680, comboStatus: 1, syncStatus: 0, scoreRank: 13 },
            ],
          },
        ],
      }
    }
    if (route === 'GET rivals') return { items: state.mai2Rivals }
    if (route === 'POST rivals') {
      const uname = String(payload.username || 'shiroko')
      const entry = {
        rivalId: ++state.nextId,
        username: uname,
        userName: uname.charAt(0).toUpperCase() + uname.slice(1),
        playerRating: 15600,
        highestRating: 15650,
        iconId: 104,
        plateId: 10,
        titleId: 20,
        lastPlayDate: new Date().toISOString(),
      }
      if (state.mai2Rivals.length >= 3) throw new Error('Rival list is full')
      state.mai2Rivals.push(entry)
      saveMockState()
      return entry
    }
    if (route === 'DELETE rivals/:id') {
      state.mai2Rivals = state.mai2Rivals.filter((r) => r.rivalId !== id)
      saveMockState()
      return null
    }
    if (route === 'GET rivals/:id/compare') {
      const rival = state.mai2Rivals.find((r) => r.rivalId === id) ?? state.mai2Rivals[0]
      return {
        rival,
        wins: 3,
        losses: 2,
        draws: 1,
        rows: state.mai2Music.map((mu, idx) => ({
          musicId: mu.musicId,
          level: mu.level,
          mine: { achievement: mu.achievement, deluxscoreMax: mu.deluxscoreMax, comboStatus: mu.comboStatus, syncStatus: mu.syncStatus, scoreRank: mu.scoreRank, playCount: mu.playCount },
          rival: { achievement: mu.achievement + (idx % 2 === 0 ? -1200 : 800), deluxscoreMax: mu.deluxscoreMax - 20, comboStatus: 1, syncStatus: 0, scoreRank: mu.scoreRank, playCount: mu.playCount + 2 },
          result: idx % 2 === 0 ? 'win' : 'lose',
        })),
      }
    }
    if (route === 'GET friend-battle') return state.mai2FriendBattle
    if (route === 'PUT friend-battle') {
      if (typeof payload.classRank === 'number') state.mai2FriendBattle.classRank = payload.classRank
      state.mai2FriendBattle.udemae = { ...state.mai2FriendBattle.udemae, ...payload }
      saveMockState()
      return state.mai2FriendBattle
    }
    if (route === 'GET friend-seasons') return { items: state.mai2FriendSeasons }
    if (route === 'PUT friend-seasons/:id') {
      const sid = id || 42
      const existing = state.mai2FriendSeasons.find((x) => x.seasonId === sid)
      const updated = {
        seasonId: sid,
        point: Number(payload.point ?? existing?.point ?? 1000),
        rank: Number(payload.rank ?? existing?.rank ?? 1),
        rewardGet: Boolean(payload.rewardGet ?? true),
        userName: state.me.displayName,
        recordDate: new Date().toISOString(),
      }
      if (existing) Object.assign(existing, updated)
      else state.mai2FriendSeasons.unshift(updated)
      saveMockState()
      return updated
    }
    if (route === 'GET circle' || route === 'GET circles/:id') return state.mai2Circle
    if (route === 'GET circles') return { items: state.mai2CircleRanking }
    if (route === 'GET circle/requests') return state.mai2CircleRequests
    if (route === 'PATCH circle' || route === 'POST circles') {
      const name = typeof payload.circleName === 'string' ? payload.circleName : ''
      if (name) state.mai2Circle.circleName = name
      saveMockState()
      return state.mai2Circle
    }
    if (route === 'PUT circle/class') {
      const cls = Number(payload.circleClass ?? -1)
      state.mai2Circle.classOverride = cls < 0 ? null : (cls as typeof state.mai2Circle.circleClass)
      saveMockState()
      return state.mai2Circle
    }
    if (route === 'POST circles/:id/join') {
      return { status: 'pending', id: ++state.nextId, circleId: id, circleName: state.mai2Circle.circleName, createdAt: new Date().toISOString() }
    }
    if (route === 'POST circle/requests/:id/approve' || route === 'POST circle/requests/:id/reject') {
      state.mai2CircleRequests.incoming = state.mai2CircleRequests.incoming.filter((r) => r.id !== id)
      saveMockState()
      return route.endsWith('approve') ? state.mai2Circle : null
    }
    if (route === 'POST circle/leave' || route === 'DELETE circle' || route === 'DELETE circle/requests/mine') return null
  }

  // ── Shared game routes (/api/sdx/game/{game}/*, the demo user's own data) ──
  const sdxGameMatch = pathname.match(/^\/api\/sdx\/game\/([^/]+)\/(summary|trend|music\/query|detail|options|name|ranking|playlogs\/(\d+))$/)
  if (sdxGameMatch) {
    const [, rawGame, action, playlogId] = sdxGameMatch
    const game: GameId = isGameId(rawGame) ? rawGame : 'mai2'
    if (action === 'summary') return mockSummary(state, game)
    if (action === 'trend') return { items: game === 'wacca' ? state.gameTrends[game] : mockTrend(state, game) }
    if (action === 'ranking') {
      return paginate(state.gameRankings[game] ?? [], Number(params.get('page') ?? 0), Number(params.get('size') ?? 100))
    }
    if (playlogId) {
      const log = mockRecent(state, game).find((l) => Number((l as { id?: number }).id) === Number(playlogId))
      if (!log) throw new Error('Playlog not found')
      return log
    }
    if (action === 'music/query') {
      const ids = Array.isArray(payload.musicIds) ? new Set(payload.musicIds.map(Number)) : null
      return { items: ids && ids.size > 0 ? mockMusicRows(state, game, ids) : [] }
    }
    if (action === 'detail') {
      if (m === 'PATCH') {
        for (const [field, value] of Object.entries(payload)) {
          const rawValue = String(value)
          if (game === 'chu3') {
            ;(state.chu3UserBox.user as unknown as Record<string, unknown>)[field] = Number(rawValue) || 0
          } else if (game === 'mai2') {
            const u = state.mai2UserBox.user as unknown as Record<string, unknown>
            if (field === 'charaSlot') {
              u.charaSlot = rawValue
                .split(',')
                .map((s) => Number(s.trim()) || 0)
                .slice(0, 5)
            } else {
              u[field] = Number(rawValue) || 0
            }
          } else if (game === 'ongeki') {
            ;(state.ongekiUserBox.user as unknown as Record<string, unknown>)[field] = Number(rawValue) || 0
          }
        }
        saveMockState()
      }
      return mockUserDetail(state, game, state.me.username)
    }
    if (action === 'options') {
      if (m === 'PATCH') {
        for (const [field, value] of Object.entries(payload)) state.gameOptions[game][field] = Number(value)
        saveMockState()
      }
      return state.gameOptions[game] ?? null
    }
    if (action === 'name') {
      const newName = String(payload.name ?? '') || state.gameSummary[game].name
      state.gameSummary[game].name = newName
      if (game === 'chu3') state.chu3UserBox.user.userName = newName
      if (game === 'mai2') state.mai2UserBox.user.userName = newName
      if (game === 'ongeki') state.ongekiUserBox.user.userName = newName
      saveMockState()
      return { name: newName }
    }
  }

  // ── CHUNITHM (/api/sdx/game/chu3/*) ──────────────────────────────────────
  if (pathname.startsWith('/api/sdx/game/chu3/')) {
    const sub = pathname.slice('/api/sdx/game/chu3/'.length)
    const seg = sub.split('/')
    const chu3Item = <T,>(items: T[]) => ({ items })
    if (sub === 'rivals' && m === 'GET') return chu3Item(state.chu3Rivals)
    if (sub === 'rivals' && m === 'POST') {
      const uname = String(payload.username ?? '') || 'arisu'
      const entry = { ...state.chu3Rivals[0], rivalExtId: ++state.nextId, userName: uname, isFavorite: false, addedAt: new Date().toISOString() }
      if (state.chu3Rivals.length >= 3) throw new Error('Rival list is full')
      state.chu3Rivals.push(entry)
      saveMockState()
      return entry
    }
    if (seg[0] === 'rivals' && seg.length === 2 && m === 'DELETE') {
      const id = Number(seg[1])
      state.chu3Rivals = state.chu3Rivals.filter((r) => r.rivalExtId !== id)
      saveMockState()
      return null
    }
    if (seg[0] === 'rivals' && seg[2] === 'favorite') {
      const id = Number(seg[1])
      const item = state.chu3Rivals.find((r) => r.rivalExtId === id)
      if (item) item.isFavorite = m === 'PUT'
      saveMockState()
      return m === 'PUT' ? (item ?? null) : null
    }
    if (sub === 'favorites') return state.chu3Favorites
    if (seg[0] === 'favorites' && seg.length === 3) {
      const isChara = seg[1] === 'character'
      const id = Number(seg[2])
      if (m === 'PUT') {
        const target = isChara ? state.chu3Favorites.character : state.chu3Favorites.music
        if (!target.includes(id)) target.push(id)
      } else if (isChara) {
        state.chu3Favorites.character = state.chu3Favorites.character.filter((x) => x !== id)
      } else {
        state.chu3Favorites.music = state.chu3Favorites.music.filter((x) => x !== id)
      }
      saveMockState()
      return state.chu3Favorites
    }
    if (sub === 'box') return state.chu3UserBox
    if (seg[0] === 'characters' && seg.length === 2 && m === 'PUT') {
      const characterId = Number(seg[1]) || 101
      const level = Math.min(999, Math.max(1, Number(payload.level ?? 1) || 1))
      const box = state.chu3UserBox
      const isNewUnlock = !box.characters.includes(characterId)
      if (isNewUnlock) box.characters.push(characterId)
      const existing = box.characterRows.find((r) => r.characterId === characterId)
      if (existing) existing.level = level
      else box.characterRows.push({ characterId, level })
      saveMockState()
      return { characterId, level, isNewUnlock }
    }
    if (sub === 'import/lxns' && m === 'POST') {
      return {
        playerName: state.me.displayName,
        createdLocalProfile: false,
        scoresFetched: 42,
        scoresInserted: 4,
        scoresUpdated: 8,
        scoresUnchanged: 30,
        recentsFetched: 10,
        recentsInserted: 2,
        recentsSkipped: 8,
        currentRating: 1684,
        highestRating: 1692,
        lastPlayDate: new Date().toISOString(),
        warnings: [],
      }
    }
    if (sub === 'team/course') {
      const courses = state.chu3TeamCourses
      const active = courses.find((c) => c.isActive)
      if (m === 'GET') return state.chu3Team.teamId && active ? active : null
      if (m === 'DELETE') {
        if (!active) throw new Error('Team course not found')
        const now = new Date().toISOString().slice(0, 19)
        active.isActive = false
        active.closedAt = now
        active.updatedAt = now
        saveMockState()
        return null
      }
      if (m === 'PUT') {
        if (!state.chu3Team.teamId) throw new Error('Team not found')
        const courseName = String(payload.courseName ?? '').trim()
        const ruleId = Number(payload.ruleId ?? 1000)
        const life = Number(payload.life ?? 100)
        const rawTracks = Array.isArray(payload.tracks) ? (payload.tracks as Array<Record<string, unknown>>) : []
        const tracks: Chu3TeamCourseTrack[] = [0, 1, 2].map((i) => {
          const src = rawTracks.find((tr) => Number(tr.track) === i) ?? rawTracks[i] ?? {}
          if (src.type === 'level') {
            return { track: i, type: 'level', selectLevel: Number(src.selectLevel ?? 25) }
          }
          const musicId = Number(src.musicId ?? 0)
          const title = state.musicCatalog.chu3[String(musicId)]?.name
          return { track: i, type: 'music', musicId, level: Number(src.level ?? 3), ...(title ? { title } : {}) }
        })
        const sameConfig = (c: Chu3TeamCourse) =>
          c.ruleId === ruleId &&
          c.life === life &&
          c.tracks.length === tracks.length &&
          tracks.every((tr, i) => {
            const orig = c.tracks[i]
            if (!orig || orig.type !== tr.type) return false
            if (tr.type === 'music') return orig.musicId === tr.musicId && orig.level === tr.level
            return orig.selectLevel === tr.selectLevel
          })
        const now = new Date().toISOString().slice(0, 19)
        if (active && sameConfig(active)) {
          active.courseName = courseName
          active.updatedAt = now
          saveMockState()
          return active
        }
        if (active) {
          active.isActive = false
          active.closedAt = now
          active.updatedAt = now
        }
        const orderId = Math.max(0, ...courses.map((c) => c.orderId)) + 1
        const ranking: Chu3TeamCourseRanking[] = (state.chu3Team.members ?? []).map((member) => ({
          rank: 0,
          extId: member.extId,
          userName: member.userName,
          username: member.username,
          profilePicture: member.profilePicture,
          score: 0,
          playCount: 0,
          theoryCount: 0,
          isPlayed: false,
          isClear: false,
          isFullCombo: false,
          isAllJustice: false,
        }))
        const created: Chu3TeamCourse = {
          orderId,
          courseName,
          ruleId,
          life,
          tracks,
          isActive: true,
          createdAt: now,
          updatedAt: now,
          canManage: true,
          ranking,
        }
        courses.push(created)
        saveMockState()
        return created
      }
    }
    if (sub === 'team/course/history' && m === 'GET') {
      const page = Math.max(0, Number(params.get('page') ?? 0) || 0)
      const size = Math.min(50, Math.max(1, Number(params.get('size') ?? 10) || 10))
      const items = state.chu3TeamCourses
        .filter((c) => !c.isActive)
        .slice()
        .sort((a, b) => b.orderId - a.orderId)
        .map((c) => {
          const copy = { ...c }
          delete copy.ranking
          return copy
        })
      return paginate(items, page, size)
    }
    if (seg[0] === 'team' && seg[1] === 'course' && seg[2] === 'history' && seg.length === 4 && m === 'GET') {
      const orderId = Number(seg[3])
      const course = state.chu3TeamCourses.find((c) => c.orderId === orderId)
      if (!course) throw new Error('Team course not found')
      return course
    }
    if (sub === 'team') {
      if (m === 'GET') return state.chu3Team.teamId ? state.chu3Team : null
      if (m === 'DELETE') {
        state.chu3Team = { teamId: 0 }
        saveMockState()
        return null
      }
      if (typeof payload.teamId === 'number') state.chu3Team.teamId = payload.teamId
      if (typeof payload.teamName === 'string' && payload.teamName.trim()) state.chu3Team.teamName = payload.teamName.trim()
      if (typeof payload.emblemId === 'number') state.chu3Team.emblemId = payload.emblemId
      saveMockState()
      return state.chu3Team
    }
    if (sub === 'team/leave' && m === 'POST') {
      state.chu3Team = { teamId: 0 }
      saveMockState()
      return null
    }
    if (sub === 'teams' && m === 'GET') return chu3Item(state.chu3TeamRanking)
    if (sub === 'teams' && m === 'POST') {
      const teamId = typeof payload.teamId === 'number' ? payload.teamId : 1000000 + (++state.nextId % 10000)
      state.chu3Team = {
        teamId,
        teamName: String(payload.teamName ?? '').trim() || 'Team',
        emblemId: Number(payload.emblemId ?? 1) || 1,
        teamRank: 0,
        teamPoint: 0,
        myPoint: 0,
        memberCount: 1,
        leaderExtId: 100101,
        leaderName: state.gameSummary.chu3.name,
        isLeader: true,
        canManage: true,
        isMember: true,
        members: [],
      }
      saveMockState()
      return state.chu3Team
    }
    if (seg[0] === 'teams' && seg.length === 2 && m === 'GET') {
      const teamId = Number(seg[1])
      if (teamId === state.chu3Team.teamId) return state.chu3Team
      const entry = state.chu3TeamRanking.find((t) => t.teamId === teamId)
      if (!entry) throw new Error('Team not found')
      return { ...entry, isLeader: false, canManage: false, isMember: false, members: [] }
    }
    if (seg[0] === 'teams' && seg[2] === 'join' && m === 'POST') {
      const teamId = Number(seg[1])
      const entry = state.chu3TeamRanking.find((t) => t.teamId === teamId)
      return { status: 'pending', id: ++state.nextId, teamId, teamName: entry?.teamName ?? `Team ${teamId}`, emblemId: entry?.emblemId ?? 1, createdAt: new Date().toISOString() }
    }
    if (sub === 'team/requests') return state.chu3TeamRequests
    if (sub === 'team/requests/mine' && m === 'DELETE') {
      state.chu3TeamRequests.outgoing = null
      saveMockState()
      return null
    }
    if (seg[0] === 'team' && seg[1] === 'requests' && (seg[3] === 'approve' || seg[3] === 'reject')) {
      const reqId = Number(seg[2])
      state.chu3TeamRequests.incoming = state.chu3TeamRequests.incoming.filter((r) => r.id !== reqId)
      saveMockState()
      return seg[3] === 'approve' ? state.chu3Team : null
    }
    if (sub === 'claim/overview') {
      return {
        userName: state.gameSummary.chu3.name,
        playerRating: state.gameSummary.chu3.rating,
        highestRating: state.gameSummary.chu3.ratingHighest,
        level: 0,
        lastVersion: '2.30.00',
        music: state.chu3Music.map((m) => ({
          musicId: m.musicId,
          level: m.level,
          score: m.scoreMax,
          rank: m.scoreRank,
          isFullCombo: m.isFullCombo,
          isAllJustice: m.isAllJustice,
          chartRating: null,
        })),
        rating: { playerRating: state.gameSummary.chu3.rating, best30Average: 16.82, new20Average: 16.41, recomputed: true },
        maxScore: 1010000,
        levels: [0, 1, 2, 3, 4, 10],
      }
    }
    if ((sub === 'claim/preview' || sub === 'claims') && m === 'POST') {
      const req = (body ?? {}) as { musicId?: number; level?: number; score?: number; isFullCombo?: boolean; isAllJustice?: boolean }
      const cur = state.chu3Music.find((m) => m.musicId === req.musicId && m.level === req.level)
      const after = { musicId: req.musicId ?? 0, level: req.level ?? 3, score: req.score ?? 0, rank: 13, isFullCombo: Boolean(req.isFullCombo), isAllJustice: Boolean(req.isAllJustice), chartRating: null }
      return {
        created: !cur,
        dryRun: sub === 'claim/preview',
        musicId: after.musicId,
        level: after.level,
        before: cur ? { musicId: cur.musicId, level: cur.level, score: cur.scoreMax, rank: cur.scoreRank, isFullCombo: cur.isFullCombo, isAllJustice: cur.isAllJustice, chartRating: null } : null,
        after,
        ratingBefore: state.gameSummary.chu3.rating,
        ratingAfter: state.gameSummary.chu3.rating,
        ratingRecomputed: true,
        playlogId: null,
      }
    }
    if (sub === 'claims' && m === 'GET') {
      if (!state.chu3ClaimLog) state.chu3ClaimLog = []
      const page = Math.max(0, Number(params.get('page') ?? 0) || 0)
      const size = Math.min(50, Math.max(1, Number(params.get('size') ?? 20) || 20))
      const total = state.chu3ClaimLog.length
      return { items: state.chu3ClaimLog.slice(page * size, page * size + size), total, page, size, totalPages: Math.ceil(total / size) }
    }
  }

  // ── Player profile (/api/sdx/profile/*) ────────────────────────────────────
  if (pathname.startsWith('/api/sdx/profile/')) {
    const res = await mockProfileRoute(state, m, pathname, params, body, async (game, username) =>
      mockUserDetail(state, game, username),
    )
    if (res !== undefined) return res
  }

  // ── 3. Games (/api/v2/game/{game}/*) ───────────────────────────────────────
  const gameMatch = pathname.match(/^\/api\/v2\/game\/([^/]+)\/(.+)$/)
  if (gameMatch) {
    const [, rawGame, action] = gameMatch
    const game: GameId = isGameId(rawGame) ? rawGame : 'mai2'

    if (action === 'user-box') {
      if (game === 'mai2') return state.mai2UserBox
      return state.ongekiUserBox
    }

    // chu3 specific
    if (game === 'chu3') {
      if (action === 'rival/list') return state.chu3Rivals
      if (action === 'rival/add') {
        const uname = params.get('username') || 'arisu'
        const entry = { ...state.chu3Rivals[0], rivalExtId: ++state.nextId, userName: uname, addedAt: new Date().toISOString() }
        if (state.chu3Rivals.length >= 3) throw new Error('Rival list is full')
        state.chu3Rivals.push(entry)
        saveMockState()
        return entry
      }
      if (action === 'rival/remove') {
        const id = Number(params.get('rivalExtId'))
        state.chu3Rivals = state.chu3Rivals.filter((r) => r.rivalExtId !== id)
        saveMockState()
        return null
      }
      if (action === 'rival/favorite-add' || action === 'rival/favorite-remove') {
        const id = Number(params.get('rivalExtId'))
        const item = state.chu3Rivals.find((r) => r.rivalExtId === id)
        if (item) item.isFavorite = action === 'rival/favorite-add'
        saveMockState()
        return item ?? null
      }
      if (action === 'favorite/list') return state.chu3Favorites
      if (action === 'favorite/add') {
        const kind = Number(params.get('kind'))
        const id = Number(params.get('id'))
        const target = kind === 3 ? state.chu3Favorites.character : state.chu3Favorites.music
        if (!target.includes(id)) target.push(id)
        saveMockState()
        return state.chu3Favorites
      }
      if (action === 'favorite/remove') {
        const kind = Number(params.get('kind'))
        const id = Number(params.get('id'))
        if (kind === 3) state.chu3Favorites.character = state.chu3Favorites.character.filter((x) => x !== id)
        else state.chu3Favorites.music = state.chu3Favorites.music.filter((x) => x !== id)
        saveMockState()
        return state.chu3Favorites
      }
      if (action === 'team' || action === 'team-detail' || action === 'team-set') return state.chu3Team
      if (action === 'team-update' || action === 'team-create') {
        const name = params.get('teamName')
        if (name) state.chu3Team.teamName = name
        saveMockState()
        return state.chu3Team
      }
      if (action === 'team-ranking') return state.chu3TeamRanking
      if (action === 'team-requests') return state.chu3TeamRequests
      if (action === 'import-lxns') {
        return {
          playerName: state.me.displayName,
          createdLocalProfile: false,
          scoresFetched: 42,
          scoresInserted: 4,
          scoresUpdated: 8,
          scoresUnchanged: 30,
          recentsFetched: 10,
          recentsInserted: 2,
          recentsSkipped: 8,
          currentRating: 1684,
          highestRating: 1692,
          lastPlayDate: new Date().toISOString(),
          warnings: [],
        }
      }
      if (action === 'user-character-unlock') {
        const characterId = Number(params.get('characterId') ?? 101)
        const level = Math.max(1, Number(params.get('level') ?? 1) || 1)
        const box = state.chu3UserBox
        const isNewUnlock = !box.characters.includes(characterId)
        if (isNewUnlock) {
          box.characters.push(characterId)
        }
        const existing = box.characterRows.find((r) => r.characterId === characterId)
        if (existing) {
          existing.level = level
        } else {
          box.characterRows.push({ characterId, level })
        }
        saveMockState()
        return { characterId, level, isNewUnlock }
      }
    }

    // ongeki specific
    if (game === 'ongeki') {
      if (action === 'rival/list') return state.ongekiRivals
      if (action === 'rival/add') {
        const uname = params.get('username') || 'arisu'
        const entry = { ...state.ongekiRivals[0], rivalExtId: ++state.nextId, userName: uname }
        if (state.ongekiRivals.length >= 3) throw new Error('Rival list is full')
        state.ongekiRivals.push(entry)
        saveMockState()
        return entry
      }
      if (action === 'rival/remove') {
        const id = Number(params.get('rivalExtId'))
        state.ongekiRivals = state.ongekiRivals.filter((r) => r.rivalExtId !== id)
        saveMockState()
        return null
      }
      if (action === 'user-progress') return state.ongekiProgress
      if (action === 'user-chapter-set') {
        const chapterId = Number(params.get('chapterId'))
        const row = {
          chapterId,
          jewelCount: Number(params.get('jewelCount') ?? 0),
          isStoryWatched: params.get('isStoryWatched') === '1',
          isClear: params.get('isClear') === '1',
        }
        const idx = state.ongekiProgress.chapters.findIndex((c) => c.chapterId === chapterId)
        if (idx >= 0) state.ongekiProgress.chapters[idx] = row
        else state.ongekiProgress.chapters.push(row)
        saveMockState()
        return row
      }
      if (action === 'user-card-unlock') {
        const cardId = Number(params.get('cardId') ?? 0)
        const box = state.ongekiUserBox
        const isNewUnlock = cardId > 0 && !box.cards.some((c) => c.cardId === cardId)
        if (isNewUnlock) {
          box.cards.push({
            cardId,
            level: 10,
            maxLevel: 70,
            exp: 0,
            digitalStock: 1,
            kaikaDate: '2026-01-01 00:00:00',
            choKaikaDate: '0000-00-00 00:00:00',
            skillId: 1,
          })
          saveMockState()
        }
        return { cardId, isNewUnlock }
      }
      if (action === 'user-character-unlock') {
        const characterId = Number(params.get('characterId') ?? 0)
        const box = state.ongekiUserBox
        const isNewUnlock = characterId > 0 && !box.characters.includes(characterId)
        if (isNewUnlock) {
          box.characters.push(characterId)
        }
        if (characterId > 0 && !box.characterRows.some((r) => r.characterId === characterId)) {
          box.characterRows.push({ characterId, intimateLevel: 1, costumeId: 0, attachmentId: 0 })
        }
        if (characterId > 0) saveMockState()
        return { characterId, isNewUnlock }
      }
      if (action === 'user-character-intimate-set') {
        const characterId = Number(params.get('characterId') ?? 0)
        const intimateLevel = Math.max(0, Number(params.get('intimateLevel') ?? 0) || 0)
        const box = state.ongekiUserBox
        if (characterId > 0 && !box.characters.includes(characterId)) box.characters.push(characterId)
        const row = box.characterRows.find((r) => r.characterId === characterId)
        if (row) {
          row.intimateLevel = intimateLevel
        } else if (characterId > 0) {
          box.characterRows.push({ characterId, intimateLevel, costumeId: 0, attachmentId: 0 })
        }
        saveMockState()
        return { characterId, intimateLevel }
      }
      if (action === 'user-character-outfit-set') {
        const characterId = Number(params.get('characterId') ?? 0)
        const costumeId = Math.max(0, Number(params.get('costumeId') ?? 0) || 0)
        const attachmentId = Math.max(0, Number(params.get('attachmentId') ?? 0) || 0)
        const box = state.ongekiUserBox
        if (characterId > 0 && !box.characters.includes(characterId)) box.characters.push(characterId)
        const row = box.characterRows.find((r) => r.characterId === characterId)
        if (row) {
          row.costumeId = costumeId
          row.attachmentId = attachmentId
        } else if (characterId > 0) {
          box.characterRows.push({ characterId, intimateLevel: 1, costumeId, attachmentId })
        }
        saveMockState()
        return { characterId, costumeId, attachmentId }
      }
      if (action === 'user-card-training-set') {
        const cardId = Number(params.get('cardId') ?? 0)
        const level = Number(params.get('level') ?? 1)
        const maxLevel = Number(params.get('maxLevel') ?? 70)
        const exp = Number(params.get('exp') ?? 0)
        const digitalStock = Number(params.get('digitalStock') ?? 1)
        const skillId = Number(params.get('skillId') ?? 1)
        const kaika = Number(params.get('kaika') ?? 0) === 1
        const choKaika = Number(params.get('choKaika') ?? 0) === 1
        const kaikaDate = kaika || choKaika ? '2026-01-01 00:00:00' : '0000-00-00 00:00:00'
        const choKaikaDate = choKaika ? '2026-01-01 00:00:00' : '0000-00-00 00:00:00'
        const box = state.ongekiUserBox
        const existing = box.cards.find((c) => c.cardId === cardId)
        if (existing) {
          existing.level = level
          existing.maxLevel = maxLevel
          existing.exp = exp
          existing.digitalStock = digitalStock
          existing.skillId = skillId
          existing.kaikaDate = kaikaDate
          existing.choKaikaDate = choKaikaDate
        } else if (cardId > 0) {
          box.cards.push({ cardId, level, maxLevel, exp, digitalStock, skillId, kaikaDate, choKaikaDate })
        }
        saveMockState()
        return { cardId, level, maxLevel, exp, digitalStock, skillId, kaikaDate, choKaikaDate }
      }
      if (action === 'user-deck-set') {
        const deckId = Number(params.get('deckId') ?? 1)
        const cardId1 = Number(params.get('cardId1') ?? 0)
        const cardId2 = Number(params.get('cardId2') ?? 0)
        const cardId3 = Number(params.get('cardId3') ?? 0)
        const box = state.ongekiUserBox
        const existing = box.decks.find((d) => d.deckId === deckId)
        if (existing) {
          existing.cardId1 = cardId1
          existing.cardId2 = cardId2
          existing.cardId3 = cardId3
        } else {
          box.decks.push({ deckId, cardId1, cardId2, cardId3 })
        }
        saveMockState()
        return { deckId, cardId1, cardId2, cardId3 }
      }
      if (action.startsWith('user-')) return { ok: true }
    }

    return { ok: true }
  }

  // ── 5. SorutoDX Places & Moderation (/api/sdx/*) ───────────────────────────
  const sdxRecentMatch = pathname.match(/^\/api\/sdx\/game\/([^/]+)\/recent$/)
  if (sdxRecentMatch) {
    const rawGame = sdxRecentMatch[1]
    const game: GameId = isGameId(rawGame) ? rawGame : 'mai2'
    const pageRaw = Number(payload.page ?? params.get('page') ?? 1)
    const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.trunc(pageRaw) : 1
    const sizeRaw = Number(payload.pageSize ?? params.get('pageSize') ?? 20)
    const pageSize = Number.isFinite(sizeRaw) ? Math.min(200, Math.max(1, Math.trunc(sizeRaw))) : 20
    const q = String(payload.search ?? payload.q ?? params.get('search') ?? params.get('q') ?? '').trim().toLowerCase()
    const filter = String(payload.filter ?? params.get('filter') ?? '').trim().toLowerCase()
    const musicIdsRaw = Array.isArray(payload.musicIds)
      ? payload.musicIds
      : (params.get('musicIds') || '').split(',').filter(Boolean)
    const musicIdSet = new Set(musicIdsRaw.map(Number).filter((n) => Number.isFinite(n) && n > 0))

    const all = state.gameRecents[game] ?? []
    const filtered = all.filter((log) => {
      if (filter === 'fc') {
        const isFc = Boolean(
          log.isFullCombo ||
            log.isAllPerfect ||
            log.isAllJustice ||
            log.isAllBreak ||
            (log.comboStatus ?? 0) >= 1,
        )
        if (!isFc) return false
      } else if (filter === 'new') {
        if (!log.isNewRecord && !log.isTechNewRecord && !log.isAchieveNewRecord && !log.newRecord) return false
      }
      if (!q && musicIdSet.size === 0) return true
      const idHit = musicIdSet.size > 0 && musicIdSet.has(log.musicId)
      const qHit =
        Boolean(q) &&
        (String(log.musicId).includes(q) ||
          (log.placeName?.toLowerCase().includes(q) ?? false) ||
          (log.playDate?.toLowerCase().includes(q) ?? false) ||
          (log.userPlayDate?.toLowerCase().includes(q) ?? false) ||
          (log.romVersion?.toLowerCase().includes(q) ?? false))
      return idHit || qHit
    })
    const start = (page - 1) * pageSize
    return {
      items: filtered.slice(start, start + pageSize),
      total: filtered.length,
      page,
      pageSize,
    }
  }
  if (pathname === '/api/sdx/allnet/regions') return state.regions
  if (pathname === '/api/sdx/arcade/mine') return { arcades: state.arcades }
  if (pathname === '/api/sdx/arcade' && m === 'POST') {
    const created = {
      id: ++state.nextId,
      placeId: String(state.arcades.length + 1).padStart(4, '0'),
      name: String(payload.name || 'New Arcade'),
      nickname: String(payload.nickname || payload.name || 'NEW'),
      country: String(payload.country || 'JPN'),
      regionId: Number(payload.regionId ?? 13),
      regionName0: String(payload.regionName0 || 'Tokyo'),
      timezone: String(payload.timezone || 'Asia/Tokyo'),
      ip: String(payload.ip || ''),
      role: 'owner',
      machineCount: 0,
      machines: [],
      members: [{ arcadeId: state.nextId, auId: 1001, username: 'sora', displayName: 'Sora', role: 'owner' }],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    state.arcades.push(created)
    saveMockState()
    return created
  }
  const arcadeMatch = pathname.match(/^\/api\/sdx\/arcade\/(\d+)(\/.*)?$/)
  if (arcadeMatch) {
    const id = Number(arcadeMatch[1])
    const sub = arcadeMatch[2] || ''
    const arcade = state.arcades.find((a) => a.id === id) ?? state.arcades[0]
    if (!sub) {
      if (m === 'GET') return arcade
      if (m === 'PUT') {
        Object.assign(arcade, payload, { updatedAt: new Date().toISOString() })
        saveMockState()
        return arcade
      }
      if (m === 'DELETE') {
        state.arcades = state.arcades.filter((a) => a.id !== id)
        saveMockState()
        return { deleted: true, id }
      }
    }
    if (sub === '/public') {
      const machines = arcade.machines ?? []
      return {
        id: arcade.id,
        placeId: arcade.placeId,
        name: arcade.name,
        nickname: arcade.nickname,
        country: arcade.country,
        regionId: arcade.regionId,
        regionName0: arcade.regionName0,
        timezone: arcade.timezone,
        machineCount: machines.length,
        onlineCount: machines.filter((x) => x.online).length,
        machines: machines.map((x) => ({ id: x.id, gameId: x.gameId ?? 'SDEZ', board: x.board, online: x.online, lastSeen: x.lastSeen })),
      }
    }
    if (sub === '/machines') {
      if (m === 'GET') return { machines: arcade.machines ?? [] }
      if (m === 'POST') {
        const created = {
          id: ++state.nextId,
          serial: String(payload.serial || `A63E-01X${state.nextId}`),
          arcadeId: arcade.id,
          gameId: String(payload.gameId || 'SDEZ'),
          board: String(payload.board || 'ALLS UX'),
          country: arcade.country,
          timezone: arcade.timezone,
          otaEnable: Boolean(payload.otaEnable ?? true),
          enabled: Boolean(payload.enabled ?? true),
          memo: String(payload.memo || ''),
          online: false,
          lastSeen: null,
        }
        arcade.machines = [...(arcade.machines ?? []), created]
        arcade.machineCount = arcade.machines.length
        saveMockState()
        return created
      }
    }
    const machMatch = sub.match(/^\/machines\/(\d+)$/)
    if (machMatch) {
      const mid = Number(machMatch[1])
      if (m === 'PATCH') {
        const mach = (arcade.machines ?? []).find((x) => x.id === mid)
        if (mach) Object.assign(mach, payload)
        saveMockState()
        return mach ?? { ok: true }
      }
      if (m === 'DELETE') {
        arcade.machines = (arcade.machines ?? []).filter((x) => x.id !== mid)
        arcade.machineCount = arcade.machines.length
        saveMockState()
        return { deleted: true }
      }
    }
    if (sub === '/members') {
      if (m === 'GET') return { members: arcade.members ?? [] }
      if (m === 'POST') {
        const uname = String(payload.username || 'arisu')
        const member = { arcadeId: arcade.id, auId: Number(payload.auId ?? ++state.nextId), username: uname, displayName: uname, role: String(payload.role || 'viewer') }
        arcade.members = [...(arcade.members ?? []), member]
        saveMockState()
        return member
      }
    }
    const memMatch = sub.match(/^\/members\/(\d+)$/)
    if (memMatch && m === 'DELETE') {
      const auId = Number(memMatch[1])
      arcade.members = (arcade.members ?? []).filter((x) => x.auId !== auId)
      saveMockState()
      return { removed: true, arcadeId: arcade.id, auId }
    }
  }

  if (pathname === '/api/sdx/report') {
    const id = ++state.nextId
    state.moderationItems.unshift({
      id,
      kind: String(payload.kind || 'user_name'),
      targetId: String(payload.targetId || '0'),
      content: String(payload.content || ''),
      provider: 'user_report',
      reason: String(payload.reason || ''),
      status: 'pending',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      reportCount: 1,
    })
    saveMockState()
    return { status: 'queued', reportId: id, reportCount: 1, threshold: 3, queued: true, autoHidden: false, itemId: id }
  }
  if (pathname === '/api/sdx/appeal') {
    const id = ++state.nextId
    const appeal = {
      id,
      sanctionId: Number(payload.sanctionId ?? 501),
      auId: state.me.auId ?? 1001,
      reason: String(payload.reason || ''),
      status: 'pending',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    state.appeals.unshift(appeal)
    saveMockState()
    return { status: 'submitted', appeal }
  }

  // ── 6A. ALL.Net / CHUNITHM admin (/api/sdx/admin/allnet/*, /api/sdx/admin/chu3/*) ──
  if (pathname === '/api/sdx/admin/allnet/title-tls') {
    if (m === 'PUT' && payload.gameId) {
      state.titleTls[String(payload.gameId).toUpperCase()] = Boolean(payload.enabled)
      saveMockState()
    }
    return { games: state.titleTls }
  }
  if (pathname === '/api/sdx/admin/allnet/download-order/inis') {
    if (m === 'GET') return { items: state.downloadInis }
    const created = {
      id: ++state.nextId,
      fileName: String(payload.fileName || 'opt.ini'),
      title: String(payload.title || 'New Option'),
      gameId: String(payload.gameId || 'SDEZ'),
      optVersion: String(payload.optVersion || '1.00.00'),
      gameDesc: String(payload.gameDesc || ''),
      partSize: String(payload.partSize || '1048576'),
      imageUrl: String(payload.imageUrl || ''),
      reportUrl: String(payload.reportUrl || ''),
      reportInterval: Number(payload.reportInterval ?? 300),
      releaseType: Number(payload.releaseType ?? 1),
      immediatelyRelease: Number(payload.immediatelyRelease ?? 1),
      content: `[OPTION]\nGAME_ID=${String(payload.gameId || 'SDEZ')}\n`,
      createdAt: Math.floor(Date.now() / 1000),
      updatedAt: Math.floor(Date.now() / 1000),
    }
    state.downloadInis.unshift(created)
    saveMockState()
    return created
  }
  if (pathname === '/api/sdx/admin/allnet/download-order/inis/preview') {
    return { content: `[OPTION]\nGAME_ID=${String(payload.gameId || 'SDEZ')}\nVERSION=${String(payload.optVersion || '1.00.00')}\n` }
  }
  const iniIdMatch = pathname.match(/^\/api\/sdx\/admin\/allnet\/download-order\/inis\/(\d+)$/)
  if (iniIdMatch && m === 'DELETE') {
    const id = Number(iniIdMatch[1])
    state.downloadInis = state.downloadInis.filter((x) => x.id !== id)
    state.downloadAssignments = state.downloadAssignments.filter((x) => x.iniId !== id)
    saveMockState()
    return null
  }
  if (pathname === '/api/sdx/admin/allnet/download-order/assignments') {
    if (m === 'GET') return { items: state.downloadAssignments }
    const ini = state.downloadInis.find((i) => i.id === Number(payload.iniId)) ?? state.downloadInis[0]
    const created = {
      id: ++state.nextId,
      serial: String(payload.serial || ''),
      gameId: String(payload.gameId || 'SDEZ'),
      version: String(payload.version || '1.45'),
      iniId: ini?.id ?? 1,
      iniFileName: ini?.fileName ?? 'opt.ini',
      iniTitle: ini?.title ?? 'Option',
      enabled: Boolean(payload.enabled ?? true),
      createdAt: Math.floor(Date.now() / 1000),
      updatedAt: Math.floor(Date.now() / 1000),
    }
    state.downloadAssignments.unshift(created)
    saveMockState()
    return created
  }
  const assignIdMatch = pathname.match(/^\/api\/sdx\/admin\/allnet\/download-order\/assignments\/(\d+)$/)
  if (assignIdMatch && m === 'DELETE') {
    const id = Number(assignIdMatch[1])
    state.downloadAssignments = state.downloadAssignments.filter((x) => x.id !== id)
    saveMockState()
    return null
  }
  if (pathname === '/api/sdx/admin/allnet/download-order/reports') return { items: state.downloadReports }
  if (pathname === '/api/sdx/admin/allnet/download-order/loader-states') return { items: state.loaderStates }

  if (pathname === '/api/sdx/admin/chu3/login-bonus/presets') {
    if (m === 'GET') return { items: state.loginBonusPresets }
    const created = { id: ++state.nextId, version: 1, presetName: String(payload.presetName || 'Preset'), isEnabled: Boolean(payload.isEnabled ?? true) }
    state.loginBonusPresets.push(created)
    saveMockState()
    return created
  }
  const presetEntriesMatch = pathname.match(/^\/api\/sdx\/admin\/chu3\/login-bonus\/presets\/(\d+)\/entries$/)
  if (presetEntriesMatch) {
    const pid = Number(presetEntriesMatch[1])
    if (m === 'GET') return { items: state.loginBonusEntries.filter((e) => e.presetId === pid) }
    const created = {
      id: ++state.nextId,
      presetId: pid,
      loginBonusName: String(payload.loginBonusName || 'Day Bonus'),
      presentId: Number(payload.presentId ?? 1001),
      presentName: String(payload.presentName || 'Item'),
      itemNum: Number(payload.itemNum ?? 1),
      needLoginDayCount: Number(payload.needLoginDayCount ?? 1),
      loginBonusCategoryType: Number(payload.loginBonusCategoryType ?? 1),
    }
    state.loginBonusEntries.push(created)
    saveMockState()
    return created
  }
  if (pathname === '/api/sdx/admin/chu3/unlock-challenges') {
    if (m === 'GET') return { items: state.unlockChallenges }
    const created = {
      id: ++state.nextId,
      unlockChallengeId: Number(payload.unlockChallengeId ?? 102),
      challengeName: String(payload.challengeName || 'Challenge'),
      courseId1: Number(payload.courseId1 ?? 1),
      courseId2: Number(payload.courseId2 ?? 0),
      courseId3: Number(payload.courseId3 ?? 0),
      courseId4: Number(payload.courseId4 ?? 0),
      courseId5: Number(payload.courseId5 ?? 0),
      borderScore: Number(payload.borderScore ?? 975000),
      rewardId: Number(payload.rewardId ?? 2041),
      rewardType: Number(payload.rewardType ?? 1),
      version: Number(payload.version ?? 225),
    }
    state.unlockChallenges.push(created)
    saveMockState()
    return created
  }
  const ucIdMatch = pathname.match(/^\/api\/sdx\/admin\/chu3\/unlock-challenges\/(\d+)$/)
  if (ucIdMatch && m === 'DELETE') {
    const id = Number(ucIdMatch[1])
    state.unlockChallenges = state.unlockChallenges.filter((x) => x.id !== id)
    saveMockState()
    return null
  }
  if (pathname === '/api/sdx/admin/chu3/music-ranking') {
    if (m === 'GET') return { items: state.chu3Rankings }
    if (m === 'DELETE') {
      const type = params.get('type')
      state.chu3Rankings = type ? state.chu3Rankings.filter((x) => x.type !== Number(type)) : []
      saveMockState()
      return null
    }
    const created = {
      id: ++state.nextId,
      musicId: Number(payload.musicId ?? 2041),
      point: Number(payload.point ?? 100),
      type: Number(payload.type ?? 1),
      sortOrder: Number(payload.sortOrder ?? state.chu3Rankings.length + 1),
      enable: Boolean(payload.enable ?? true),
    }
    state.chu3Rankings.push(created)
    saveMockState()
    return created
  }
  const chu3RankIdMatch = pathname.match(/^\/api\/sdx\/admin\/chu3\/music-ranking\/(\d+)$/)
  if (chu3RankIdMatch && m === 'DELETE') {
    const id = Number(chu3RankIdMatch[1])
    state.chu3Rankings = state.chu3Rankings.filter((x) => x.id !== id)
    saveMockState()
    return null
  }

  // Ongeki legacy admin
  if (pathname === '/api/v2/admin/ongeki/events') {
    if (m === 'GET') return state.ongekiEvents
    const created = {
      id: Number(payload.id ?? ++state.nextId),
      type: Number(payload.type ?? 1),
      startDate: String(payload.startDate || '2026-01-01 00:00:00'),
      endDate: String(payload.endDate || '2026-12-31 23:59:59'),
      enable: Boolean(payload.enable ?? true),
    }
    state.ongekiEvents.push(created)
    saveMockState()
    return created
  }
  if (pathname === '/api/v2/admin/ongeki/events/unscheduled-ids') return [1003, 1004, 1005]
  const ongekiEvDel = pathname.match(/^\/api\/v2\/admin\/ongeki\/events\/(\d+)$/)
  if (ongekiEvDel && m === 'DELETE') {
    const id = Number(ongekiEvDel[1])
    state.ongekiEvents = state.ongekiEvents.filter((x) => x.id !== id)
    saveMockState()
    return { status: 'deleted', id }
  }
  if (pathname === '/api/v2/admin/ongeki/music-ranking') {
    if (m === 'GET') return state.ongekiRankings
    const created = {
      id: ++state.nextId,
      musicId: Number(payload.musicId ?? 3045),
      point: Number(payload.point ?? 100),
      userName: payload.userName ? String(payload.userName) : null,
      type: Number(payload.type ?? 1),
      sortOrder: Number(payload.sortOrder ?? state.ongekiRankings.length + 1),
      enable: Boolean(payload.enable ?? true),
    }
    state.ongekiRankings.push(created)
    saveMockState()
    return created
  }
  const ongekiRankDel = pathname.match(/^\/api\/v2\/admin\/ongeki\/music-ranking\/(\d+)(\/delete)?$/)
  if (ongekiRankDel && (m === 'DELETE' || ongekiRankDel[2])) {
    const id = Number(ongekiRankDel[1])
    state.ongekiRankings = state.ongekiRankings.filter((x) => x.id !== id)
    saveMockState()
    return { status: 'deleted', id }
  }

  // ── 6B. SorutoDX Admin (/api/sdx/admin/*) ──────────────────────────────────
  if (pathname === '/api/sdx/admin/me') {
    return {
      auId: state.me.auId ?? 1001,
      username: state.me.username,
      displayName: state.me.displayName,
      role: 'owner',
      permissions: ['user.read', 'user.ban', 'user.delete', 'card.unbind', 'keychip.edit', 'session.kick', 'game.config', 'moderation.review', 'audit.read', 'role.grant', 'system.read', 'arcade.read', 'arcade.edit'],
    }
  }
  if (pathname === '/api/sdx/admin/confirm') {
    return {
      confirmToken: `cfm-${Date.now().toString(36)}`,
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
      ttlSeconds: 300,
    }
  }
  if (pathname === '/api/sdx/admin/dashboard') {
    return {
      service: {
        name: 'sorutodx',
        startedAt: new Date(Date.now() - 86_400_000 * 6).toISOString(),
        uptimeSeconds: 86_400 * 6 + 4320,
        goVersion: 'go1.24.2',
        goroutines: 48,
      },
      database: {
        healthy: true,
        pool: {
          maxOpenConnections: 50,
          openConnections: 12,
          inUse: 3,
          idle: 9,
          waitCount: 0,
          waitDurationMs: 0,
          maxIdleClosed: 4,
          maxIdleTimeClosed: 12,
          maxLifetimeClosed: 2,
        },
      },
      counts: {
        users: state.adminUsers.length,
        cards: state.adminCards.length,
        sessions: state.adminSessions.length,
        arcades: state.arcades.length,
        pendingModeration: state.moderationItems.filter((i) => i.status === 'pending').length,
        ...mockBillingCounts(),
      },
      features: { billing: true, saveBilling: true, eventLog: true, mucha: false, aimedb: true },
      games: [
        { module: 'mai2', calls: 18420, errors: 2, apis: [{ api: 'UpsertUserAllApi', calls: 4210, errors: 1, p50_ms: 14, p99_ms: 48 }] },
        { module: 'chu3', calls: 12910, errors: 0, apis: [{ api: 'UpsertUserAllApi', calls: 3180, errors: 0, p50_ms: 11, p99_ms: 36 }] },
        { module: 'ongeki', calls: 5410, errors: 0, apis: [] },
        { module: 'wacca', calls: 2180, errors: 0, apis: [] },
      ],
      recentAudit: state.adminAudit.slice(0, 8),
      recentErrors: [{ module: 'mai2', api: 'UploadUserPhotoApi', errors: 2, calls: 612, p99Ms: 92 }],
      metricsPath: '/metrics',
    }
  }
  if (pathname === '/api/sdx/admin/billing') {
    const items = mockBillingFleet(params.get('q') ?? '', (params.get('gameId') ?? '').toUpperCase())
    const now = new Date()
    return {
      ...paginate(items, Number(params.get('page') ?? 0), Number(params.get('size') ?? 20)),
      year: now.getUTCFullYear(),
      month: now.getUTCMonth() + 1,
    }
  }
  if (pathname === '/api/sdx/admin/billing/summary') {
    return mockBillingRollup((params.get('gameId') ?? '').toUpperCase())
  }
  {
    const m = pathname.match(/^\/api\/sdx\/admin\/billing\/([^/]+)(\/charges)?$/)
    if (m) {
      const serial = decodeURIComponent(m[1]).replace(/-/g, '').toUpperCase()
      if (m[2]) {
        return mockBillingCharges(serial, Number(params.get('before') ?? 0), Number(params.get('limit') ?? 100))
      }
      return mockBillingSerial(serial, Number(params.get('charges') ?? 100))
    }
  }
  if (pathname === '/api/sdx/admin/config/reload') {
    addAudit('config.reload', 'system', 'sorutodx', String(payload.reason || ''))
    saveMockState()
    return { status: 'ok', reloadedAt: new Date().toISOString() }
  }
  if (pathname === '/api/sdx/admin/audit') {
    const qAction = (params.get('action') || '').toLowerCase()
    const qActor = (params.get('actor') || '').toLowerCase()
    const filtered = state.adminAudit.filter(
      (a) =>
        (!qAction || a.action.toLowerCase().includes(qAction)) &&
        (!qActor || a.actorName.toLowerCase().includes(qActor)),
    )
    return paginate(filtered, Number(params.get('page') ?? 0), Number(params.get('size') ?? 20))
  }
  if (pathname === '/api/sdx/admin/roles') {
    if (m === 'GET') {
      return {
        roles: state.adminRoles,
        presets: {
          // Same presets as SorutoDX internal/webapi/admin/sdx.go rolePerms.
          owner: ['user.read', 'user.ban', 'user.delete', 'card.unbind', 'keychip.edit', 'session.kick', 'game.config', 'moderation.review', 'audit.read', 'role.grant', 'system.read', 'arcade.read', 'arcade.edit'],
          admin: ['user.read', 'user.ban', 'card.unbind', 'keychip.edit', 'session.kick', 'game.config', 'moderation.review', 'audit.read', 'system.read', 'arcade.read', 'arcade.edit'],
          moderator: ['user.read', 'user.ban', 'moderation.review'],
          support: ['user.read', 'card.unbind', 'session.kick', 'arcade.read'],
          operator: ['user.read', 'card.unbind', 'keychip.edit', 'session.kick', 'game.config', 'system.read', 'arcade.read', 'arcade.edit'],
          viewer: ['user.read', 'audit.read', 'system.read', 'arcade.read'],
        },
        permissions: ['user.read', 'user.ban', 'user.delete', 'card.unbind', 'keychip.edit', 'session.kick', 'game.config', 'moderation.review', 'audit.read', 'role.grant', 'system.read', 'arcade.read', 'arcade.edit'],
      }
    }
    if (m === 'POST') {
      const uname = String(payload.username || 'arisu')
      const user = state.adminUsers.find((u) => u.username === uname || u.auId === Number(payload.auId))
      const entry = {
        auId: user?.auId ?? ++state.nextId,
        username: user?.username ?? uname,
        displayName: user?.displayName ?? uname,
        role: String(payload.role || 'moderator'),
        permissions: ['user.read', 'user.ban', 'moderation.review'],
        grantedBy: 1001,
        grantedByName: 'sora',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
      state.adminRoles = [...state.adminRoles.filter((r) => r.auId !== entry.auId), entry]
      addAudit('role.grant', 'user', String(entry.auId), entry.role)
      saveMockState()
      return entry
    }
  }
  const roleIdMatch = pathname.match(/^\/api\/sdx\/admin\/roles\/(\d+)$/)
  if (roleIdMatch) {
    const auId = Number(roleIdMatch[1])
    if (m === 'PUT') {
      const existing = state.adminRoles.find((r) => r.auId === auId)
      if (existing) {
        existing.role = String(payload.role || existing.role)
        existing.updatedAt = new Date().toISOString()
      }
      saveMockState()
      return existing ?? { ok: true }
    }
    if (m === 'DELETE') {
      state.adminRoles = state.adminRoles.filter((r) => r.auId !== auId)
      addAudit('role.revoke', 'user', String(auId))
      saveMockState()
      return { ok: true }
    }
  }

  // Admin Users
  if (pathname === '/api/sdx/admin/users') {
    const q = (params.get('q') || '').toLowerCase()
    const filtered = state.adminUsers.filter(
      (u) => !q || u.username.toLowerCase().includes(q) || u.displayName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q),
    )
    return paginate(filtered, Number(params.get('page') ?? 0), Number(params.get('size') ?? 20))
  }
  const adminUserMatch = pathname.match(/^\/api\/sdx\/admin\/users\/(\d+)(\/.*)?$/)
  if (adminUserMatch) {
    const auId = Number(adminUserMatch[1])
    const sub = adminUserMatch[2] || ''
    const summary = state.adminUsers.find((u) => u.auId === auId)
    const detail = state.adminUserDetails[auId]
    if (!sub && m === 'GET') return detail ?? Object.values(state.adminUserDetails)[0]
    if (!sub && m === 'DELETE') {
      state.adminUsers = state.adminUsers.filter((u) => u.auId !== auId)
      addAudit('user.delete', 'user', String(auId), String(payload.reason || ''))
      saveMockState()
      return { ok: true }
    }
    const targetRole = detail?.role ?? summary?.role
    const actor = state.adminRoles.find((r) => r.auId === (state.me.auId ?? 0))
    const ownerLocked = targetRole === 'owner' && actor?.role !== 'owner'
    if ((sub === '/password' || sub === '/verify-email' || sub === '/email-confirm' || ((sub === '' || sub === '/') && (m === 'PATCH' || m === 'PUT'))) && ownerLocked) {
      throw new Error('只有 Owner 可以修改 Owner 账号')
    }
    if (sub === '/password' && (m === 'POST' || m === 'PUT')) {
      const password = String(payload.password ?? payload.newPassword ?? '')
      if (password.length < 8 || password.length > 128) throw new Error('密码需要 8 到 128 个字符')
      const revoke = payload.revokeSessions !== false && payload.revokeSessions !== 'false'
      const web = state.adminSessions.filter((s) => s.auId === auId)
      if (revoke) {
        state.adminSessions = state.adminSessions.filter((s) => s.auId !== auId)
        if (detail) detail.onlineSessions = []
      }
      addAudit('user.password', 'user', String(auId), String(payload.reason || ''))
      saveMockState()
      return {
        auId,
        username: summary?.username ?? detail?.user.username ?? '',
        passwordUpdated: true,
        revokedWebSessions: revoke ? web.length : 0,
      }
    }
    if ((sub === '/verify-email' || sub === '/email-confirm') && m === 'POST') {
      const verified = payload.verified === undefined ? true : payload.verified === true || payload.verified === 'true' || payload.verified === 1
      if (summary) summary.emailConfirmed = verified
      if (detail) detail.user.emailConfirmed = verified
      addAudit(verified ? 'user.verify_email' : 'user.unverify_email', 'user', String(auId), String(payload.reason || ''))
      saveMockState()
      return {
        auId,
        username: summary?.username ?? detail?.user.username ?? '',
        email: summary?.email ?? detail?.user.email ?? '',
        emailConfirmed: verified,
      }
    }
    if ((sub === '' || sub === '/') && (m === 'PATCH' || m === 'PUT')) {
      const taken = (field: 'username' | 'email', value: string) =>
        state.adminUsers.some((u) => u.auId !== auId && u[field].toLowerCase() === value.toLowerCase())
      const username = payload.username != null ? String(payload.username).trim() : undefined
      const email = payload.email != null ? String(payload.email).trim() : undefined
      const displayName = payload.displayName != null ? String(payload.displayName).trim() : undefined
      if (username !== undefined && (username === '' || taken('username', username))) {
        throw new Error(username === '' ? '请填写用户名' : '用户名已被占用')
      }
      if (email !== undefined && (email === '' || taken('email', email))) {
        throw new Error(email === '' ? '请填写邮箱' : '邮箱已被占用')
      }
      if (summary) {
        if (username !== undefined) summary.username = username
        if (email !== undefined) summary.email = email
        if (displayName !== undefined) summary.displayName = displayName
        if (typeof payload.emailConfirmed === 'boolean') summary.emailConfirmed = payload.emailConfirmed
      }
      if (detail) {
        if (username !== undefined) detail.user.username = username
        if (email !== undefined) detail.user.email = email
        if (displayName !== undefined) detail.user.displayName = displayName
        if (typeof payload.emailConfirmed === 'boolean') detail.user.emailConfirmed = payload.emailConfirmed
        if (typeof payload.canModifyKeychips === 'boolean') detail.user.canModifyKeychips = payload.canModifyKeychips
        if (typeof payload.optOutOfLeaderboard === 'boolean') detail.user.optOutLeaderboard = payload.optOutOfLeaderboard
      }
      addAudit('user.update', 'user', String(auId), String(payload.reason || ''))
      saveMockState()
      return detail ?? { ok: true }
    }
    if (sub === '/ban') {
      if (summary) {
        summary.banned = true
        summary.banReason = String(payload.reason || 'Banned')
      }
      if (detail) {
        detail.user.banned = true
        detail.user.banReason = String(payload.reason || 'Banned')
      }
      addAudit('user.ban', 'user', String(auId), String(payload.reason || ''))
      saveMockState()
      return { ok: true }
    }
    if (sub === '/unban') {
      if (summary) {
        summary.banned = false
        summary.banReason = undefined
      }
      if (detail) {
        detail.user.banned = false
        detail.user.banReason = undefined
      }
      addAudit('user.unban', 'user', String(auId), String(payload.reason || ''))
      saveMockState()
      return { ok: true }
    }
    if (sub === '/kick') {
      state.adminSessions = state.adminSessions.filter((s) => s.auId !== auId)
      addAudit('user.kick', 'user', String(auId), String(payload.reason || ''))
      saveMockState()
      return { ok: true }
    }
  }
  if (pathname === '/api/sdx/admin/users/mass-ban' || pathname === '/api/sdx/admin/users/mass-kick') {
    addAudit(pathname.endsWith('ban') ? 'user.mass_ban' : 'user.mass_kick', 'user', 'batch', String(payload.reason || ''))
    saveMockState()
    return { ok: true }
  }

  // Admin Cards
  if (pathname === '/api/sdx/admin/cards') {
    const q = (params.get('q') || '').toLowerCase()
    const filtered = state.adminCards.filter((c) => !q || c.luid.includes(q) || c.username.toLowerCase().includes(q))
    return paginate(filtered, Number(params.get('page') ?? 0), Number(params.get('size') ?? 20))
  }
  const adminCardMatch = pathname.match(/^\/api\/sdx\/admin\/cards\/(\d+)(\/.*)?$/)
  if (adminCardMatch) {
    const cardId = Number(adminCardMatch[1])
    const sub = adminCardMatch[2] || ''
    const card = state.adminCards.find((c) => c.id === cardId) ?? state.adminCards[0]
    if (!sub && m === 'GET') {
      return {
        card,
        meta: { accessCode: card.luid, portalState: 1, companyCode: 1, relationId1: 0, relationId2: 0, hasAuthKey: true, isOfficialCode: false, updatedAt: new Date().toISOString() },
        aliases: [],
        timestamps: [
          { game: 'mai2', updatedAt: new Date().toISOString() },
          { game: 'chu3', updatedAt: new Date().toISOString() },
        ],
      }
    }
    if (sub === '/ban') {
      card.rankingBanned = Boolean(payload.rankingBanned)
      addAudit('card.ban', 'card', String(cardId), String(payload.reason || ''))
      saveMockState()
      return card
    }
    if (sub === '/unbind') {
      card.netUserId = null
      card.username = ''
      addAudit('card.unbind', 'card', String(cardId), String(payload.reason || ''))
      saveMockState()
      return card
    }
    if (sub === '/rebind') {
      card.username = String(payload.username || 'sora')
      addAudit('card.rebind', 'card', String(cardId), String(payload.reason || ''))
      saveMockState()
      return card
    }
    if (sub === '/status') {
      if (payload.status != null) card.status = Number(payload.status)
      if (payload.isGhost != null) card.isGhost = Boolean(payload.isGhost)
      saveMockState()
      return card
    }
  }

  // Sessions & Keychips
  if (pathname === '/api/sdx/admin/sessions') {
    const q = (params.get('q') || '').toLowerCase()
    const filtered = state.adminSessions.filter((s) => !q || (s.username ?? '').toLowerCase().includes(q) || (s.gameId ?? '').toLowerCase().includes(q))
    return paginate(filtered, Number(params.get('page') ?? 0), Number(params.get('size') ?? 20))
  }
  if (pathname === '/api/sdx/admin/sessions/mass-kick') {
    state.adminSessions = []
    addAudit('session.mass_kick', 'session', 'all', String(payload.reason || ''))
    saveMockState()
    return { ok: true }
  }
  const sessMatch = pathname.match(/^\/api\/sdx\/admin\/sessions\/(.+)$/)
  if (sessMatch && m === 'DELETE') {
    const tok = decodeURIComponent(sessMatch[1])
    state.adminSessions = state.adminSessions.filter((s) => s.token !== tok)
    addAudit('session.kick', 'session', tok, String(payload.reason || ''))
    saveMockState()
    return { ok: true }
  }
  if (pathname === '/api/sdx/admin/keychips') {
    if (m === 'GET') {
      const q = (params.get('q') || '').toLowerCase()
      const filtered = state.adminKeychips.filter((k) => !q || k.keychipId.toLowerCase().includes(q) || k.username.toLowerCase().includes(q))
      return paginate(filtered, Number(params.get('page') ?? 0), Number(params.get('size') ?? 20))
    }
    if (m === 'POST') {
      const created = {
        id: ++state.nextId,
        auId: Number(payload.auId ?? 1001),
        username: String(payload.username || 'sora'),
        keychipId: String(payload.keychipId || `A63E-01K${state.nextId}`),
        online: false,
        enabled: true,
        otaEnable: false,
      }
      state.adminKeychips.unshift(created)
      addAudit('keychip.create', 'keychip', created.keychipId, String(payload.reason || ''))
      saveMockState()
      return created
    }
  }
  const kcMatch = pathname.match(/^\/api\/sdx\/admin\/keychips\/(\d+)$/)
  if (kcMatch && m === 'DELETE') {
    const id = Number(kcMatch[1])
    state.adminKeychips = state.adminKeychips.filter((k) => k.id !== id)
    addAudit('keychip.delete', 'keychip', String(id), String(payload.reason || ''))
    saveMockState()
    return { ok: true }
  }

  // Admin Arcades & Policies
  if (pathname === '/api/sdx/admin/arcade/conflicts') return state.adminConflicts
  if (pathname === '/api/sdx/admin/arcade/policies') {
    if (m === 'PUT') {
      state.adminPolicies.policy = {
        requireMachine: Boolean(payload.requireMachine ?? state.adminPolicies.policy.requireMachine),
        checkIp: Boolean(payload.checkIp ?? state.adminPolicies.policy.checkIp),
        strictIp: Boolean(payload.strictIp ?? state.adminPolicies.policy.strictIp),
      }
      addAudit('arcade.policies', 'system', 'place_policy', String(payload.reason || ''))
      saveMockState()
    }
    return state.adminPolicies
  }
  if (pathname === '/api/sdx/admin/arcade/import') {
    return { dryRun: Boolean(payload.dryRun), fromKeychips: Boolean(payload.fromKeychips), createdArcades: 0, createdMachines: 0 }
  }
  if (pathname === '/api/sdx/admin/arcade') {
    if (m === 'GET') {
      const q = (params.get('q') || '').toLowerCase()
      const filtered = state.arcades
        .filter((a) => !q || a.name.toLowerCase().includes(q) || a.placeId.includes(q))
        .map((a) => ({ ...a, machineCount: a.machines?.length ?? a.machineCount ?? 0, memberCount: a.members?.length ?? 0 }))
      return paginate(filtered, Number(params.get('page') ?? 0), Number(params.get('size') ?? 20))
    }
    if (m === 'POST') return mockDispatch('POST', '/api/sdx/arcade', body)
  }
  const adminArcadeMatch = pathname.match(/^\/api\/sdx\/admin\/arcade\/(\d+)(\/.*)?$/)
  if (adminArcadeMatch) {
    const id = Number(adminArcadeMatch[1])
    const sub = adminArcadeMatch[2] || ''
    const arcade = state.arcades.find((a) => a.id === id) ?? state.arcades[0]
    if (!sub && m === 'GET') return arcade
    if (!sub && m === 'PUT') {
      Object.assign(arcade, payload, { updatedAt: new Date().toISOString() })
      saveMockState()
      return arcade
    }
    if (!sub && m === 'DELETE') {
      state.arcades = state.arcades.filter((a) => a.id !== id)
      saveMockState()
      return { deleted: true }
    }
    if (sub === '/place-id') {
      arcade.placeIdOverride = String(payload.placeIdOverride || '')
      if (arcade.placeIdOverride) arcade.placeId = arcade.placeIdOverride
      saveMockState()
      return arcade
    }
    if (sub === '/machines' && m === 'POST') {
      return mockDispatch('POST', `/api/sdx/arcade/${arcade.id}/machines`, body)
    }
    if (sub === '/member' && m === 'POST') {
      const targetAuId = Number(payload.auId ?? 0)
      const unameInput = String(payload.username || '').trim()
      const user =
        state.adminUsers.find(
          (u) => (targetAuId > 0 && u.auId === targetAuId) || (unameInput && u.username === unameInput),
        ) ?? null
      const auId = user?.auId ?? (targetAuId > 0 ? targetAuId : ++state.nextId)
      const username = user?.username ?? (unameInput || `user${auId}`)
      const displayName = user?.displayName ?? username
      const role = String(payload.role || 'owner')
      const list = arcade.members ?? []
      const existing = list.find((x) => x.auId === auId)
      const member = { arcadeId: arcade.id, auId, username, displayName, role }
      arcade.members = existing
        ? list.map((x) => (x.auId === auId ? member : x))
        : [...list, member]
      addAudit('arcade.member.set', 'arcade_member', `${arcade.id}:${auId}`, String(payload.reason || role))
      saveMockState()
      return member
    }
    const adminMemMatch = sub.match(/^\/member\/(\d+)$/)
    if (adminMemMatch && m === 'DELETE') {
      const auId = Number(adminMemMatch[1])
      arcade.members = (arcade.members ?? []).filter((x) => x.auId !== auId)
      addAudit('arcade.member.remove', 'arcade_member', `${arcade.id}:${auId}`, '')
      saveMockState()
      return { removed: true, arcadeId: arcade.id, auId }
    }
  }

  // Moderation Admin
  if (pathname === '/api/sdx/admin/moderation/queue') {
    const status = params.get('status') || ''
    const kind = params.get('kind') || ''
    const filtered = state.moderationItems.filter((i) => (!status || i.status === status) && (!kind || i.kind === kind))
    return paginate(filtered, Number(params.get('page') ?? 0), Number(params.get('size') ?? 20))
  }
  const modItemMatch = pathname.match(/^\/api\/sdx\/admin\/moderation\/items\/(\d+)(\/decide)?$/)
  if (modItemMatch) {
    const id = Number(modItemMatch[1])
    const item = state.moderationItems.find((x) => x.id === id) ?? state.moderationItems[0]
    if (!modItemMatch[2]) return { ...item, reports: state.moderationReports[id] ?? [] }
    const action = String(payload.action || 'approve')
    item.status = action === 'approve' ? 'approved' : action === 'reject' ? 'rejected' : action === 'warn' ? 'warned' : 'banned'
    item.reviewerAuId = state.me.auId ?? 1001
    item.reviewedAt = new Date().toISOString()
    item.updatedAt = new Date().toISOString()
    addAudit('moderation.decide', 'moderation_item', String(id), `${action}: ${String(payload.reason || '')}`)
    saveMockState()
    return item
  }
  if (pathname === '/api/sdx/admin/moderation/reload') {
    return { status: 'ok', keywordsCount: 142, providers: ['keyword', 'user_report'] }
  }
  if (pathname === '/api/sdx/admin/moderation/sanctions') {
    if (m === 'GET') {
      return paginate(state.sanctions, Number(params.get('page') ?? 0), Number(params.get('size') ?? 20))
    }
    if (m === 'POST') {
      const created = {
        id: ++state.nextId,
        auId: Number(payload.auId ?? 1005),
        kind: String(payload.kind || 'warn'),
        reason: String(payload.reason || 'Policy violation'),
        active: true,
        appealed: false,
        issuedBy: 1001,
        issuerName: 'sora',
        createdAt: new Date().toISOString(),
      }
      state.sanctions.unshift(created)
      addAudit('sanction.create', 'user', String(created.auId), created.reason)
      saveMockState()
      return created
    }
  }
  const sancDelMatch = pathname.match(/^\/api\/sdx\/admin\/moderation\/sanctions\/(\d+)$/)
  if (sancDelMatch && m === 'DELETE') {
    const id = Number(sancDelMatch[1])
    const s = state.sanctions.find((x) => x.id === id)
    if (s) {
      s.active = false
      s.revokedBy = 1001
      s.revokedAt = new Date().toISOString()
    }
    addAudit('sanction.revoke', 'sanction', String(id), String(payload.reason || ''))
    saveMockState()
    return { ok: true }
  }
  if (pathname === '/api/sdx/admin/moderation/appeals') {
    return paginate(state.appeals, Number(params.get('page') ?? 0), Number(params.get('size') ?? 20))
  }
  const appealDecideMatch = pathname.match(/^\/api\/sdx\/admin\/moderation\/appeals\/(\d+)\/decide$/)
  if (appealDecideMatch) {
    const id = Number(appealDecideMatch[1])
    const appeal = state.appeals.find((a) => a.id === id)
    if (appeal) {
      appeal.status = payload.action === 'approve' ? 'approved' : 'rejected'
      appeal.updatedAt = new Date().toISOString()
    }
    addAudit('appeal.decide', 'appeal', String(id), String(payload.reason || ''))
    saveMockState()
    return appeal ?? { ok: true }
  }

  return { ok: true }
}
