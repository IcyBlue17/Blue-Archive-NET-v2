// Complete API types matching API_CONTRACT.md for AquaDX (/api/v2/*) and SorutoDX (/api/sdx/*)

// ─── Shared Pagination & DangerGuard ──────────────────────────────────────────

export interface PaginatedV2<T> {
  content: T[]
  totalPages: number
  totalElements: number
}

export interface PaginatedResp<T> {
  items: T[]
  total: number
  page: number
  size: number
  totalPages: number
}

export interface DangerGuard {
  confirmToken: string
  reason: string
}

export interface ConfirmTokenResp {
  confirmToken: string
  expiresAt: string
  ttlSeconds: number
}

// ─── 1. Auth & User ───────────────────────────────────────────────────────────

export interface Card {
  id?: number
  extId?: number
  luid: string
  registerTime?: string
  accessTime?: string
  isGhost?: boolean
  rankingBanned?: boolean
}

export interface AquaNetUser {
  auId?: number
  username: string
  displayName: string
  email?: string
  country: string
  region?: string
  regTime: number
  lastLogin?: number
  profileLocation?: string | null
  profileBio?: string | null
  profilePicture?: string | null
  optOutOfLeaderboard?: boolean
  emailConfirmed?: boolean
  ghostCard?: Card
  cards?: Card[]
  keychip?: string | null
  /** `GET /api/sdx/me` extras. */
  hideCountry?: boolean
  displayCandidates?: boolean
  canModifyKeychips?: boolean
  computedName?: string
  /** Has an admin-panel role; permissions come from `/api/sdx/admin/me`. */
  isAdmin?: boolean
}

/** One of the signed-in user's keychips (`/api/sdx/me/keychips`). */
export interface Keychip {
  /** Segatools form, `A63E-01234561337`. */
  keychipId: string
  /** Normalized, no dash. */
  serial: string
  /** The 11 characters a cabinet sends. */
  short: string
}

/** GET /api/sdx/users/{username}: the public part of an account (no email, cards or keychips). */
export interface PublicUser {
  username: string
  displayName: string
  profilePicture?: string | null
  profileBio?: string | null
  profileLocation?: string | null
  /** Absent when the owner hides it. */
  country?: string
  regTime: number
  /** Not sent by SorutoDX; the profile header shows it only if present. */
  region?: string
}

/** GET /api/sdx/users/{username}/avatar: game art for the default avatar (204 when none). */
export interface PublicAvatar {
  game: string
  iconId?: number
  characterId?: number
  cardId?: number
}

export interface OAuthLinkedAccount {
  provider: string
  providerUserId?: string
  providerEmail?: string
  providerName?: string
}

export interface PasskeyCredentialRow {
  credentialId: string
  label?: string
  createdAt?: string
}

export interface BotBindingInfo {
  externalUserId: string
  externalUsername?: string | null
  createdAt: number
  updatedAt: number
}

// ─── 2. Cards, Bridge & Transfer ──────────────────────────────────────────────

export interface CardSummaryGame {
  name: string
  /** Missing on another player's /api/sdx/users/{username}/games when their stats are not public. */
  rating: number
  lastLogin: string
}

export interface CardSummary {
  mai2?: CardSummaryGame | null
  chu3?: CardSummaryGame | null
  ongeki?: CardSummaryGame | null
  wacca?: CardSummaryGame | null
  diva?: CardSummaryGame | null
}

export interface Spad0ImportResult {
  accessCode: string
  companyCode: number
  idm: string
  dfc: number
  registered: boolean
  linked: boolean
}

export interface SdgbStatus {
  enabled: boolean
  ready: boolean
  localOnlyMusicAbove: number
  liveSessions: number
  socks: boolean
  maiEncoding: string
}

export interface SdgbForward {
  id: number
  api: string
  succeeded: boolean
  detail: string
  officialUserId: number
  createdAt: string
}

export interface AllNetClient {
  dns: string
  card: string
  keychip: string
  game: string
  version: string
  [k: string]: unknown
}

export interface TrCheckGood {
  ok?: boolean
  [k: string]: unknown
}

export interface TrStreamMessage {
  type?: string
  message?: string
  [k: string]: unknown
}

// ─── 3. Games ─────────────────────────────────────────────────────────────────

