import type {
  AllNetRegionsResp,
  AquaNetUser,
  BotBindingInfo,
  CardSummary,
  Chu3FavoriteBox,
  Chu3RankingEntry,
  Chu3RivalEntry,
  Chu3TeamDetail,
  Chu3TeamRankEntry,
  Chu3TeamRequestBox,
  Chu3UserMusicDetail,
  DownloadAssignment,
  DownloadIni,
  DownloadReport,
  GameOption,
  GenericGamePlaylog,
  GenericGameSummary,
  GenericRankingPlayer,
  LoaderState,
  LoginBonusEntry,
  LoginBonusPreset,
  Mai2CircleDetail,
  Mai2CircleRankEntry,
  Mai2CircleRequestBox,
  Mai2FriendBattle,
  Mai2FriendSeasonRanking,
  Mai2RivalEntry,
  Mai2UserMusicDetail,
  MusicMeta,
  OAuthLinkedAccount,
  OngekiEventEntry,
  OngekiProgress,
  OngekiRankingEntry,
  OngekiRivalEntry,
  OngekiUserMusicDetail,
  PasskeyCredentialRow,
  SdgbForward,
  SdgbStatus,
  SdxAdminUserDetail,
  SdxAdminUserSummary,
  SdxAppeal,
  SdxArcade,
  SdxArcadeConflictsResp,
  SdxAuditItem,
  SdxCardSummary,
  SdxKeychipItem,
  SdxModerationItem,
  SdxModerationReport,
  SdxPlacePoliciesResp,
  SdxRoleAssignment,
  SdxSanction,
  SdxSessionItem,
  TrendEntry,
  UnlockChallengeRow,
} from '@/api/types'
import type { GameId } from '@/lib/config'
import { avatarSvg, coverSvg, photoSvg } from './art'

const STORAGE_KEY = 'banet-mock-state-v3'
export const MOCK_TOKEN = 'demo-jwt-sora-v3'

export interface MockState {
  me: AquaNetUser
  keychips: string[]
  botBinding: BotBindingInfo | null
  oauthAccounts: OAuthLinkedAccount[]
  passkeys: PasskeyCredentialRow[]
  sdgbStatus: SdgbStatus
  sdgbForwards: SdgbForward[]
  settings: GameOption[]
  regions: AllNetRegionsResp
  arcades: SdxArcade[]
  musicCatalog: Record<GameId, Record<string, MusicMeta>>
  gameSummary: Record<GameId, GenericGameSummary>
  gameTrends: Record<GameId, TrendEntry[]>
  gameRecents: Record<GameId, GenericGamePlaylog[]>
  gameRankings: Record<GameId, GenericRankingPlayer[]>
  gameOptions: Record<GameId, Record<string, number>>
  mai2Music: Mai2UserMusicDetail[]
  chu3Music: Chu3UserMusicDetail[]
  ongekiMusic: OngekiUserMusicDetail[]
  waccaMusic: Array<{ musicId: number; level: number; playCount: number; scoreMax: number }>
  mai2Rivals: Mai2RivalEntry[]
  mai2Circle: Mai2CircleDetail
  mai2CircleRanking: Mai2CircleRankEntry[]
  mai2CircleRequests: Mai2CircleRequestBox
  mai2FriendBattle: Mai2FriendBattle
  mai2FriendSeasons: Mai2FriendSeasonRanking[]
  mai2Photos: Array<{ fileName: string; dataUri: string }>
  mai2Portrait: { hasPortrait: boolean; updatedAtMs: number; dataUri: string }
  chu3Rivals: Chu3RivalEntry[]
  chu3Favorites: Chu3FavoriteBox
  chu3Team: Chu3TeamDetail
  chu3TeamRanking: Chu3TeamRankEntry[]
  chu3TeamRequests: Chu3TeamRequestBox
  ongekiRivals: OngekiRivalEntry[]
  ongekiProgress: OngekiProgress
  // Admin state
  adminUsers: SdxAdminUserSummary[]
  adminUserDetails: Record<number, SdxAdminUserDetail>
  adminCards: SdxCardSummary[]
  adminSessions: SdxSessionItem[]
  adminKeychips: SdxKeychipItem[]
  adminRoles: SdxRoleAssignment[]
  adminAudit: SdxAuditItem[]
  adminPolicies: SdxPlacePoliciesResp
  adminConflicts: SdxArcadeConflictsResp
  moderationItems: SdxModerationItem[]
  moderationReports: Record<number, SdxModerationReport[]>
  sanctions: SdxSanction[]
  appeals: SdxAppeal[]
  // Legacy admin
  titleTls: Record<string, boolean>
  downloadInis: DownloadIni[]
  downloadAssignments: DownloadAssignment[]
  downloadReports: DownloadReport[]
  loaderStates: LoaderState[]
  loginBonusPresets: LoginBonusPreset[]
  loginBonusEntries: LoginBonusEntry[]
  unlockChallenges: UnlockChallengeRow[]
  chu3Rankings: Chu3RankingEntry[]
  ongekiEvents: OngekiEventEntry[]
  ongekiRankings: OngekiRankingEntry[]
  nextId: number
}

function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString()
}

function hoursAgoIso(hours: number): string {
  return new Date(Date.now() - hours * 3_600_000).toISOString()
}

