/**
 * Profile customization: banner, theme colour, intro, pinned scores and per-section visibility.
 *
 * SorutoDX (`features.sorutoSdx`) stores it per account:
 *   GET  /api/sdx/profile/customization?username=  visitors get non-public sections as 'hidden'
 *   POST /api/sdx/profile/customization (token)    save your own; the server validates it
 * A picked banner image is sent inline as a data URL (max BANNER_MAX_BYTES).
 * Against a plain AquaDX backend there is nowhere to store it, so it falls back to this
 * browser's localStorage and only the owner (on this browser) sees it.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiSdx } from '@/api/client'
import { IS_MOCK_DEMO, siteConfig } from '@/lib/config'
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

/** Profile data and settings come from /api/sdx/profile/* (SorutoDX, or the demo mock). */
export const PROFILE_FROM_SDX = Boolean(siteConfig.features?.sorutoSdx) || IS_MOCK_DEMO

const keyFor = (username: string) => `banet.profile-custom.v1:${username.toLowerCase()}`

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
  if (PROFILE_FROM_SDX) {
    return normalize(await apiSdx<ProfileCustomization>('/api/sdx/profile/customization', { query: { username } }))
  }
  try {
    const raw = localStorage.getItem(keyFor(username))
    if (raw) return normalize(JSON.parse(raw))
  } catch {
    /* storage unavailable or corrupted */
  }
  return defaultCustomization()
}

async function saveCustomization(username: string, c: ProfileCustomization): Promise<ProfileCustomization> {
  if (PROFILE_FROM_SDX) {
    return normalize(await apiSdx<ProfileCustomization>('/api/sdx/profile/customization', { method: 'POST', body: c }))
  }
  try {
    localStorage.setItem(keyFor(username), JSON.stringify(c))
  } catch {
    throw new Error('Storage is full: try a smaller banner image')
  }
  return c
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
    mutationFn: (next: ProfileCustomization) => saveCustomization(username, next),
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