export interface MusicMeta {
  id: number
  name: string
  artist?: string
  genre?: string
  bpm?: number
  cover?: string
  notes?: Array<{ lv: number; designer?: string; notes?: number }>
  worldsEndTag?: string
  worldsEndStars?: number
}

export interface TrendEntry {
  date: string
  rating: number
  plays?: number
}

export interface RankCount {
  name: string
  count: number
}

export interface GenericGamePlaylog {
  id?: number
  musicId: number
  level: number
  playDate: string
  userPlayDate?: string
  achievement: number
  score?: number
  scoreRank?: number
  maxCombo: number
  totalCombo?: number
  afterRating: number
  beforeRating: number
  isFullCombo?: boolean
  isAllPerfect?: boolean
  isAllJustice?: boolean
  isNewRecord?: boolean
  isAchieveNewRecord?: boolean
  newRecord?: boolean
  track?: number
  placeName?: string
  romVersion?: string
  fastCount?: number
  lateCount?: number
  worldsEndTag?: string
  // CHUNITHM (chu3)
  judgeHeaven?: number
  judgeCritical?: number
  judgeJustice?: number
  judgeAttack?: number
  judgeGuilty?: number
  rateTap?: number
  rateHold?: number
  rateSlide?: number
  rateAir?: number
  rateFlick?: number
  fullChainKind?: number
  skillId?: number
  skillLevel?: number
  skillName?: string
  // maimai DX (mai2)
  tapCriticalPerfect?: number
  tapPerfect?: number
  tapGreat?: number
  tapGood?: number
  tapMiss?: number
  holdCriticalPerfect?: number
  holdPerfect?: number
  holdGreat?: number
  holdGood?: number
  holdMiss?: number
  slideCriticalPerfect?: number
  slidePerfect?: number
  slideGreat?: number
  slideGood?: number
  slideMiss?: number
  touchCriticalPerfect?: number
  touchPerfect?: number
  touchGreat?: number
  touchGood?: number
  touchMiss?: number
  breakCriticalPerfect?: number
  breakPerfect?: number
  breakGreat?: number
  breakGood?: number
  breakMiss?: number
  deluxscore?: number
  maxDeluxscore?: number
  comboStatus?: number
  syncStatus?: number
  // O.N.G.E.K.I. (ongeki)
  judgeCriticalBreak?: number
  judgeBreak?: number
  judgeHit?: number
  judgeMiss?: number
  bellCount?: number
  totalBellCount?: number
  damageCount?: number
  overDamage?: number
  techScore?: number
  techScoreRank?: number
  battleScore?: number
  battleScoreRank?: number
  platinumScore?: number
  maxPlatinumScore?: number
  isFullBell?: boolean
  isAllBreak?: boolean
  isTechNewRecord?: boolean
  // WACCA (wacca)
  judgeMarvelous?: number
  judgeGreat?: number
  judgeGood?: number
  [k: string]: unknown
}

export interface GenericGameSummary {
  name: string
  iconId?: number
  aquaUser?: AquaNetUser
  serverRank: number
  accuracy: number
  rating: number
  ratingHighest: number
  ranks: RankCount[]
  detailedRanks: Record<string, Record<string, number>>
  maxCombo: number
  fullCombo: number
  allPerfect: number
  totalScore: number
  plays: number
  totalPlayTime: number
  joined: string
  lastSeen: string
  lastVersion: string
  ratingComposition?: Record<string, unknown>
  recent: GenericGamePlaylog[]
  rival?: boolean
  rivalExtId?: number | null
  favorites?: number[]
  stageId?: number
}

export interface RecentPlaylogPage {
  items: GenericGamePlaylog[]
  total: number
  page: number
  pageSize: number
}

export interface GenericRankingPlayer {
  rank: number
  name: string
  rating: number
  lastSeen: string
  accuracy: number
  fullCombo: number
  allPerfect: number
  username: string
  profilePicture?: string
  iconId?: number
  characterId?: number
  cardId?: number
}

export interface Chu3UserMusicDetail {
  musicId: number
  level: number
  playCount: number
  scoreMax: number
  missCount: number
  maxComboCount: number
  isFullCombo?: boolean
  isAllJustice?: boolean
  isSuccess?: boolean
  fullChain: number
  maxChain: number
  scoreRank: number
  isLock?: boolean
  theoryCount: number
  ext1?: number
}