function buildMusicCatalog(): Record<GameId, Record<string, MusicMeta>> {
  const make = (game: GameId, entries: Array<[number, string, string, string, number, number[]]>) =>
    Object.fromEntries(
      entries.map(([id, name, artist, genre, bpm, lvs]) => [
        String(id),
        {
          id,
          name,
          artist,
          genre,
          bpm,
          cover: coverSvg(id, name, game.toUpperCase()),
          notes: lvs.map((lv) => ({ lv })),
        },
      ]),
    )

  return {
    mai2: make('mai2', [
      [11521, 'Pandora Paradoxxx', '削除', 'maimai', 150, [6, 9, 13.4, 14.9, 15.0]],
      [11432, 'Regulus', 'xi', 'maimai', 194, [6, 9, 12.8, 14.6]],
      [11388, 'Latent Kingdom', 'laur', 'maimai', 210, [6, 9, 13.0, 14.7]],
      [11204, 'QZKago Requiem', 't+pazolite', 'maimai', 257, [6, 9, 13.2, 14.8, 14.9]],
      [11109, 'Oshama Scramble!', 't+pazolite', 'maimai', 190, [5, 8, 12.1, 13.8]],
      [11044, 'Grievous Lady', 'Team Grimoire vs Laur', 'VARIETY', 210, [6, 9, 12.9, 14.4]],
      [10912, 'Freedom Dive', 'xi', 'VARIETY', 222, [6, 9, 12.6, 14.2]],
      [10820, 'Luminaria', 'Lime', 'maimai', 180, [5, 8, 11.8, 13.6]],
    ]),
    chu3: make('chu3', [
      [2041, 'Titania', 'xi', 'ORIGINAL', 218, [5, 8, 12.5, 14.8]],
      [2088, 'BlythE', 'M2U', 'ORIGINAL', 180, [4, 7, 11.9, 14.1]],
      [2115, 'Elemental Creation', 'dj TAKA meets DJ YOSHITAKA', 'VARIETY', 212, [5, 8, 12.8, 14.6]],
      [2142, 'World Vanquisher', 'void (Mournfinale)', 'ORIGINAL', 170, [5, 8, 12.6, 14.7]],
      [2190, 'TiamaT:F minor', 'Team Grimoire', 'ORIGINAL', 202, [5, 8, 13.0, 14.9]],
      [2205, 'End Time', 'Cres', 'VARIETY', 180, [4, 7, 12.2, 14.2]],
    ]),
    ongeki: make('ongeki', [
      [3011, 'STARTLINER', 'オンゲキシューターズ', 'ONGEKI', 184, [4, 7, 11.5, 13.4]],
      [3045, 'Viyella\'s Tears', 'Laur', 'ONGEKI', 206, [5, 8, 12.8, 14.7]],
      [3078, 'Opfer', 'かめりあ', 'ONGEKI', 204, [5, 8, 13.0, 14.8]],
      [3102, 'Titania', 'xi', 'VARIETY', 218, [5, 8, 12.6, 14.6]],
      [3140, 'Aiolos', '削除', 'ONGEKI', 176, [4, 7, 12.1, 14.0]],
    ]),
    wacca: make('wacca', [
      [4012, 'Knight Rider', 'USAO', 'HARDCORE', 175, [4, 8, 12, 13]],
      [4028, 'Mazy Metroplex', 'aran', 'ORIGINAL', 170, [4, 8, 12, 13]],
      [4055, 'invisible', 't+pazolite', 'HARDCORE', 195, [5, 9, 13, 14]],
      [4090, 'Quon', 'Feryquitous', 'ORIGINAL', 194, [4, 8, 12, 13]],
    ]),
  }
}

