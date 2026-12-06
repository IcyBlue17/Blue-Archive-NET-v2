import { sdxGet, sdxRequest } from '@/api/client'
import type { SdxArcade, SdxMachine } from '@/api/sdxPlace'

export type DangerGuard = {
  confirmToken: string
  reason: string
}

export type PaginatedResp<T> = {
  items: T[]
  total: number
  page: number
  size: number
  totalPages: number
}

export type SdxAdminMe = {
  auId: number
  username: string
  displayName?: string
  role: string
  permissions: string[]
}

export type SdxRoleAssignment = {
  auId: number
  username: string
  displayName?: string
  role: string
  permissions: string[]
  grantedBy?: number
  grantedByName?: string
  createdAt: string
  updatedAt: string
}

export type SdxRolesResp = {
  roles: SdxRoleAssignment[]
  presets: Record<string, string[]>
  permissions: string[]
}

export type SdxDashboardResp = {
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
  games: {
    module: string
    calls?: number
    errors?: number
    apis?: {
      api: string
      calls: number
      errors: number
      p50_ms?: number
      p99_ms?: number
    }[]
  }[]
  recentAudit: {
    id: number
    actorName: string
    action: string
    targetType: string
    targetId: string
    createdAt: string
  }[]
  recentErrors: {
    module: string
    api?: string
    errors: number
    calls?: number
    p99Ms?: number
  }[]
  metricsPath: string
}