export interface OngekiUserMusicDetail {
  musicId: number
  level: number
  playCount: number
  techScoreMax: number
  techScoreRank: number
  battleScoreMax: number
  battleScoreRank: number
  platinumScoreMax: number
  maxComboCount: number
  maxOverKill: number
  maxTeamOverKill: number
  isFullBell?: boolean
  isFullCombo?: boolean
  isAllBreake?: boolean
  isLock?: boolean
  clearStatus?: number
  isStoryWatched?: boolean
  platinumScoreStar?: number
}

export interface Mai2UserMusicDetail {
  musicId: number
  level: number
  playCount: number
  achievement: number
  deluxscoreMax: number
  scoreRank: number
  comboStatus: number
  syncStatus: number
}

// CHUNITHM Specific
export interface Chu3FavoriteBox {
  music: number[]
  musicMax: number
  character: number[]
  characterMax: number
}

export type Chu3FavoriteKind = 1 | 3

export interface Chu3RivalEntry {
  rivalExtId: number
  username?: string
  userName: string
  profilePicture?: string
  playerRating: number
  highestRating: number
  level: number
  teamId: number
  teamName: string
  characterId: number
  charaIllustId: number
  nameplateId: number
  frameId: number
  stageId: number
  trophyId: number
  classEmblemBase: number
  classEmblemMedal: number
  avatarWear: number
  avatarHead: number
  avatarFace: number
  avatarSkin: number
  avatarItem: number
  avatarFront: number
  avatarBack: number
  isFavorite?: boolean
  addedAt: string
}

export interface Chu3TeamSummary {
  teamId: number
  teamName?: string
  emblemId?: number
  teamRank?: number
  teamPoint?: number
  myPoint?: number
  memberCount?: number
  leaderExtId?: number
  leaderName?: string
  leaderUsername?: string
  leaderProfilePicture?: string
  leaderCharacterId?: number
}

export interface Chu3TeamMember {
  extId: number
  username?: string
  userName: string
  profilePicture?: string
  level: number
  playerRating: number
  highestRating: number
  characterId: number
  charaIllustId: number
  teamPoint: number
  lastPlayDate: string
  isLeader: boolean
}

export interface Chu3TeamDetail extends Chu3TeamSummary {
  isLeader?: boolean
  canManage?: boolean
  isMember?: boolean
  createdAt?: string
  updatedAt?: string
  members?: Chu3TeamMember[]
}

export interface Chu3TeamRankEntry {
  rank: number
  teamId: number
  teamName: string
  emblemId: number
  leaderExtId?: number
  leaderName?: string
  leaderUsername?: string
  leaderProfilePicture?: string
  leaderCharacterId?: number
  teamPoint: number
  memberCount: number
}

export interface Chu3TeamJoinResult {
  status: 'pending'
  id: number
  teamId: number
  teamName: string
  emblemId: number
  createdAt: string
}

export interface Chu3TeamRequestBox {
  incoming: Array<{
    id: number
    teamId: number
    teamName: string
    emblemId: number
    applicantExtId: number
    applicantUsername?: string
    applicantName: string
    applicantProfilePicture?: string
    applicantLevel: number
    applicantRating: number
    applicantCharacterId: number
    createdAt: string
  }>
  outgoing?: {
    id: number
    teamId: number
    teamName: string
    emblemId: number
    leaderExtId: number
    leaderName: string
    leaderUsername?: string
    leaderProfilePicture?: string
    leaderCharacterId?: number
    createdAt: string
  } | null
}

export interface Chu3TeamCourseTrack {
  track: number
  type: 'music' | 'level'
  musicId?: number
  level?: number
  title?: string
  selectLevel?: number
}

export interface Chu3TeamCourseRanking {
  rank: number
  extId: number
  userName: string
  username?: string
  profilePicture?: string
  score: number
  playCount: number
  theoryCount: number
  isPlayed: boolean
  isClear: boolean
  isFullCombo: boolean
  isAllJustice: boolean
  recordDate?: string
}

export interface Chu3TeamCourse {
  orderId: number
  courseName: string
  ruleId: number
  life: number
  tracks: Chu3TeamCourseTrack[]
  isActive: boolean
  createdAt: string
  updatedAt: string
  closedAt?: string
  canManage: boolean
  ranking?: Chu3TeamCourseRanking[]
}