export function createInitialMockState(): MockState {
  const nowSec = Math.floor(Date.now() / 1000)
  const musicCatalog = buildMusicCatalog()

  const me: AquaNetUser = {
    auId: 1001,
    username: 'sora',
    displayName: 'Sora',
    email: 'sora@banet.demo',
    country: 'JP',
    region: 'Tokyo',
    regTime: nowSec - 86400 * 180,
    lastLogin: nowSec - 900,
    profileLocation: 'Shibuya, Tokyo',
    profileBio: 'maimai / CHUNITHM / SorutoDX',
    profilePicture: avatarSvg(1, 'SO'),
    optOutOfLeaderboard: false,
    emailConfirmed: true,
    ghostCard: {
      id: 1,
      extId: 100101,
      luid: '00000000000010010001',
      registerTime: daysAgoIso(180),
      accessTime: hoursAgoIso(1),
      isGhost: true,
      rankingBanned: false,
    },
    cards: [
      {
        id: 101,
        extId: 100101,
        luid: '01145140191981000001',
        registerTime: daysAgoIso(160),
        accessTime: hoursAgoIso(1),
        isGhost: false,
        rankingBanned: false,
      },
      {
        id: 102,
        extId: 100102,
        luid: '01145140191981000002',
        registerTime: daysAgoIso(45),
        accessTime: daysAgoIso(3),
        isGhost: false,
        rankingBanned: false,
      },
    ],
    keychip: 'A39E-01R94432534',
  }

  const makeTrend = (base: number, step: number): TrendEntry[] =>
    Array.from({ length: 14 }, (_, i) => ({
      date: daysAgoIso(13 - i).slice(0, 10),
      rating: Math.round(base + i * step + Math.sin(i) * (step * 0.4)),
      plays: 3 + (i % 5),
    }))

  const mai2Recents: GenericGamePlaylog[] = [
    {
      musicId: 11521,
      level: 3,
      playDate: hoursAgoIso(1),
      achievement: 1006821,
      maxCombo: 984,
      totalCombo: 1012,
      afterRating: 15842,
      beforeRating: 15836,
      isFullCombo: true,
      isAllPerfect: false,
      deluxscore: 2680,
      maxDeluxscore: 2940,
      tapCriticalPerfect: 512,
      tapPerfect: 42,
      tapGreat: 6,
      tapGood: 1,
      tapMiss: 0,
    },
    {
      musicId: 11432,
      level: 3,
      playDate: hoursAgoIso(3),
      achievement: 1009412,
      maxCombo: 812,
      totalCombo: 812,
      afterRating: 15836,
      beforeRating: 15830,
      isFullCombo: true,
      isAllPerfect: true,
      deluxscore: 2410,
      maxDeluxscore: 2436,
    },
    {
      musicId: 11388,
      level: 3,
      playDate: hoursAgoIso(6),
      achievement: 1004210,
      maxCombo: 760,
      totalCombo: 840,
      afterRating: 15830,
      beforeRating: 15828,
      isFullCombo: false,
      isAllPerfect: false,
    },
    {
      musicId: 11204,
      level: 4,
      playDate: daysAgoIso(1),
      achievement: 1001850,
      maxCombo: 642,
      totalCombo: 1120,
      afterRating: 15828,
      beforeRating: 15824,
      isFullCombo: false,
      isAllPerfect: false,
    },
  ]

  const chu3Recents: GenericGamePlaylog[] = [
    {
      musicId: 2041,
      level: 3,
      playDate: hoursAgoIso(2),
      achievement: 1008420,
      score: 1008420,
      maxCombo: 1840,
      totalCombo: 1840,
      afterRating: 1684,
      beforeRating: 1681,
      isFullCombo: true,
      isAllJustice: false,
      judgeHeaven: 1412,
      judgeCritical: 398,
      judgeJustice: 26,
      judgeAttack: 4,
      judgeGuilty: 0,
    },
    {
      musicId: 2190,
      level: 3,
      playDate: hoursAgoIso(8),
      achievement: 1006110,
      score: 1006110,
      maxCombo: 1620,
      totalCombo: 1920,
      afterRating: 1681,
      beforeRating: 1678,
      isFullCombo: false,
      isAllJustice: false,
    },
    {
      musicId: 2142,
      level: 3,
      playDate: daysAgoIso(1),
      achievement: 1009650,
      score: 1009650,
      maxCombo: 1510,
      totalCombo: 1510,
      afterRating: 1678,
      beforeRating: 1675,
      isFullCombo: true,
      isAllJustice: true,
    },
  ]

  const ongekiRecents: GenericGamePlaylog[] = [
    {
      musicId: 3045,
      level: 3,
      playDate: hoursAgoIso(5),
      achievement: 1007820,
      techScore: 1007820,
      battleScore: 12450000,
      maxCombo: 1420,
      totalCombo: 1420,
      afterRating: 1612,
      beforeRating: 1609,
      isFullCombo: true,
      isAllBreak: false,
    },
    {
      musicId: 3078,
      level: 3,
      playDate: daysAgoIso(2),
      achievement: 1004910,
      techScore: 1004910,
      battleScore: 11890000,
      maxCombo: 1180,
      totalCombo: 1360,
      afterRating: 1609,
      beforeRating: 1606,
      isFullCombo: false,
      isAllBreak: false,
    },
  ]

  const waccaRecents: GenericGamePlaylog[] = [
    {
      musicId: 4012,
      level: 2,
      playDate: daysAgoIso(1),
      achievement: 994200,
      maxCombo: 890,
      totalCombo: 910,
      afterRating: 2480,
      beforeRating: 2472,
      isFullCombo: false,
      isAllPerfect: false,
    },
  ]

  const gameSummary: Record<GameId, GenericGameSummary> = {
    mai2: {
      name: 'Sora',
      iconId: 101,
      aquaUser: me,
      serverRank: 3,
      accuracy: 100.4281,
      rating: 15842,
      ratingHighest: 15890,
      ranks: [
        { name: 'SSS+', count: 142 },
        { name: 'SSS', count: 88 },
        { name: 'SS+', count: 34 },
        { name: 'SS', count: 18 },
      ],
      detailedRanks: {},
      maxCombo: 1248,
      fullCombo: 196,
      allPerfect: 64,
      totalScore: 284192000,
      plays: 412,
      totalPlayTime: 184200,
      joined: daysAgoIso(180),
      lastSeen: hoursAgoIso(1),
      lastVersion: '1.45.00',
      recent: mai2Recents,
    },
    chu3: {
      name: 'Sora',
      iconId: 201,
      aquaUser: me,
      serverRank: 2,
      accuracy: 1006420,
      rating: 1684,
      ratingHighest: 1692,
      ranks: [
        { name: 'SSS+', count: 96 },
        { name: 'SSS', count: 112 },
        { name: 'SS+', count: 41 },
      ],
      detailedRanks: {},
      maxCombo: 2140,
      fullCombo: 158,
      allPerfect: 42,
      totalScore: 219420000,
      plays: 298,
      totalPlayTime: 132600,
      joined: daysAgoIso(160),
      lastSeen: hoursAgoIso(2),
      lastVersion: '2.25.00',
      recent: chu3Recents,
      favorites: [2041, 2142],
    },
    ongeki: {
      name: 'Sora',
      iconId: 301,
      aquaUser: me,
      serverRank: 5,
      accuracy: 1005120,
      rating: 1612,
      ratingHighest: 1624,
      ranks: [
        { name: 'SSS+', count: 52 },
        { name: 'SSS', count: 64 },
        { name: 'SS', count: 29 },
      ],
      detailedRanks: {},
      maxCombo: 1680,
      fullCombo: 84,
      allPerfect: 21,
      totalScore: 142880000,
      plays: 176,
      totalPlayTime: 79400,
      joined: daysAgoIso(140),
      lastSeen: hoursAgoIso(5),
      lastVersion: '1.40.00',
      recent: ongekiRecents,
    },
    wacca: {
      name: 'Sora',
      iconId: 401,
      aquaUser: me,
      serverRank: 7,
      accuracy: 991420,
      rating: 2480,
      ratingHighest: 2495,
      ranks: [
        { name: 'Master', count: 38 },
        { name: 'SSS', count: 44 },
      ],
      detailedRanks: {},
      maxCombo: 980,
      fullCombo: 48,
      allPerfect: 12,
      totalScore: 68120000,
      plays: 92,
      totalPlayTime: 38200,
      joined: daysAgoIso(120),
      lastSeen: daysAgoIso(1),
      lastVersion: '3.06.00',
      recent: waccaRecents,
    },
  }

  const makeRanking = (top: number, step: number, accBase: number): GenericRankingPlayer[] => [
    { rank: 1, name: 'Hina', username: 'hina', rating: top, lastSeen: hoursAgoIso(1), accuracy: accBase + 0.3, fullCombo: 240, allPerfect: 96 },
    { rank: 2, name: 'Arisu', username: 'arisu', rating: top - step, lastSeen: hoursAgoIso(2), accuracy: accBase + 0.15, fullCombo: 210, allPerfect: 78 },
    { rank: 3, name: 'Sora', username: 'sora', rating: top - step * 2, lastSeen: hoursAgoIso(1), accuracy: accBase, fullCombo: 196, allPerfect: 64 },
    { rank: 4, name: 'Shiroko', username: 'shiroko', rating: top - step * 3, lastSeen: hoursAgoIso(5), accuracy: accBase - 0.12, fullCombo: 174, allPerfect: 52 },
    { rank: 5, name: 'Yuuka', username: 'yuuka', rating: top - step * 4, lastSeen: daysAgoIso(1), accuracy: accBase - 0.25, fullCombo: 148, allPerfect: 39 },
    { rank: 6, name: 'Mika', username: 'mika', rating: top - step * 5, lastSeen: daysAgoIso(2), accuracy: accBase - 0.4, fullCombo: 122, allPerfect: 28 },
  ]

  const arcades: SdxArcade[] = [
    {
      id: 1,
      placeId: '0001',
      name: 'Shibuya Arcade',
      nickname: 'SHIBUYA',
      country: 'JPN',
      regionId: 13,
      regionName0: 'Tokyo',
      regionName1: 'Shibuya-ku',
      timezone: 'Asia/Tokyo',
      ip: '203.0.113.10',
      role: 'owner',
      machineCount: 2,
      createdAt: daysAgoIso(120),
      updatedAt: hoursAgoIso(2),
      machines: [
        {
          id: 11,
          serial: 'A39E-01R94432534',
          arcadeId: 1,
          gameId: 'SDEZ',
          board: 'ALLS UX',
          country: 'JPN',
          timezone: 'Asia/Tokyo',
          otaEnable: true,
          enabled: true,
          memo: 'maimai Cab #1',
          lastSeen: hoursAgoIso(0.1),
          lastIp: '203.0.113.10',
          lastGame: 'SDEZ',
          lastVer: '1.45',
          online: true,
        },
        {
          id: 12,
          serial: 'A63E-01C22810944',
          arcadeId: 1,
          gameId: 'SDHD',
          board: 'ALLS HX2',
          country: 'JPN',
          timezone: 'Asia/Tokyo',
          otaEnable: false,
          enabled: true,
          memo: 'CHUNITHM Cab #2',
          lastSeen: hoursAgoIso(0.3),
          lastIp: '203.0.113.10',
          lastGame: 'SDHD',
          lastVer: '2.25',
          online: true,
        },
      ],
      members: [
        { arcadeId: 1, auId: 1001, username: 'sora', displayName: 'Sora', role: 'owner' },
        { arcadeId: 1, auId: 1002, username: 'hina', displayName: 'Hina', role: 'manager' },
      ],
    },
    {
      id: 2,
      placeId: '0002',
      name: 'Akihabara Base',
      nickname: 'AKIBA',
      country: 'JPN',
      regionId: 13,
      regionName0: 'Tokyo',
      regionName1: 'Chiyoda-ku',
      timezone: 'Asia/Tokyo',
      ip: '203.0.113.22',
      role: 'manager',
      machineCount: 1,
      createdAt: daysAgoIso(80),
      updatedAt: daysAgoIso(1),
      machines: [
        {
          id: 21,
          serial: 'A63E-01C99201411',
          arcadeId: 2,
          gameId: 'SDDT',
          board: 'ALLS UX',
          country: 'JPN',
          timezone: 'Asia/Tokyo',
          otaEnable: true,
          enabled: true,
          memo: 'O.N.G.E.K.I. Cab #1',
          lastSeen: daysAgoIso(1),
          lastIp: '203.0.113.22',
          lastGame: 'SDDT',
          lastVer: '1.40',
          online: false,
        },
      ],
      members: [
        { arcadeId: 2, auId: 1002, username: 'hina', displayName: 'Hina', role: 'owner' },
        { arcadeId: 2, auId: 1001, username: 'sora', displayName: 'Sora', role: 'manager' },
      ],
    },
  ]

  const sanctions: SdxSanction[] = [
    {
      id: 501,
      auId: 1005,
      kind: 'warn',
      reason: 'Inappropriate circle name',
      active: true,
      appealed: true,
      issuedBy: 1001,
      issuerName: 'sora',
      createdAt: daysAgoIso(2),
    },
  ]

  const adminUsers: SdxAdminUserSummary[] = [
    { auId: 1001, username: 'sora', email: 'sora@banet.demo', emailConfirmed: true, displayName: 'Sora', country: 'JP', region: 'Tokyo', lastLogin: nowSec - 900, regTime: nowSec - 86400 * 180, ghostCardId: 1, role: 'super_admin', banned: false, cardCount: 2 },
    { auId: 1002, username: 'hina', email: 'hina@banet.demo', emailConfirmed: true, displayName: 'Hina', country: 'JP', region: 'Tokyo', lastLogin: nowSec - 1800, regTime: nowSec - 86400 * 150, ghostCardId: 2, role: 'moderator', banned: false, cardCount: 1 },
    { auId: 1003, username: 'arisu', email: 'arisu@banet.demo', emailConfirmed: true, displayName: 'Arisu', country: 'JP', region: 'Osaka', lastLogin: nowSec - 7200, regTime: nowSec - 86400 * 120, ghostCardId: 3, banned: false, cardCount: 1 },
    { auId: 1004, username: 'shiroko', email: 'shiroko@banet.demo', emailConfirmed: true, displayName: 'Shiroko', country: 'CN', region: 'Shanghai', lastLogin: nowSec - 18000, regTime: nowSec - 86400 * 90, ghostCardId: 4, banned: false, cardCount: 1 },
    { auId: 1005, username: 'yuuka', email: 'yuuka@banet.demo', emailConfirmed: false, displayName: 'Yuuka', country: 'JP', region: 'Kanagawa', lastLogin: nowSec - 86400, regTime: nowSec - 86400 * 60, ghostCardId: 5, banned: false, cardCount: 1 },
  ]

  const adminUserDetails: Record<number, SdxAdminUserDetail> = Object.fromEntries(
    adminUsers.map((u) => [
      u.auId,
      {
        user: {
          auId: u.auId,
          username: u.username,
          email: u.email,
          emailConfirmed: u.emailConfirmed,
          displayName: u.displayName,
          country: u.country,
          region: u.region,
          lastLogin: u.lastLogin,
          regTime: u.regTime,
          profileLocation: u.region,
          profileBio: `${u.displayName} on SorutoDX`,
          profilePicture: avatarSvg(u.auId, u.displayName),
          ghostCardId: u.ghostCardId,
          optOutLeaderboard: false,
          canModifyKeychips: u.auId === 1001,
          hideCountry: false,
          displayCandidates: true,
          banned: u.banned,
          banReason: u.banReason,
        },
        role: u.role,
        cards: [
          {
            id: u.auId - 900,
            extId: u.auId * 100 + 1,
            luid: `0114514019198100${String(u.auId).slice(-4)}`,
            isGhost: false,
            rankingBanned: false,
            status: 1,
            registerTime: daysAgoIso(90),
            accessTime: hoursAgoIso(2),
          },
        ],
        keychips: u.auId === 1001 ? [{ id: 1, keychipId: 'A39E-01R94432534' }] : [],
        games: {
          mai2: { rating: 15842 - (u.auId - 1001) * 120, plays: 412 },
          chu3: { rating: 1684 - (u.auId - 1001) * 15, plays: 298 },
        },
        sanctions: sanctions.filter((s) => s.auId === u.auId),
        onlineSessions: u.auId === 1001 ? [{ token: 'sess-mai2-01', gameId: 'SDEZ', lastUse: hoursAgoIso(0.1) }] : [],
        arcades: u.auId === 1001 ? [{ arcadeId: 1, name: 'Shibuya Arcade', role: 'owner' }] : [],
      },
    ]),
  )

  return {
    me,
    keychips: ['A39E-01R94432534', 'A63E-01C22810944'],
    botBinding: {
      externalUserId: '882910441',
      externalUsername: 'sora#0001',
      createdAt: nowSec - 86400 * 30,
      updatedAt: nowSec - 86400 * 2,
    },
    oauthAccounts: [
      { provider: 'discord', providerUserId: '882910441', providerName: 'sora', providerEmail: 'sora@banet.demo' },
      { provider: 'github', providerUserId: '491022', providerName: 'sora-dev', providerEmail: 'sora@banet.demo' },
    ],
    passkeys: [
      { credentialId: 'pk-macbook-touchid', label: 'MacBook Pro Touch ID', createdAt: daysAgoIso(24) },
    ],
    sdgbStatus: {
      enabled: true,
      ready: true,
      localOnlyMusicAbove: 100000,
      liveSessions: 14,
      socks: true,
      maiEncoding: 'UTF-8',
    },
    sdgbForwards: [
      { id: 1, api: 'GetUserPreviewApi', succeeded: true, detail: '200 OK (42ms)', officialUserId: 9012441, createdAt: hoursAgoIso(1) },
      { id: 2, api: 'UpsertUserAllApi', succeeded: true, detail: '200 OK (68ms)', officialUserId: 9012441, createdAt: hoursAgoIso(1.2) },
      { id: 3, api: 'GetUserMusicApi', succeeded: true, detail: '200 OK (51ms)', officialUserId: 9012441, createdAt: hoursAgoIso(4) },
    ],
    settings: [
      { key: 'mai2.unlock_all_music', value: true, type: 'boolean', game: 'mai2' },
      { key: 'mai2.unlock_all_collections', value: true, type: 'boolean', game: 'mai2' },
      { key: 'mai2.max_ticket_count', value: 5, type: 'number', game: 'mai2' },
      { key: 'chu3.unlock_all_music', value: true, type: 'boolean', game: 'chu3' },
      { key: 'chu3.unlimited_tickets', value: false, type: 'boolean', game: 'chu3' },
      { key: 'ongeki.unlock_all_cards', value: true, type: 'boolean', game: 'ongeki' },
      { key: 'general.auto_rival_sync', value: true, type: 'boolean', game: 'general' },
    ],
    regions: {
      countries: [
        { code: 'JPN', name: 'Japan' },
        { code: 'CHN', name: 'China' },
        { code: 'USA', name: 'United States' },
        { code: 'TWN', name: 'Taiwan' },
      ],
      regions: {
        JPN: [
          { id: 13, key: 'tokyo', name: 'Tokyo' },
          { id: 14, key: 'kanagawa', name: 'Kanagawa' },
          { id: 27, key: 'osaka', name: 'Osaka' },
        ],
        CHN: [
          { id: 31, key: 'shanghai', name: 'Shanghai' },
          { id: 11, key: 'beijing', name: 'Beijing' },
          { id: 44, key: 'guangdong', name: 'Guangdong' },
        ],
        USA: [{ id: 6, key: 'california', name: 'California' }],
        TWN: [{ id: 1, key: 'taipei', name: 'Taipei' }],
      },
    },
    arcades,
    musicCatalog,
    gameSummary,
    gameTrends: {
      mai2: makeTrend(15720, 9),
      chu3: makeTrend(1660, 2),
      ongeki: makeTrend(1585, 2),
      wacca: makeTrend(2410, 5),
    },
    gameRecents: {
      mai2: mai2Recents,
      chu3: chu3Recents,
      ongeki: ongekiRecents,
      wacca: waccaRecents,
    },
    gameRankings: {
      mai2: makeRanking(16120, 140, 100.42),
      chu3: makeRanking(1712, 14, 1006420),
      ongeki: makeRanking(1658, 18, 1005120),
      wacca: makeRanking(2620, 45, 991420),
    },
    gameOptions: {
      mai2: { noteSpeed: 7, touchSpeed: 6, slideSpeed: 0, mirrorMode: 0, trackSkip: 1, dispJudge: 2 },
      chu3: { speed: 10, fieldWallPosition: 4, mirrorFumen: 0, trackSkip: 1, judgeTimingOffset: 0 },
      ongeki: { speed: 11, mirror: 0, judgeTiming: 0, fieldWall: 3 },
      wacca: { noteSpeed: 4, mirror: 0 },
    },
    mai2Music: [
      { musicId: 11521, level: 3, playCount: 18, achievement: 1006821, deluxscoreMax: 2680, scoreRank: 13, comboStatus: 1, syncStatus: 0 },
      { musicId: 11432, level: 3, playCount: 12, achievement: 1009412, deluxscoreMax: 2410, scoreRank: 13, comboStatus: 3, syncStatus: 2 },
      { musicId: 11388, level: 3, playCount: 9, achievement: 1004210, deluxscoreMax: 2120, scoreRank: 12, comboStatus: 0, syncStatus: 0 },
      { musicId: 11204, level: 4, playCount: 15, achievement: 1001850, deluxscoreMax: 2390, scoreRank: 12, comboStatus: 0, syncStatus: 0 },
      { musicId: 11109, level: 3, playCount: 7, achievement: 1008920, deluxscoreMax: 1980, scoreRank: 13, comboStatus: 2, syncStatus: 1 },
      { musicId: 11044, level: 3, playCount: 11, achievement: 1005640, deluxscoreMax: 2260, scoreRank: 13, comboStatus: 1, syncStatus: 0 },
    ],
    chu3Music: [
      { musicId: 2041, level: 3, playCount: 22, scoreMax: 1008420, missCount: 0, maxComboCount: 1840, isFullCombo: true, isAllJustice: false, isSuccess: true, fullChain: 1, maxChain: 1840, scoreRank: 13, theoryCount: 0 },
      { musicId: 2142, level: 3, playCount: 14, scoreMax: 1009650, missCount: 0, maxComboCount: 1510, isFullCombo: true, isAllJustice: true, isSuccess: true, fullChain: 2, maxChain: 1510, scoreRank: 13, theoryCount: 1 },
      { musicId: 2190, level: 3, playCount: 19, scoreMax: 1006110, missCount: 3, maxComboCount: 1620, isFullCombo: false, isAllJustice: false, isSuccess: true, fullChain: 0, maxChain: 1200, scoreRank: 12, theoryCount: 0 },
      { musicId: 2115, level: 3, playCount: 8, scoreMax: 1007900, missCount: 0, maxComboCount: 1710, isFullCombo: true, isAllJustice: false, isSuccess: true, fullChain: 1, maxChain: 1710, scoreRank: 13, theoryCount: 0 },
    ],
    ongekiMusic: [
      { musicId: 3045, level: 3, playCount: 11, techScoreMax: 1007820, techScoreRank: 10, battleScoreMax: 12450000, battleScoreRank: 9, platinumScoreMax: 2810, maxComboCount: 1420, maxOverKill: 420, maxTeamOverKill: 840, isFullBell: true, isFullCombo: true, isAllBreake: false, clearStatus: 1 },
      { musicId: 3078, level: 3, playCount: 15, techScoreMax: 1004910, techScoreRank: 9, battleScoreMax: 11890000, battleScoreRank: 8, platinumScoreMax: 2620, maxComboCount: 1180, maxOverKill: 380, maxTeamOverKill: 760, isFullBell: true, isFullCombo: false, isAllBreake: false, clearStatus: 1 },
      { musicId: 3011, level: 3, playCount: 6, techScoreMax: 1009420, techScoreRank: 10, battleScoreMax: 13120000, battleScoreRank: 9, platinumScoreMax: 2940, maxComboCount: 1102, maxOverKill: 510, maxTeamOverKill: 980, isFullBell: true, isFullCombo: true, isAllBreake: true, clearStatus: 1 },
    ],
    waccaMusic: [
      { musicId: 4012, level: 2, playCount: 9, scoreMax: 994200 },
      { musicId: 4028, level: 2, playCount: 6, scoreMax: 997100 },
      { musicId: 4055, level: 3, playCount: 12, scoreMax: 986400 },
    ],
    mai2Rivals: [
      { rivalId: 100201, username: 'hina', userName: 'Hina', playerRating: 16120, highestRating: 16150, iconId: 102, plateId: 10, titleId: 20, lastPlayDate: hoursAgoIso(1) },
      { rivalId: 100301, username: 'arisu', userName: 'Arisu', playerRating: 15980, highestRating: 16010, iconId: 103, plateId: 12, titleId: 24, lastPlayDate: hoursAgoIso(2) },
    ],
    mai2Circle: {
      circleId: 10,
      circleName: 'Schale Rhythm',
      circleRank: 2,
      circlePoint: 48200,
      circleClass: 6,
      myPoint: 16400,
      memberCount: 3,
      leaderExtId: 100101,
      leaderName: 'Sora',
      isLeader: true,
      canManage: true,
      isMember: true,
      createdAt: daysAgoIso(90),
      updatedAt: hoursAgoIso(3),
      classOverride: null,
      autoCircleClass: 6,
      members: [
        { extId: 100101, userName: 'Sora', playerRating: 15842, highestRating: 15890, iconId: 101, plateId: 10, titleId: 20, circlePoint: 16400, lastPlayDate: hoursAgoIso(1), isLeader: true },
        { extId: 100201, userName: 'Hina', playerRating: 16120, highestRating: 16150, iconId: 102, plateId: 11, titleId: 21, circlePoint: 18900, lastPlayDate: hoursAgoIso(1), isLeader: false },
        { extId: 100301, userName: 'Arisu', playerRating: 15980, highestRating: 16010, iconId: 103, plateId: 12, titleId: 22, circlePoint: 12900, lastPlayDate: hoursAgoIso(2), isLeader: false },
      ],
    },
    mai2CircleRanking: [
      { rank: 1, circleId: 11, circleName: 'Gehenna Beats', circleClass: 7, leaderExtId: 100401, leaderName: 'Shiroko', circlePoint: 54100, memberCount: 4 },
      { rank: 2, circleId: 10, circleName: 'Schale Rhythm', circleClass: 6, leaderExtId: 100101, leaderName: 'Sora', circlePoint: 48200, memberCount: 3 },
      { rank: 3, circleId: 12, circleName: 'Millennium DX', circleClass: 5, leaderExtId: 100501, leaderName: 'Yuuka', circlePoint: 31800, memberCount: 3 },
    ],
    mai2CircleRequests: {
      incoming: [
        { id: 901, circleId: 10, circleName: 'Schale Rhythm', applicantExtId: 100401, applicantName: 'Shiroko', applicantRating: 15700, applicantIconId: 104, createdAt: hoursAgoIso(4) },
      ],
      outgoing: null,
    },
    mai2FriendBattle: {
      classRank: 18,
      udemae: {
        rate: 2450,
        maxRate: 2520,
        classValue: 18,
        maxClassValue: 18,
        totalWinNum: 64,
        totalLoseNum: 19,
        maxWinNum: 12,
        maxLoseNum: 3,
        winNum: 4,
        loseNum: 1,
        npcTotalWinNum: 38,
        npcTotalLoseNum: 4,
        npcMaxWinNum: 15,
        npcMaxLoseNum: 1,
        npcWinNum: 5,
        npcLoseNum: 0,
      },
    },
    mai2FriendSeasons: [
      { seasonId: 42, point: 1840, rank: 3, rewardGet: true, userName: 'Sora', recordDate: daysAgoIso(2) },
      { seasonId: 41, point: 2120, rank: 2, rewardGet: true, userName: 'Sora', recordDate: daysAgoIso(32) },
    ],
    mai2Photos: [
      { fileName: 'photo_01.jpg', dataUri: photoSvg(0, 'Pandora Paradoxxx', '100.6821%') },
      { fileName: 'photo_02.jpg', dataUri: photoSvg(1, 'Regulus', '100.9412%') },
    ],
    mai2Portrait: {
      hasPortrait: true,
      updatedAtMs: Date.now() - 3_600_000,
      dataUri: avatarSvg(1, 'SO'),
    },
    chu3Rivals: [
      {
        rivalExtId: 100201, userName: 'Hina', playerRating: 1712, highestRating: 1718, level: 92,
        teamId: 20, teamName: 'Kivotos Lab', characterId: 101, charaIllustId: 101,
        nameplateId: 1, frameId: 1, stageId: 1, trophyId: 1, classEmblemBase: 5, classEmblemMedal: 5,
        avatarWear: 1, avatarHead: 1, avatarFace: 1, avatarSkin: 1, avatarItem: 1, avatarFront: 1, avatarBack: 1,
        isFavorite: true, addedAt: daysAgoIso(40),
      },
    ],
    chu3Favorites: { music: [2041, 2142], musicMax: 20, character: [101, 102], characterMax: 10 },
    chu3Team: {
      teamId: 20,
      teamName: 'Kivotos Lab',
      emblemId: 3,
      teamRank: 1,
      teamPoint: 62400,
      myPoint: 24100,
      memberCount: 2,
      leaderExtId: 100101,
      leaderName: 'Sora',
      isLeader: true,
      canManage: true,
      isMember: true,
      createdAt: daysAgoIso(110),
      updatedAt: hoursAgoIso(2),
      members: [
        { extId: 100101, userName: 'Sora', level: 88, playerRating: 1684, highestRating: 1692, characterId: 101, charaIllustId: 101, teamPoint: 24100, lastPlayDate: hoursAgoIso(2), isLeader: true },
        { extId: 100201, userName: 'Hina', level: 92, playerRating: 1712, highestRating: 1718, characterId: 102, charaIllustId: 102, teamPoint: 38300, lastPlayDate: hoursAgoIso(1), isLeader: false },
      ],
    },
    chu3TeamRanking: [
      { rank: 1, teamId: 20, teamName: 'Kivotos Lab', emblemId: 3, leaderExtId: 100101, leaderName: 'Sora', teamPoint: 62400, memberCount: 2 },
      { rank: 2, teamId: 21, teamName: 'Abydos Runners', emblemId: 5, leaderExtId: 100401, leaderName: 'Shiroko', teamPoint: 49100, memberCount: 3 },
    ],
    chu3TeamRequests: { incoming: [], outgoing: null },
    ongekiRivals: [
      { rivalExtId: 100201, userName: 'Hina', playerRating: 1658, highestRating: 1664, level: 74, battlePoint: 18420, bestBattlePoint: 18600, cardId: 1001, characterId: 100, nameplateId: 1, trophyId: 1 },
    ],
    ongekiProgress: {
      chapters: [
        { chapterId: 10001, jewelCount: 420, isStoryWatched: true, isClear: true },
        { chapterId: 10002, jewelCount: 180, isStoryWatched: true, isClear: false },
      ],
      stories: [
        { storyId: 1, lastChapterId: 10002, jewelCount: 600 },
      ],
      memoryChapters: [
        { chapterId: 70001, jewelCount: 150, isDialogWatched: true, isStoryWatched: true, isBossWatched: true, isClear: true, isEndingWatched: false, gaugeId: 1, gaugeNum: 100 },
      ],
    },
    adminUsers,
    adminUserDetails,
    adminCards: [
      { id: 101, extId: 100101, luid: '01145140191981000001', netUserId: 1001, username: 'sora', isGhost: false, rankingBanned: false, status: 1, registerTime: daysAgoIso(160), accessTime: hoursAgoIso(1) },
      { id: 102, extId: 100102, luid: '01145140191981000002', netUserId: 1001, username: 'sora', isGhost: false, rankingBanned: false, status: 1, registerTime: daysAgoIso(45), accessTime: daysAgoIso(3) },
      { id: 103, extId: 100201, luid: '01145140191981000003', netUserId: 1002, username: 'hina', isGhost: false, rankingBanned: false, status: 1, registerTime: daysAgoIso(140), accessTime: hoursAgoIso(1) },
      { id: 104, extId: 100301, luid: '01145140191981000004', netUserId: 1003, username: 'arisu', isGhost: false, rankingBanned: false, status: 1, registerTime: daysAgoIso(110), accessTime: hoursAgoIso(2) },
    ],
    adminSessions: [
      { token: 'sess-mai2-01', auId: 1001, username: 'sora', gameId: 'SDEZ', lastUse: hoursAgoIso(0.1), lastUseMs: Date.now() - 360_000, online: true, machineId: 11, serial: 'A39E-01R94432534', arcadeId: 1, arcadeName: 'Shibuya Arcade' },
      { token: 'sess-chu3-02', auId: 1002, username: 'hina', gameId: 'SDHD', lastUse: hoursAgoIso(0.2), lastUseMs: Date.now() - 720_000, online: true, machineId: 12, serial: 'A63E-01C22810944', arcadeId: 1, arcadeName: 'Shibuya Arcade' },
    ],
    adminKeychips: [
      { id: 1, auId: 1001, username: 'sora', keychipId: 'A39E-01R94432534', online: true, machineId: 11, arcadeId: 1, arcadeName: 'Shibuya Arcade', enabled: true, otaEnable: true, lastSeen: hoursAgoIso(0.1), lastIp: '203.0.113.10', lastGame: 'SDEZ', lastVer: '1.45' },
      { id: 2, auId: 1001, username: 'sora', keychipId: 'A63E-01C22810944', online: true, machineId: 12, arcadeId: 1, arcadeName: 'Shibuya Arcade', enabled: true, otaEnable: false, lastSeen: hoursAgoIso(0.3), lastIp: '203.0.113.10', lastGame: 'SDHD', lastVer: '2.25' },
    ],
    adminRoles: [
      { auId: 1001, username: 'sora', displayName: 'Sora', role: 'super_admin', permissions: ['*'], createdAt: daysAgoIso(180), updatedAt: daysAgoIso(180) },
      { auId: 1002, username: 'hina', displayName: 'Hina', role: 'moderator', permissions: ['moderation:read', 'moderation:write', 'users:read'], grantedBy: 1001, grantedByName: 'sora', createdAt: daysAgoIso(60), updatedAt: daysAgoIso(10) },
    ],
    adminAudit: [
      { id: 1, actorAuId: 1001, actorName: 'sora', action: 'arcade.update', targetType: 'arcade', targetId: '1', reason: 'Updated IP allowlist', ip: '203.0.113.10', createdAt: hoursAgoIso(2) },
      { id: 2, actorAuId: 1002, actorName: 'hina', action: 'moderation.decide', targetType: 'moderation_item', targetId: '701', reason: 'Warned user for naming violation', ip: '198.51.100.4', createdAt: daysAgoIso(2) },
      { id: 3, actorAuId: 1001, actorName: 'sora', action: 'config.reload', targetType: 'system', targetId: 'runtime', reason: 'Reloaded censor dictionary', ip: '203.0.113.10', createdAt: daysAgoIso(4) },
    ],
    adminPolicies: {
      policy: { requireMachine: false, checkIp: true, strictIp: false },
      defaults: { placeId: '0001', placeName: 'SorutoDX Default', country: 'JPN', region0: 'Tokyo', regionNames: ['Tokyo', 'Shibuya-ku'] },
      persistedOverrides: {},
    },
    adminConflicts: {
      placeIdCollisions: [],
      machineMismatches: [],
      totalIssues: 0,
    },
    moderationItems: [
      { id: 702, kind: 'user_name', targetId: '1005', auId: 1005, content: 'BadName99', originalContent: 'Yuuka', provider: 'keyword', reason: 'Flagged by filter', status: 'pending', createdAt: hoursAgoIso(3), updatedAt: hoursAgoIso(3), reportCount: 2 },
      { id: 701, kind: 'mai2_circle_name', targetId: '12', auId: 1005, content: 'Spam Circle', provider: 'user_report', reason: 'Spam report', status: 'warned', reviewerAuId: 1002, reviewedAt: daysAgoIso(2), createdAt: daysAgoIso(3), updatedAt: daysAgoIso(2), reportCount: 3 },
    ],
    moderationReports: {
      702: [
        { id: 1, kind: 'user_name', targetId: '1005', reporterAuId: 1003, reason: 'Inappropriate display name', createdAt: hoursAgoIso(4) },
        { id: 2, kind: 'user_name', targetId: '1005', reporterAuId: 1004, reason: 'Violation of naming policy', createdAt: hoursAgoIso(3) },
      ],
    },
    sanctions,
    appeals: [
      { id: 801, sanctionId: 501, auId: 1005, reason: 'Already renamed circle, please clear warning.', status: 'pending', moderationItemId: 701, createdAt: daysAgoIso(1), updatedAt: daysAgoIso(1), sanction: sanctions[0] },
    ],
    titleTls: { SDEZ: true, SDHD: true, SDDT: false, SDEY: false },
    downloadInis: [
      {
        id: 1,
        fileName: 'SDEZ_1.45_opt.ini',
        title: 'maimai DX 1.45 Option',
        gameId: 'SDEZ',
        optVersion: '1.45.00',
        gameDesc: 'maimai DX PRiSM',
        partSize: '1048576',
        imageUrl: 'https://cdn.example.invalid/sdez/145.opt',
        reportUrl: 'https://allnet.example.invalid/report',
        reportInterval: 300,
        releaseType: 1,
        immediatelyRelease: 1,
        content: '[OPTION]\nGAME_ID=SDEZ\nVERSION=1.45.00\n',
        createdAt: nowSec - 86400 * 10,
        updatedAt: nowSec - 86400 * 2,
      },
    ],
    downloadAssignments: [
      { id: 1, serial: 'A39E-01R94432534', gameId: 'SDEZ', version: '1.45', iniId: 1, iniFileName: 'SDEZ_1.45_opt.ini', iniTitle: 'maimai DX 1.45 Option', enabled: true, createdAt: nowSec - 86400 * 5, updatedAt: nowSec - 86400 * 2 },
    ],
    downloadReports: [
      { id: 1, serial: 'A39E-01R94432534', gameId: 'SDEZ', version: '1.45', imageType: 'OPT', state: 100, totalSegmentCount: '12', downloadedSegmentCount: '12', payload: 'ok', clientIp: '203.0.113.10', createdAt: nowSec - 3600 },
    ],
    loaderStates: [
      { id: 1, serial: 'A39E-01R94432534', numFilesToDownload: '12', numFilesDownloaded: '12', downloadState: 'COMPLETE', payload: 'ready', clientIp: '203.0.113.10', createdAt: nowSec - 3600 },
    ],
    loginBonusPresets: [
      { id: 1, version: 225, presetName: 'Welcome Bonus', isEnabled: true },
    ],
    loginBonusEntries: [
      { id: 1, presetId: 1, loginBonusName: 'Day 1', presentId: 1001, presentName: 'Penguin Statue', itemNum: 1, needLoginDayCount: 1, loginBonusCategoryType: 1 },
      { id: 2, presetId: 1, loginBonusName: 'Day 3', presentId: 1002, presentName: 'Map Ticket x3', itemNum: 3, needLoginDayCount: 3, loginBonusCategoryType: 2 },
    ],
    unlockChallenges: [
      { id: 1, unlockChallengeId: 101, challengeName: 'Luminous Trial I', courseId1: 1, courseId2: 2, courseId3: 3, courseId4: 0, courseId5: 0, borderScore: 975000, rewardId: 2041, rewardType: 1, version: 225 },
    ],
    chu3Rankings: [
      { id: 1, musicId: 2041, point: 980, type: 1, sortOrder: 1, enable: true },
      { id: 2, musicId: 2142, point: 860, type: 1, sortOrder: 2, enable: true },
    ],
    ongekiEvents: [
      { id: 1001, type: 1, startDate: '2026-01-01 00:00:00', endDate: '2026-12-31 23:59:59', enable: true },
      { id: 1002, type: 2, startDate: '2026-03-01 00:00:00', endDate: '2026-06-30 23:59:59', enable: true },
    ],
    ongekiRankings: [
      { id: 1, musicId: 3045, point: 1200, userName: 'Sora', type: 1, sortOrder: 1, enable: true },
    ],
    nextId: 2000,
  }
}

