import { sdxRequest } from '@/api/client'

export type ModerationKind =
  | 'user_name'
  | 'mai2_circle_name'
  | 'chu3_team_name'
  | 'photo'
  | 'portrait'

export type ReportResponse = {
  status: string
  reportId: number
  reportCount: number
  threshold: number
  queued: boolean
  autoHidden: boolean
  itemId: number
}

export type AppealResponse = {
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

export async function submitReport(body: {
  kind: ModerationKind
  targetId: string
  reason: string
  content?: string
}): Promise<ReportResponse> {
  return sdxRequest<ReportResponse>('POST', '/api/sdx/report', { json: body })
}

export async function submitAppeal(body: {
  sanctionId: number
  reason: string
}): Promise<AppealResponse> {
  return sdxRequest<AppealResponse>('POST', '/api/sdx/appeal', { json: body })
}
