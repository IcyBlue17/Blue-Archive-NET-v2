/**
 * Profile customization: banner, theme colour, intro, favourite songs / character,
 * pinned scores and per-section visibility.
 *
 * BACKEND-TODO(profile): AquaDX / SorutoDX has nowhere to store any of this yet, so it
 * lives in this browser's localStorage and only the owner (on this browser) sees it.
 * Wanted on the backend, under /api/sdx since /api/v2 must stay AquaDX-compatible:
 *   GET  /api/sdx/profile/customization?username=   → ProfileCustomization (public read; omit
 *        sections whose visibility is not 'public' unless the caller is the owner)
 *   POST /api/sdx/profile/customization  (token)    → save the caller's own ProfileCustomization
 *   POST /api/sdx/profile/banner (multipart, token) → upload a banner image, returns its URL
 *        (today a picked file is kept inline as a data URL, capped at BANNER_MAX_BYTES)
 * Visibility must also be enforced server-side on user-summary / trend / recent /
 * user-music-from-list; hiding a section here is cosmetic until then.
 * Swap `fetchCustomization` / `saveCustomization` below for those calls; nothing else changes.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { IS_MOCK_DEMO } from '@/lib/config'
import type { GameId } from '@/lib/config'

export type Visibility = 'public' | 'self' | 'hidden'

export const SECTION_IDS = [
  'stats',
  'showcase',
  'pinned',
  'records',
  'trend',
  'best',
  'completion',
  'heatmap',
  'timeline',
  'top',
] as const
export type SectionId = (typeof SECTION_IDS)[number]

export interface PinnedChart {
  musicId: number
  level: number
}

export interface ProfileCustomization {
  version: 1
  /** Key of BANNER_PRESETS, or 'image' to use bannerImage. */
  banner: string
  bannerImage?: string
  /** Page accent. null → the current game's colour. */
  accent: string | null
  /** Longer intro shown on the profile. Empty → the account bio. */
  about: string
  favoriteSongs: Partial<Record<GameId, number[]>>
  favoriteCharacter: Partial<Record<GameId, number>>
  pinned: Partial<Record<GameId, PinnedChart[]>>
  visibility: Record<SectionId, Visibility>
}

export const MAX_PINNED = 4
export const MAX_FAVORITE_SONGS = 6
export const BANNER_MAX_BYTES = 1_500_000

export const ACCENT_PRESETS = ['#0ea5e9', '#6366f1', '#a855f7', '#ec4899', '#f43f5e', '#f97316', '#eab308', '#10b981', '#14b8a6', '#64748b']

/** CSS backgrounds; `{a}` is replaced with the accent colour. */
export const BANNER_PRESETS: Record<string, { zh: string; en: string; css: string }> = {
  aurora: {
    zh: '极光',
    en: 'Aurora',
    css: 'radial-gradient(120% 140% at 0% 0%, {a} 0%, transparent 55%), radial-gradient(90% 120% at 100% 0%, #a855f7 0%, transparent 60%), radial-gradient(120% 120% at 60% 120%, #06b6d4 0%, transparent 55%), #0b1020',
  },
  dusk: {
    zh: '黄昏',
    en: 'Dusk',
    css: 'linear-gradient(120deg, #1e1b4b 0%, {a} 55%, #fb923c 100%)',
  },
  grid: {
    zh: '网格',
    en: 'Grid',
    css: 'linear-gradient(rgba(255,255,255,.08) 1px, transparent 1px) 0 0 / 22px 22px, linear-gradient(90deg, rgba(255,255,255,.08) 1px, transparent 1px) 0 0 / 22px 22px, linear-gradient(135deg, {a}, #0f172a)',
  },
  wave: {
    zh: '声波',
    en: 'Wave',
    css: 'repeating-linear-gradient(100deg, rgba(255,255,255,.07) 0 2px, transparent 2px 14px), linear-gradient(90deg, {a}, #312e81)',
  },
  plain: {
    zh: '纯色',
    en: 'Solid',
    css: 'linear-gradient(180deg, {a}, color-mix(in srgb, {a} 70%, #000))',
  },
}

export function bannerBackground(c: ProfileCustomization, accent: string): string {
  if (c.banner === 'image' && c.bannerImage) {
    const safe = c.bannerImage.replace(/["\\\n\r]/g, '')
    return `center / cover no-repeat url("${safe}"), ${accent}`
  }
  const preset = BANNER_PRESETS[c.banner] ?? BANNER_PRESETS.aurora
  return preset.css.replaceAll('{a}', accent)
}

export function defaultCustomization(): ProfileCustomization {
  return {
    version: 1,
    banner: 'aurora',
    accent: null,
    about: '',
    favoriteSongs: {},
    favoriteCharacter: {},
    pinned: {},
    visibility: Object.fromEntries(SECTION_IDS.map((id) => [id, 'public'])) as Record<SectionId, Visibility>,
  }
}

/** Demo-mode profile for the seeded user, so screenshots show a customised page. */
function demoCustomization(): ProfileCustomization {
  const c = defaultCustomization()
  return {
    ...c,
    banner: 'aurora',
    accent: '#6366f1',
    about: '周末常驻涩谷，主推 maimai 和 CHUNITHM。目标是今年把 Rating 推到彩框，欢迎一起拼机！',
    favoriteSongs: { mai2: [11521, 11204, 10511, 10455], chu3: [2041, 2190, 2378], ongeki: [3165, 3078] },
    favoriteCharacter: { chu3: 101, mai2: 17, ongeki: 1000 },
    pinned: {
      mai2: [
        { musicId: 11432, level: 3 },
        { musicId: 11521, level: 3 },
        { musicId: 11204, level: 3 },
      ],
      chu3: [
        { musicId: 2142, level: 3 },
        { musicId: 2041, level: 3 },
      ],
      ongeki: [{ musicId: 3165, level: 3 }],
    },
    visibility: { ...c.visibility, top: 'self' },
  }
}

const keyFor = (username: string) => `banet.profile-custom.v1:${username.toLowerCase()}`

function normalize(raw: unknown): ProfileCustomization {
  const d = defaultCustomization()
  if (!raw || typeof raw !== 'object') return d
  const r = raw as Partial<ProfileCustomization>
  return {
    ...d,
    ...r,
    version: 1,
    favoriteSongs: { ...(r.favoriteSongs ?? {}) },
    favoriteCharacter: { ...(r.favoriteCharacter ?? {}) },
    pinned: { ...(r.pinned ?? {}) },
    visibility: { ...d.visibility, ...(r.visibility ?? {}) },
  }
}

// BACKEND-TODO(profile): GET /api/sdx/profile/customization?username=
async function fetchCustomization(username: string): Promise<ProfileCustomization> {
  try {
    const raw = localStorage.getItem(keyFor(username))
    if (raw) return normalize(JSON.parse(raw))
  } catch {
    /* storage unavailable or corrupted */
  }
  if (IS_MOCK_DEMO && username.toLowerCase() === 'sora') return demoCustomization()
  return defaultCustomization()
}

// BACKEND-TODO(profile): POST /api/sdx/profile/customization
async function saveCustomization(username: string, c: ProfileCustomization): Promise<ProfileCustomization> {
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
    onSuccess: (saved) => qc.setQueryData(queryKey, saved),
  })
  return {
    data: query.data ?? defaultCustomization(),
    isLoading: query.isLoading,
    save: mutation.mutateAsync,
    isSaving: mutation.isPending,
  }
}
