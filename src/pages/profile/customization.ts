/**
 * Profile customization: banner, theme colour, intro, pinned scores and per-section visibility.
 *
 * SorutoDX stores it per account:
 *   GET  /api/sdx/profile/customization?username=  visitors get non-public sections as 'hidden'
 *   POST /api/sdx/profile/customization (token)    save your own; the server validates it
 * A picked banner image is sent inline as a data URL (max BANNER_MAX_BYTES).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiSdx } from '@/api/client'
import type { GameId } from '@/lib/config'

export type Visibility = 'public' | 'self' | 'hidden'

export const SECTION_IDS = [
  'stats',
  'records',
  'pinned',
  'trend',
  'heatmap',
  'best',
  'completion',
  'timeline',
] as const
export type SectionId = (typeof SECTION_IDS)[number]

export interface PinnedChart {
  musicId: number
  level: number
}

export interface ProfileCustomization {
  version: 1
  /** 'plain' (the theme colour) or 'image' to use bannerImage. */
  banner: 'plain' | 'image'
  bannerImage?: string
  /** Page accent. null → the current game's colour. */
  accent: string | null
  /** Longer intro shown on the profile. Empty → the account bio. */
  about: string
  pinned: Partial<Record<GameId, PinnedChart[]>>
  visibility: Record<SectionId, Visibility>
}

export const MAX_PINNED = 4
export const BANNER_MAX_BYTES = 1_500_000

export const ACCENT_PRESETS = ['#0ea5e9', '#6366f1', '#a855f7', '#ec4899', '#f43f5e', '#f97316', '#eab308', '#10b981', '#14b8a6', '#64748b']

export function bannerBackground(c: ProfileCustomization, accent: string): string {
  if (c.banner === 'image' && c.bannerImage) {
    const safe = c.bannerImage.replace(/["\\\n\r]/g, '')
    return `center / cover no-repeat url("${safe}"), ${accent}`
  }
  return accent
}

export function defaultCustomization(): ProfileCustomization {
  return {
    version: 1,
    banner: 'plain',
    accent: null,
    about: '',
    pinned: {},
    visibility: Object.fromEntries(SECTION_IDS.map((id) => [id, 'public'])) as Record<SectionId, Visibility>,
  }
}

function normalize(raw: unknown): ProfileCustomization {
  const d = defaultCustomization()
  if (!raw || typeof raw !== 'object') return d
  const r = raw as Partial<ProfileCustomization>
  const image = r.banner === 'image' && r.bannerImage ? r.bannerImage : undefined
  const visibility = { ...d.visibility }
  // Older documents may still carry sections that no longer exist; keep only the current ones.
  for (const id of SECTION_IDS) {
    const v = r.visibility?.[id]
    if (v === 'public' || v === 'self' || v === 'hidden') visibility[id] = v
  }
  return {
    version: 1,
    banner: image ? 'image' : 'plain',
    bannerImage: image,
    accent: typeof r.accent === 'string' ? r.accent : null,
    about: typeof r.about === 'string' ? r.about : '',
    pinned: { ...(r.pinned ?? {}) },
    visibility,
  }
}

async function fetchCustomization(username: string): Promise<ProfileCustomization> {
  return normalize(await apiSdx<ProfileCustomization>('/api/sdx/profile/customization', { query: { username } }))
}

async function saveCustomization(c: ProfileCustomization): Promise<ProfileCustomization> {
  return normalize(await apiSdx<ProfileCustomization>('/api/sdx/profile/customization', { method: 'POST', body: c }))
}

export function useProfileCustomization(username: string) {
  const qc = useQueryClient()
  const queryKey = ['profile', 'customization', username.toLowerCase()]
  const query = useQuery({
    queryKey,
    queryFn: () => fetchCustomization(username),
    enabled: Boolean(username),
    staleTime: Infinity,
  })
  const mutation = useMutation({
    mutationFn: (next: ProfileCustomization) => saveCustomization(next),
    onSuccess: (saved) => {
      qc.setQueryData(queryKey, saved)
      // The profile bundle is filtered by these settings.
      void qc.invalidateQueries({ queryKey: ['profile', 'bundle', username] })
    },
  })
  return {
    data: query.data ?? defaultCustomization(),
    isLoading: query.isLoading,
    save: mutation.mutateAsync,
    isSaving: mutation.isPending,
  }
}