export interface Chu3TeamCourseHistory {
  items: Chu3TeamCourse[]
  total: number
  page: number
  size: number
  totalPages: number
}

export interface Chu3LxnsImportResult {
  playerName?: string | null
  friendCodeUsed?: number | null
  createdLocalProfile: boolean
  scoresFetched: number
  scoresInserted: number
  scoresUpdated: number
  scoresUnchanged: number
  recentsFetched: number
  recentsInserted: number
  recentsSkipped: number
  currentRating: number
  highestRating: number
  lastPlayDate?: string | null
  warnings: string[]
}

/** POST /api/sdx/game/mai2/import/lxns */
export interface Mai2LxnsImportResult {
  playerName?: string | null
  friendCodeUsed?: number | null
  lxnsRating?: number | null
  scoresFetched: number
  scoresInserted: number
  scoresUpdated: number
  scoresUnchanged: number
  scoresSkipped: number
  currentRating: number
  highestRating: number
  warnings: string[]
}

// maimai DX Specific
export type Mai2CircleClass = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8

export interface Mai2CircleSummary {
  circleId: number
  circleName?: string
  circleRank?: number
  circlePoint?: number
  circleClass?: Mai2CircleClass
  myPoint?: number
  memberCount?: number
  leaderExtId?: number
  leaderName?: string
  leaderUsername?: string
  leaderProfilePicture?: string
  leaderIconId?: number
}

export interface Mai2CircleMember {
  extId: number
  username?: string
  userName: string
  profilePicture?: string
  playerRating: number
  highestRating: number
  iconId: number
  plateId: number
  titleId: number
  circlePoint: number
  lastPlayDate: string
  isLeader: boolean
}

export interface Mai2CircleDetail extends Mai2CircleSummary {
  isLeader?: boolean
  canManage?: boolean
  isMember?: boolean
  createdAt?: string
  updatedAt?: string
  classOverride?: Mai2CircleClass | null
  autoCircleClass?: Mai2CircleClass
  members?: Mai2CircleMember[]
}

export interface Mai2CircleRankEntry {
  rank: number
  circleId: number
  circleName: string
  circleClass?: Mai2CircleClass
  leaderExtId?: number
  leaderName?: string
  leaderUsername?: string
  leaderProfilePicture?: string
  leaderIconId?: number
  circlePoint: number
  memberCount: number
}

export interface Mai2CircleJoinResult {
  status: 'pending'
  id: number
  circleId: number
  circleName: string
  createdAt: string
}

export interface Mai2CircleRequestBox {
  incoming: Array<{
    id: number
    circleId: number
    circleName: string
    applicantExtId: number
    applicantUsername?: string
    applicantName: string
    applicantProfilePicture?: string
    applicantRating: number
    applicantIconId: number
    createdAt: string
  }>
  outgoing?: {
    id: number
    circleId: number
    circleName: string
    leaderExtId: number
    leaderName: string
    leaderUsername?: string
    leaderProfilePicture?: string
    leaderIconId?: number
    createdAt: string
  } | null
}

export interface Mai2RivalEntry {
  rivalId: number
  username: string
  userName: string
  profilePicture?: string
  playerRating: number
  highestRating: number
  iconId: number
  plateId: number
  titleId: number
  lastPlayDate: string
}

export interface Mai2RivalScore {
  achievement: number
  deluxscoreMax: number
  comboStatus: number
  syncStatus: number
  scoreRank: number
  playCount: number
}

export interface Mai2RivalCompare {
  rival: Mai2RivalEntry
  wins: number
  losses: number
  draws: number
  rows: Array<{
    musicId: number
    level: number
    mine: Mai2RivalScore | null
    rival: Mai2RivalScore | null
    result: 'win' | 'lose' | 'draw' | null
  }>
}

export interface Mai2MusicStats {
  musicId: number
  levels: Array<{
    level: number
    plays: number
    players: number
    avgAchievement: number
    maxAchievement: number
    scoreRanks: Record<string, number>
    comboStatuses: Record<string, number>
    syncStatuses: Record<string, number>
    myRank: number | null
    leaderboard: Array<{
      rank: number
      username?: string
      userName: string | null
      profilePicture?: string
      iconId?: number
      anonymous: boolean
      achievement: number
      deluxscoreMax: number
      comboStatus: number
      syncStatus: number
      scoreRank: number
    }>
  }>
}

