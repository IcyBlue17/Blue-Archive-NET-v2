import { sdxGet, sdxRequest } from '@/api/client'

export type CountryInfo = {
  code: string
  name: string
}

export type RegionInfo = {
  id: number
  key: string
  name: string
}

export type AllNetRegionsResp = {
  countries: CountryInfo[]
  regions: Record<string, RegionInfo[]>
}

export type SdxArcade = {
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

export type SdxMachine = {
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

export type SdxArcadeMember = {
  arcadeId: number
  auId: number
  username: string
  displayName?: string
  role: 'owner' | 'manager' | 'viewer' | string
}

export type SdxArcadePublic = {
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
  machines: {
    id: number
    gameId: string
    board?: string
    online: boolean
    lastSeen?: string | null
  }[]
}

export type ArcadeWritePayload = {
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

export type MachineWritePayload = {
  serial?: string
  gameId?: string
  board?: string
  country?: string
  timezone?: string
  otaEnable?: boolean
  enabled?: boolean
  memo?: string
}

export async function getAllNetRegions(): Promise<AllNetRegionsResp> {
  return sdxGet<AllNetRegionsResp>('/api/sdx/allnet/regions', undefined, false)
}

export async function listMyArcades(): Promise<SdxArcade[]> {
  const res = await sdxGet<{ arcades?: SdxArcade[] }>('/api/sdx/arcade/mine')
  return res?.arcades ?? []
}

export async function createArcade(body: ArcadeWritePayload): Promise<SdxArcade> {
  return sdxRequest<SdxArcade>('POST', '/api/sdx/arcade', { json: body })
}

export async function getArcade(id: number): Promise<SdxArcade> {
  return sdxGet<SdxArcade>(`/api/sdx/arcade/${id}`)
}

export async function updateArcade(id: number, body: Partial<ArcadeWritePayload>): Promise<SdxArcade> {
  return sdxRequest<SdxArcade>('PUT', `/api/sdx/arcade/${id}`, { json: body })
}

export async function deleteArcade(id: number): Promise<{ deleted: boolean; id: number }> {
  return sdxRequest('DELETE', `/api/sdx/arcade/${id}`)
}

export async function getArcadePublic(id: number): Promise<SdxArcadePublic> {
  return sdxGet<SdxArcadePublic>(`/api/sdx/arcade/${id}/public`, undefined, false)
}

export async function listArcadeMachines(id: number): Promise<SdxMachine[]> {
  const res = await sdxGet<{ machines?: SdxMachine[] }>(`/api/sdx/arcade/${id}/machines`)
  return res?.machines ?? []
}

export async function registerArcadeMachine(id: number, body: MachineWritePayload): Promise<SdxMachine> {
  return sdxRequest<SdxMachine>('POST', `/api/sdx/arcade/${id}/machines`, { json: body })
}

export async function updateArcadeMachine(
  id: number,
  mid: number,
  body: Partial<MachineWritePayload>,
): Promise<SdxMachine> {
  return sdxRequest<SdxMachine>('PATCH', `/api/sdx/arcade/${id}/machines/${mid}`, { json: body })
}

export async function deleteArcadeMachine(id: number, mid: number): Promise<unknown> {
  return sdxRequest('DELETE', `/api/sdx/arcade/${id}/machines/${mid}`)
}

export async function listArcadeMembers(id: number): Promise<SdxArcadeMember[]> {
  const res = await sdxGet<{ members?: SdxArcadeMember[] }>(`/api/sdx/arcade/${id}/members`)
  return res?.members ?? []
}

export async function setArcadeMember(
  id: number,
  body: { username?: string; auId?: number; role: 'owner' | 'manager' | 'viewer' },
): Promise<{ arcadeId: number; auId: number; role: string }> {
  return sdxRequest('POST', `/api/sdx/arcade/${id}/members`, { json: body })
}

export async function removeArcadeMember(
  id: number,
  auId: number,
): Promise<{ removed: boolean; arcadeId: number; auId: number }> {
  return sdxRequest('DELETE', `/api/sdx/arcade/${id}/members/${auId}`)
}