let cachedState: MockState | null = null

export function getMockState(): MockState {
  if (cachedState) return cachedState
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (raw) {
        cachedState = JSON.parse(raw) as MockState
        return cachedState
      }
    } catch {
      // ignore corrupted storage
    }
  }
  cachedState = createInitialMockState()
  saveMockState()
  return cachedState
}

export function saveMockState(): void {
  if (!cachedState || typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedState))
  } catch {
    // ignore quota errors
  }
}

export function resetMockState(): MockState {
  cachedState = createInitialMockState()
  saveMockState()
  return cachedState
}

export function getCardSummaryForMock(state: MockState): CardSummary {
  return {
    mai2: { name: state.gameSummary.mai2.name, rating: state.gameSummary.mai2.rating, lastLogin: state.gameSummary.mai2.lastSeen },
    chu3: { name: state.gameSummary.chu3.name, rating: state.gameSummary.chu3.rating, lastLogin: state.gameSummary.chu3.lastSeen },
    ongeki: { name: state.gameSummary.ongeki.name, rating: state.gameSummary.ongeki.rating, lastLogin: state.gameSummary.ongeki.lastSeen },
    wacca: { name: state.gameSummary.wacca.name, rating: state.gameSummary.wacca.rating, lastLogin: state.gameSummary.wacca.lastSeen },
  }
}