export type Mai2MusicStatsSummary = Record<string, { plays: number; players: number }>

/** SorutoDX /api/sdx/game/chu3/music-stats (AquaDX only has the maimai DX version). */
export interface Chu3MusicStats {
  musicId: number
  levels: Array<{
    level: number
    plays: number
    players: number
    avgScore: number
    maxScore: number
    fullCombos: number
    allJustices: number
    scoreRanks: Record<string, number>
    myRank?: number
    leaderboard: Array<{
      rank: number
      anonymous: boolean
      userName?: string
      username?: string
      profilePicture?: string
      characterId?: number
      scoreMax: number
      scoreRank: number
      isFullCombo: boolean
      isAllJustice: boolean
    }>
  }>
}

export type Chu3MusicStatsSummary = Mai2MusicStatsSummary

export interface Mai2UserUdemae {
  rate: number
  maxRate: number
  classValue: number
  maxClassValue: number
  totalWinNum: number
  totalLoseNum: number
  maxWinNum: number
  maxLoseNum: number
  winNum: number
  loseNum: number
  npcTotalWinNum: number
  npcTotalLoseNum: number
  npcMaxWinNum: number
  npcMaxLoseNum: number
  npcWinNum: number
  npcLoseNum: number
}

export interface Mai2FriendBattle {
  classRank: number
  udemae: Mai2UserUdemae
}

export interface Mai2FriendSeasonRanking {
  seasonId: number
  point: number
  rank: number
  rewardGet: boolean
  userName: string
  recordDate: string
}

// O.N.G.E.K.I. Specific
export interface OngekiRivalEntry {
  rivalExtId: number
  username?: string
  userName: string
  profilePicture?: string
  playerRating: number
  highestRating: number
  level: number
  battlePoint: number
  bestBattlePoint: number
  cardId: number
  characterId: number
  nameplateId: number
  trophyId: number
}

export interface OngekiProgress {
  chapters: Array<{ chapterId: number; jewelCount: number; isStoryWatched: boolean; isClear: boolean }>
  stories: Array<{ storyId: number; lastChapterId: number; jewelCount: number }>
  memoryChapters: Array<{
    chapterId: number
    jewelCount: number
    isDialogWatched: boolean
    isStoryWatched: boolean
    isBossWatched: boolean
    isClear: boolean
    isEndingWatched: boolean
    gaugeId: number
    gaugeNum: number
  }>
}

// ─── 4. Settings ──────────────────────────────────────────────────────────────

export interface GameOption {
  key: string
  value: string | number | boolean | null
  type: string
  game: string
  /** SorutoDX extras: a display title, a fixed list of choices, and a read-only flag. */
  title?: string
  input?: string
  options?: Array<string | number>
  locked?: boolean
}

// ─── 5. SorutoDX Places & Moderation ──────────────────────────────────────────

export interface AllNetRegionsResp {
  countries: Array<{ code: string; name: string }>
  regions: Record<string, Array<{ id: number; key: string; name: string }>>
}

export interface SdxMachine {
  id: number
  serial: string
  arcadeId: number
  gameId?: string
  board?: string
  country?: string
  timezone?: string
  otaEnable: boolean
  enabled: boolean
  memo?: string
  lastSeen?: string | null
  lastIp?: string
  lastGame?: string
  lastVer?: string
  online: boolean
}

export interface SdxArcadeMember {
  arcadeId: number
  auId: number
  username: string
  displayName?: string
  profilePicture?: string
  role: 'owner' | 'manager' | 'viewer' | string
}

export interface SdxArcade {
  id: number
  placeId: string
  placeIdOverride?: string
  name: string
  nickname: string
  country: string
  regionId: number
  regionName0?: string
  regionName1?: string
  regionName2?: string
  regionName3?: string
  timezone: string
  ip?: string
  createdAt?: string
  updatedAt?: string
  role?: 'owner' | 'manager' | 'viewer' | string
  machineCount?: number
  isAdminAccess?: boolean
  machines?: SdxMachine[]
  members?: SdxArcadeMember[]
}

export interface SdxArcadePublic {
  id: number
  placeId: string
  name: string
  nickname?: string
  country: string
  regionId: number
  regionName0?: string
  regionName1?: string
  regionName2?: string
  regionName3?: string
  timezone: string
  machineCount: number
  onlineCount: number
  machines: Array<{ id: number; gameId: string; board?: string; online: boolean; lastSeen?: string | null }>
}