export type SdxAuditItem = {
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

export type SdxAdminUserSummary = {
  auId: number
  username: string
  email: string
  emailConfirmed: boolean
  displayName: string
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

export type SdxSanction = {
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

export type SdxAdminUserDetail = {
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
  cards: {
    id: number
    extId: number
    luid: string
    isGhost: boolean
    rankingBanned: boolean
    status: number
    registerTime?: string
    accessTime?: string
  }[]
  keychips: { id: number; keychipId: string }[]
  games: Record<string, Record<string, unknown>>
  sanctions: SdxSanction[]
  onlineSessions: { token: string; gameId: string; lastUse: string }[]
  arcades: { arcadeId: number; name: string; role: string }[]
}

export type SdxCardSummary = {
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

export type SdxCardDetail = {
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
  aliases: {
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
  }[]
  timestamps: { game: string; updatedAt: string }[]
}

export type SdxSessionItem = {
  token: string
  auId?: number | null
  username?: string
  gameId?: string
  lastUse: string
  lastUseMs: number
  online: boolean
  machineId?: number | null
  serial?: string
  arcadeId?: number | null
  arcadeName?: string
}

export type SdxKeychipItem = {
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

export type SdxAdminArcadeItem = SdxArcade & {
  machineCount?: number
  memberCount?: number
}

export type SdxPlacePoliciesResp = {
  policy: {
    requireMachine: boolean
    checkIp: boolean
    strictIp: boolean
  }
  defaults: {
    placeId: string
    placeName: string
    country: string
    region0: string
    regionNames?: string[]
  }
  persistedOverrides: Record<string, string>
}

export type SdxArcadeConflictsResp = {
  placeIdCollisions: {
    placeId: string
    arcades: { arcadeId: number; name: string; placeIdOverride: string }[]
  }[]
  machineMismatches: {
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
  }[]
  totalIssues: number
}

export type SdxModerationItem = {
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

export type SdxModerationReport = {
  id: number
  kind: string
  targetId: string
  reporterAuId: number
  reason: string
  createdAt: string
}

export type SdxAppeal = {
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

// RBAC & Guard
export async function getAdminMe(): Promise<SdxAdminMe> {
  return sdxGet<SdxAdminMe>('/api/sdx/admin/me')
}

export async function listRoles(): Promise<SdxRolesResp> {
  return sdxGet<SdxRolesResp>('/api/sdx/admin/roles')
}

export async function grantRole(body: { auId?: number; username?: string; role: string }) {
  return sdxRequest<SdxRoleAssignment>('POST', '/api/sdx/admin/roles', { json: body })
}

export async function updateRole(auId: number, role: string) {
  return sdxRequest<SdxRoleAssignment>('PUT', `/api/sdx/admin/roles/${auId}`, { json: { role } })
}

export async function revokeRole(auId: number) {
  return sdxRequest('DELETE', `/api/sdx/admin/roles/${auId}`)
}

export async function issueConfirmToken(action: string, target = '') {
  return sdxRequest<{ confirmToken: string; expiresAt: string; ttlSeconds: number }>(
    'POST',
    '/api/sdx/admin/confirm',
    { json: { action, target } },
  )
}

// Dashboard & Audit
export async function getDashboard(): Promise<SdxDashboardResp> {
  return sdxGet<SdxDashboardResp>('/api/sdx/admin/dashboard')
}

export async function listAudit(filters: {
  actor?: string
  action?: string
  targetType?: string
  targetId?: string
  from?: string
  to?: string
  page?: number
  size?: number
}): Promise<PaginatedResp<SdxAuditItem>> {
  return sdxGet('/api/sdx/admin/audit', filters)
}

// Users & Cards
export async function searchUsers(q = '', page = 0, size = 20): Promise<PaginatedResp<SdxAdminUserSummary>> {
  return sdxGet('/api/sdx/admin/users', { q, page, size })
}

export async function getUserDetail(auId: number): Promise<SdxAdminUserDetail> {
  return sdxGet(`/api/sdx/admin/users/${auId}`)
}

export async function banUser(
  auId: number,
  body: {
    kind?: string
    reason: string
    permanent?: boolean
    durationHours?: number
    durationDays?: number
    expiresAt?: string
  },
) {
  return sdxRequest('POST', `/api/sdx/admin/users/${auId}/ban`, { json: body, reason: body.reason })
}

export async function unbanUser(auId: number, body: { kind?: string; sanctionId?: number; reason?: string }) {
  return sdxRequest('POST', `/api/sdx/admin/users/${auId}/unban`, { json: body, reason: body.reason })
}

export async function kickUser(auId: number, body: { includeWeb?: boolean; reason?: string }) {
  return sdxRequest('POST', `/api/sdx/admin/users/${auId}/kick`, { json: body, reason: body.reason })
}

export async function softDeleteUser(auId: number, guard: DangerGuard) {
  return sdxRequest('DELETE', `/api/sdx/admin/users/${auId}`, {
    json: guard,
    reason: guard.reason,
    confirmToken: guard.confirmToken,
  })
}

export async function massBanUsers(
  body: { auIds: number[]; kind?: string; expiresAt?: string; durationHours?: number; durationDays?: number },
  guard: DangerGuard,
) {
  return sdxRequest('POST', '/api/sdx/admin/users/mass-ban', {
    json: { ...body, ...guard },
    reason: guard.reason,
    confirmToken: guard.confirmToken,
  })
}

export async function massKickUsers(
  body: { auIds?: number[]; all?: boolean; includeWeb?: boolean },
  guard: DangerGuard,
) {
  return sdxRequest('POST', '/api/sdx/admin/users/mass-kick', {
    json: { ...body, ...guard },
    reason: guard.reason,
    confirmToken: guard.confirmToken,
  })
}

export async function searchCards(q = '', page = 0, size = 20): Promise<PaginatedResp<SdxCardSummary>> {
  return sdxGet('/api/sdx/admin/cards', { q, page, size })
}

export async function getCardDetail(cardId: number): Promise<SdxCardDetail> {
  return sdxGet(`/api/sdx/admin/cards/${cardId}`)
}

export async function unbindCard(cardId: number, reason: string) {
  return sdxRequest('POST', `/api/sdx/admin/cards/${cardId}/unbind`, { json: { reason }, reason })
}

export async function rebindCard(cardId: number, body: { auId?: number; username?: string; reason?: string }) {
  return sdxRequest('POST', `/api/sdx/admin/cards/${cardId}/rebind`, { json: body, reason: body.reason })
}

export async function banCardRanking(cardId: number, body: { rankingBanned: boolean; reason?: string }) {
  return sdxRequest('POST', `/api/sdx/admin/cards/${cardId}/ban`, { json: body, reason: body.reason })
}

export async function updateCardStatus(
  cardId: number,
  body: { status?: number; isGhost?: boolean; reason?: string },
) {
  return sdxRequest('POST', `/api/sdx/admin/cards/${cardId}/status`, { json: body, reason: body.reason })
}

// Sessions, Keychips, Config
export async function listSessions(filters: {
  q?: string
  gameId?: string
  activeMinutes?: number
  page?: number
  size?: number
}): Promise<PaginatedResp<SdxSessionItem>> {
  return sdxGet('/api/sdx/admin/sessions', filters)
}

export async function kickSession(token: string, reason = 'admin kick') {
  return sdxRequest('DELETE', `/api/sdx/admin/sessions/${encodeURIComponent(token)}`, {
    json: { reason },
    reason,
  })
}

export async function massKickSessions(body: { gameId?: string }, guard: DangerGuard) {
  return sdxRequest('POST', '/api/sdx/admin/sessions/mass-kick', {
    json: { ...body, ...guard },
    reason: guard.reason,
    confirmToken: guard.confirmToken,
  })
}

export async function listKeychips(filters: {
  q?: string
  auId?: number
  page?: number
  size?: number
}): Promise<PaginatedResp<SdxKeychipItem>> {
  return sdxGet('/api/sdx/admin/keychips', filters)
}

export async function assignKeychip(body: {
  keychipId: string
  auId?: number
  username?: string
  reason?: string
}) {
  return sdxRequest('POST', '/api/sdx/admin/keychips', { json: body, reason: body.reason })
}

export async function revokeKeychip(id: number, guard: DangerGuard) {
  return sdxRequest('DELETE', `/api/sdx/admin/keychips/${id}`, {
    json: guard,
    reason: guard.reason,
    confirmToken: guard.confirmToken,
  })
}

export async function reloadConfig(reason = 'admin config reload') {
  return sdxRequest<{ status: string; reloadedAt: string }>('POST', '/api/sdx/admin/config/reload', {
    json: { reason },
    reason,
  })
}

// Arcades & Place Admin
export async function adminListArcades(filters: {
  q?: string
  country?: string
  regionId?: number
  page?: number
  size?: number
}): Promise<PaginatedResp<SdxAdminArcadeItem>> {
  return sdxGet('/api/sdx/admin/arcade', filters)
}

export async function adminGetArcade(id: number): Promise<SdxArcade> {
  return sdxGet(`/api/sdx/admin/arcade/${id}`)
}

export async function adminCreateArcade(body: Record<string, unknown>): Promise<SdxArcade> {
  return sdxRequest('POST', '/api/sdx/admin/arcade', { json: body })
}

export async function adminUpdateArcade(id: number, body: Record<string, unknown>): Promise<SdxArcade> {
  return sdxRequest('PUT', `/api/sdx/admin/arcade/${id}`, { json: body })
}

export async function adminForcePlaceId(id: number, placeIdOverride: string, reason?: string) {
  return sdxRequest('POST', `/api/sdx/admin/arcade/${id}/place-id`, {
    json: { placeIdOverride, reason },
    reason,
  })
}

export async function adminDeleteArcade(id: number, force: boolean, guard: DangerGuard) {
  return sdxRequest('DELETE', `/api/sdx/admin/arcade/${id}`, {
    params: { force },
    json: { force, ...guard },
    reason: guard.reason,
    confirmToken: guard.confirmToken,
  })
}

export async function adminAddMachine(arcadeId: number, body: Record<string, unknown>): Promise<SdxMachine> {
  return sdxRequest('POST', `/api/sdx/admin/arcade/${arcadeId}/machines`, { json: body })
}

export async function adminMoveMachine(mid: number, targetArcadeId: number, reason?: string) {
  return sdxRequest('POST', `/api/sdx/admin/machines/${mid}/move`, {
    json: { targetArcadeId, reason },
    reason,
  })
}

export async function adminForceDeleteMachine(mid: number, guard: DangerGuard) {
  return sdxRequest('DELETE', `/api/sdx/admin/machines/${mid}`, {
    json: guard,
    reason: guard.reason,
    confirmToken: guard.confirmToken,
  })
}

export async function adminSetArcadeMember(
  arcadeId: number,
  body: { auId?: number; username?: string; role: string; reason?: string },
) {
  return sdxRequest('POST', `/api/sdx/admin/arcade/${arcadeId}/member`, {
    json: body,
    reason: body.reason,
  })
}

export async function adminRemoveArcadeMember(arcadeId: number, auId: number) {
  return sdxRequest('DELETE', `/api/sdx/admin/arcade/${arcadeId}/member/${auId}`)
}

export async function adminGetArcadeConflicts(): Promise<SdxArcadeConflictsResp> {
  return sdxGet('/api/sdx/admin/arcade/conflicts')
}

export async function adminGetPlacePolicies(): Promise<SdxPlacePoliciesResp> {
  return sdxGet('/api/sdx/admin/arcade/policies')
}

export async function adminSetPlacePolicies(body: {
  requireMachine?: boolean
  checkIp?: boolean
  strictIp?: boolean
  placeId?: string
  placeName?: string
  country?: string
  region0?: string
  reason?: string
}) {
  return sdxRequest('PUT', '/api/sdx/admin/arcade/policies', { json: body, reason: body.reason })
}

export async function adminBatchImportArcades(body: {
  fromKeychips?: boolean
  dryRun?: boolean
  arcades?: unknown[]
  reason?: string
}): Promise<{ dryRun: boolean; fromKeychips?: boolean; createdArcades: number; createdMachines: number }> {
  return sdxRequest('POST', '/api/sdx/admin/arcade/import', { json: body, reason: body.reason })
}

// Moderation
export async function listModerationQueue(filters: {
  status?: string
  kind?: string
  sort?: 'asc' | 'desc'
  page?: number
  size?: number
}): Promise<PaginatedResp<SdxModerationItem>> {
  return sdxGet('/api/sdx/admin/moderation/queue', filters)
}

export async function getModerationItem(
  id: number,
): Promise<SdxModerationItem & { reports: SdxModerationReport[] }> {
  return sdxGet(`/api/sdx/admin/moderation/items/${id}`)
}

export async function decideModerationItem(
  id: number,
  body: {
    action: 'approve' | 'reject' | 'warn' | 'ban'
    reason?: string
    sanctionKind?: string
    durationHours?: number
    durationDays?: number
    expiresAt?: string
  },
) {
  return sdxRequest('POST', `/api/sdx/admin/moderation/items/${id}/decide`, {
    json: body,
    reason: body.reason,
  })
}

export async function reloadModeration(): Promise<{
  status: string
  keywordsCount: number
  providers: string[]
}> {
  return sdxRequest('POST', '/api/sdx/admin/moderation/reload')
}

export async function listSanctions(filters: {
  auId?: number
  kind?: string
  active?: string
  page?: number
  size?: number
}): Promise<PaginatedResp<SdxSanction>> {
  return sdxGet('/api/sdx/admin/moderation/sanctions', filters)
}

export async function createSanction(body: {
  auId: number
  kind: string
  reason: string
  durationHours?: number
  durationDays?: number
  expiresAt?: string
}) {
  return sdxRequest('POST', '/api/sdx/admin/moderation/sanctions', { json: body, reason: body.reason })
}

export async function liftSanction(id: number, reason = 'sanction lifted') {
  return sdxRequest('DELETE', `/api/sdx/admin/moderation/sanctions/${id}`, {
    json: { reason },
    reason,
  })
}

export async function listAppeals(filters: {
  status?: string
  auId?: number
  page?: number
  size?: number
}): Promise<PaginatedResp<SdxAppeal>> {
  return sdxGet('/api/sdx/admin/moderation/appeals', filters)
}

export async function decideAppeal(
  id: number,
  body: { action: 'approve' | 'reject'; reason?: string },
) {
  return sdxRequest('POST', `/api/sdx/admin/moderation/appeals/${id}/decide`, {
    json: body,
    reason: body.reason,
  })
}
