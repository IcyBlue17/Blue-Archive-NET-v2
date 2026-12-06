import { sdxRequest } from '@/api/client'

export type Spad0ImportResult = {
  accessCode: string
  companyCode: number
  idm: string
  dfc: number
  registered: boolean
  linked: boolean
}

export async function importSpad0(body: {
  idBlockHex: string
  spad0Hex: string
  bindToUser: boolean
}): Promise<Spad0ImportResult> {
  return sdxRequest<Spad0ImportResult>('POST', '/api/sdx/card/spad0', { json: body })
}