export interface ArcadeWritePayload {
  name: string
  nickname?: string
  country?: string
  regionId?: number
  regionName0?: string
  regionName1?: string
  regionName2?: string
  regionName3?: string
  timezone?: string
  ip?: string
}

export interface MachineWritePayload {
  serial?: string
  gameId?: string
  board?: string
  country?: string
  timezone?: string
  otaEnable?: boolean
  enabled?: boolean
  memo?: string
}

export type ModerationKind =
  | 'user_name'
  | 'mai2_circle_name'
  | 'chu3_team_name'
  | 'chu3_team_course_name'
  | 'photo'
  | 'portrait'

export interface ReportResponse {
  status: string
  reportId: number
  reportCount: number
  threshold: number
  queued: boolean
  autoHidden: boolean
  itemId: number
}

export interface AppealResponse {
  status: string
  appeal: {
    id: number
    sanctionId: number
    auId: number
    reason: string
    status: string
    moderationItemId?: number
    createdAt: string
    updatedAt: string
  }
}

// ─── 6A. Legacy AquaDX Admin (/api/v2/admin/*) ────────────────────────────────

export interface AdminUserSummary {
  id: number
  username: string
  displayName: string
  email: string
  lastLogin: number
  regTime: number
  cardCount: number
}

export interface AdminCard {
  id: number
  extId: number
  luid: string
  registerTime: string
  accessTime: string
  isGhost: boolean
  rankingBanned: boolean
}

export interface AdminUserDetail extends AdminUserSummary {
  country: string
  region: string
  profileLocation: string | null
  profileBio: string | null
  profilePicture: string | null
  optOutOfLeaderboard: boolean
  emailConfirmed: boolean
  ghostCard: AdminCard
}

export interface DownloadIni {
  id: number
  fileName: string
  title: string
  gameId: string
  optVersion: string
  orderTime?: string
  gameDesc: string
  partSize: string
  imageUrl: string
  optionalInstallUrls?: string
  imageSize?: number
  imageHash?: string
  releaseTime?: string
  reportUrl: string
  reportInterval: number
  releaseType: number
  immediatelyRelease: number
  note?: string
  content: string
  createdAt: number
  updatedAt: number
}

export type DownloadIniWrite = Omit<DownloadIni, 'id' | 'content' | 'createdAt' | 'updatedAt'>

export interface DownloadAssignment {
  id: number
  serial: string
  gameId: string
  version: string
  iniId: number
  iniFileName: string
  iniTitle: string
  enabled: boolean
  createdAt: number
  updatedAt: number
}

export interface DownloadAssignmentWrite {
  serial: string
  gameId: string
  version: string
  iniId: number
  enabled: boolean
}

export interface DownloadReport {
  id: number
  serial?: string
  gameId?: string
  version?: string
  imageType: string
  state?: number
  totalSegmentCount?: string
  downloadedSegmentCount?: string
  payload: string
  clientIp?: string
  createdAt: number
}

export interface LoaderState {
  id: number
  serial?: string
  numFilesToDownload?: string
  numFilesDownloaded?: string
  downloadState?: string
  payload: string
  clientIp?: string
  createdAt: number
}

export interface LoginBonusPreset {
  id: number
  version: number
  presetName: string
  isEnabled: boolean
}

export interface LoginBonusEntry {
  id: number
  presetId: number
  loginBonusName: string
  presentId: number
  presentName: string
  itemNum: number
  needLoginDayCount: number
  loginBonusCategoryType: number
}

export interface UnlockChallengeRow {
  id: number
  unlockChallengeId: number
  challengeName: string
  courseId1: number
  courseId2: number
  courseId3: number
  courseId4: number
  courseId5: number
  borderScore: number
  rewardId: number
  rewardType: number
  version: number
}

export interface Chu3RankingEntry {
  id: number
  musicId: number
  point: number
  type: number
  sortOrder: number
  enable: boolean
}

export interface OngekiEventEntry {
  id: number
  type: number
  startDate: string
  endDate: string
  enable: boolean
}

export interface OngekiRankingEntry {
  id: number
  musicId: number
  point: number
  userName: string | null
  type: number
  sortOrder: number
  enable: boolean
}

// ─── 6B. SorutoDX Admin (/api/sdx/admin/*) ────────────────────────────────────

export interface SdxAdminMe {
  auId: number
  username: string
  displayName?: string
  role: string
  permissions: string[]
}

export interface SdxRoleAssignment {
  auId: number
  username: string
  displayName?: string
  profilePicture?: string
  role: string
  permissions: string[]
  grantedBy?: number
  grantedByName?: string
  createdAt: string
  updatedAt: string
}

export interface SdxRolesResp {
  roles: SdxRoleAssignment[]
  presets: Record<string, string[]>
  permissions: string[]
}

export interface SdxDashboardResp {
  service: {
    name: string
    startedAt: string
    uptimeSeconds: number
    goVersion: string
    goroutines: number
  }
  database: {
    healthy: boolean
    pool?: {
      maxOpenConnections: number
      openConnections: number
      inUse: number
      idle: number
      waitCount: number
      waitDurationMs: number
      maxIdleClosed: number
      maxIdleTimeClosed: number
      maxLifetimeClosed: number
    }
  }
  counts: Record<string, number>
  features?: Record<string, boolean>
  games: Array<{
    module: string
    calls?: number
    errors?: number
    apis?: Array<{ api: string; calls: number; errors: number; p50_ms?: number; p99_ms?: number }>
  }>
  recentAudit: Array<{
    id: number
    actorName: string
    action: string
    targetType: string
    targetId: string
    createdAt: string
  }>
  recentErrors: Array<{
    module: string
    api?: string
    errors: number
    calls?: number
    p99Ms?: number
  }>
  metricsPath: string
}

export interface SdxAuditItem {
  id: number
  actorAuId: number
  actorName: string
  action: string
  targetType: string
  targetId: string
  before?: unknown
  after?: unknown
  reason?: string
  ip: string
  createdAt: string
}

export interface SdxSanction {
  id: number
  auId: number
  kind: 'account_ban' | 'warn' | 'forced_rename' | 'force_rename' | 'upload_ban' | string
  reason: string
  expiresAt?: string
  active: boolean
  expired?: boolean
  appealed: boolean
  issuedBy: number
  issuerName?: string
  revokedBy?: number
  revokedAt?: string
  createdAt: string
}

export interface SdxAdminUserSummary {
  auId: number
  username: string
  email: string
  emailConfirmed: boolean
  displayName: string
  profilePicture?: string
  country: string
  region: string
  lastLogin: number
  regTime: number
  ghostCardId: number
  role?: string
  banned: boolean
  banReason?: string
  cardCount: number
}

export interface SdxAdminUserDetail {
  user: {
    auId: number
    username: string
    email: string
    emailConfirmed: boolean
    displayName: string
    country: string
    region: string
    lastLogin: number
    regTime: number
    profileLocation: string
    profileBio: string
    profilePicture: string
    ghostCardId: number
    optOutLeaderboard: boolean
    canModifyKeychips: boolean
    hideCountry: boolean
    displayCandidates: boolean
    banned: boolean
    banReason?: string
  }
  role?: string
  cards: Array<{
    id: number
    extId: number
    luid: string
    isGhost: boolean
    rankingBanned: boolean
    status: number
    registerTime?: string
    accessTime?: string
  }>
  keychips: Array<{ id: number; keychipId: string }>
  games: Record<string, Record<string, unknown>>
  sanctions: SdxSanction[]
  onlineSessions: Array<{ token: string; gameId: string; lastUse: string }>
  arcades: Array<{ arcadeId: number; name: string; role: string }>
}

export interface SdxCardSummary {
  id: number
  extId: number
  luid: string
  netUserId?: number | null
  username: string
  isGhost: boolean
  rankingBanned: boolean
  status: number
  registerTime?: string
  accessTime?: string
}

export interface SdxCardDetail {
  card: SdxCardSummary
  meta?: {
    accessCode: string
    portalState: number
    companyCode: number
    relationId1: number
    relationId2: number
    hasAuthKey: boolean
    isOfficialCode: boolean
    updatedAt: string
  } | null
  aliases: Array<{
    id: number
    aliasType: string
    aliasValue: string
    accessCode: string
    companyCode: number
    dfc: number
    isOfficialCode: boolean
    source: string
    createdAt: string
    updatedAt: string
  }>
  timestamps: Array<{ game: string; updatedAt: string }>
}

export interface SdxSessionItem {
  token: string
  auId?: number | null
  username?: string
  profilePicture?: string
  gameId?: string
  lastUse: string
  lastUseMs: number
  online: boolean
  machineId?: number | null
  serial?: string
  arcadeId?: number | null
  arcadeName?: string
}

export interface SdxKeychipItem {
  id: number
  auId: number
  username: string
  keychipId: string
  online: boolean
  machineId?: number
  arcadeId?: number
  arcadeName?: string
  enabled?: boolean
  otaEnable?: boolean
  lastSeen?: string
  lastIp?: string
  lastGame?: string
  lastVer?: string
}

export interface SdxAdminArcadeItem extends SdxArcade {
  machineCount?: number
  memberCount?: number
}

export interface SdxPlacePoliciesResp {
  policy: { requireMachine: boolean; checkIp: boolean; strictIp: boolean }
  defaults: {
    placeId: string
    placeName: string
    country: string
    region0: string
    regionNames?: string[]
  }
  persistedOverrides: Record<string, string>
}

export interface SdxArcadeConflictsResp {
  placeIdCollisions: Array<{
    placeId: string
    arcades: Array<{ arcadeId: number; name: string; placeIdOverride: string }>
  }>
  machineMismatches: Array<{
    machineId: number
    serial: string
    arcadeId: number
    arcadeName: string
    arcadeIp: string
    gameId: string
    lastGame: string
    lastIp: string
    ownerAuId?: number | null
    ownerName: string
    issues: string[]
  }>
  totalIssues: number
}

export interface SdxModerationItem {
  id: number
  kind: string
  targetId: string
  auId?: number | null
  content: string
  originalContent?: string
  provider: string
  reason?: string
  status: 'pending' | 'approved' | 'rejected' | 'warned' | 'banned' | string
  reviewerAuId?: number | null
  reviewedAt?: string | null
  createdAt: string
  updatedAt: string
  reportCount: number
}

export interface SdxModerationReport {
  id: number
  kind: string
  targetId: string
  reporterAuId: number
  reason: string
  createdAt: string
}

export interface SdxAppeal {
  id: number
  sanctionId: number
  auId: number
  reason: string
  status: 'pending' | 'approved' | 'rejected' | string
  moderationItemId?: number | null
  createdAt: string
  updatedAt: string
  sanction?: SdxSanction | null
}

// ── Billing (SorutoDX [billing] save_billing) ──────────────────────────────

export interface SdxBillingFleetItem {
  serial: string
  gameId: string
  machineId?: number
  arcadeId?: number
  arcadeName?: string
  lastPlayCount: number
  lastPlayLimit: number
  lastCheckinAt: string
  lastIp: string
  gameVer: string
  operationType?: number
  creditRate?: number
  monthPlayCount: number
}

export interface SdxBillingFleetResp extends PaginatedResp<SdxBillingFleetItem> {
  year: number
  month: number
}

export interface SdxBillingRollupResp {
  items: Array<{ year: number; month: number; gameId: string; cabinets: number; playCount: number }>
  totalPlays: number
}

export interface SdxBillingState {
  serial: string
  gameId: string
  machineId?: number
  lastPlayCount: number
  lastPlayLimit: number
  lastCheckinAt: string
  lastIp: string
  gameVer: string
  creditUpdatedAt?: string
  chuteType?: number
  serviceType?: number
  operationType?: number
  coinRate0?: number
  coinRate1?: number
  coinBonus?: number
  creditRate?: number
  coinCountSlot0?: number
  coinCountSlot1?: number
  coinCountSlot2?: number
  coinCountSlot3?: number
  coinCountSlot4?: number
  coinCountSlot5?: number
  coinCountSlot6?: number
  coinCountSlot7?: number
}

export interface SdxBillingCharge {
  id: number
  serial: string
  gameId: string
  gameVer: string
  recordNo: number
  playCount: number
  playLimit: number
  productCode: number
  productCount: number
  funcType: number
  playerNumber: number
  tracedAt?: string
  createdAt: string
}

export interface SdxBillingSerialResp {
  serial: string
  states: SdxBillingState[]
  months: Record<string, Array<{ year: number; month: number; playCount: number }>>
  charges: SdxBillingCharge[]
}

export interface SdxBillingChargesResp {
  serial: string
  items: SdxBillingCharge[]
  nextBefore: number | null
}
