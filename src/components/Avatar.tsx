import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { apiV2, resolvePortraitUrl } from '@/api/client'
import type { AquaNetUser } from '@/api/types'
import { gameAvatarUrls } from '@/lib/collectibleAssets'
import type { GameId } from '@/lib/config'
import { cn } from '@/lib/cn'

const SIZES = {
  xs: 'h-5 w-5 text-[10px]',
  sm: 'h-7 w-7 text-[11px]',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-sm',
  xl: 'h-16 w-16 text-lg',
} as const

export type AvatarSize = keyof typeof SIZES

const FALLBACK_TONES = [
  'bg-sky-500/12 text-sky-600 dark:text-sky-300 border-sky-500/25',
  'bg-violet-500/12 text-violet-600 dark:text-violet-300 border-violet-500/25',
  'bg-emerald-500/12 text-emerald-600 dark:text-emerald-300 border-emerald-500/25',
  'bg-amber-500/12 text-amber-600 dark:text-amber-300 border-amber-500/25',
  'bg-rose-500/12 text-rose-600 dark:text-rose-300 border-rose-500/25',
  'bg-cyan-500/12 text-cyan-600 dark:text-cyan-300 border-cyan-500/25',
] as const

function toneForName(name?: string | null): string {
  const s = (name ?? '').trim()
  if (!s) return 'bg-surface-subtle text-fg border-border'
  let hash = 0
  for (let i = 0; i < s.length; i++) {
    hash = (hash * 31 + s.charCodeAt(i)) | 0
  }
  return FALLBACK_TONES[Math.abs(hash) % FALLBACK_TONES.length]
}

export interface AvatarProps {
  src?: string | null
  srcs?: Array<string | null | undefined>
  name?: string | null
  size?: AvatarSize
  rounded?: 'full' | 'md'
  className?: string
}

/** Profile picture with multi-source candidate fallback and a styled monogram fallback. */
export function Avatar({
  src,
  srcs,
  name,
  size = 'md',
  rounded = 'full',
  className,
}: AvatarProps) {
  const candidates = useMemo(() => {
    const out: string[] = []
    const push = (val?: string | null) => {
      if (val && !out.includes(val)) out.push(val)
    }
    push(resolvePortraitUrl(src))
    if (srcs) {
      for (const s of srcs) push(s)
    }
    return out
  }, [src, srcs])

  const candidatesKey = candidates.join('\n')
  const [failState, setFailState] = useState<{ key: string; index: number }>({
    key: '',
    index: 0,
  })
  const activeIndex = failState.key === candidatesKey ? failState.index : 0
  const activeSrc = activeIndex < candidates.length ? candidates[activeIndex] : null
  const radiusClass = rounded === 'md' ? 'rounded-md' : 'rounded-full'
  const initials = (name?.trim() || '?').slice(0, 2)

  if (activeSrc) {
    return (
      <img
        src={activeSrc}
        alt=""
        loading="lazy"
        decoding="async"
        onError={() =>
          setFailState((prev) => ({
            key: candidatesKey,
            index: (prev.key === candidatesKey ? prev.index : 0) + 1,
          }))
        }
        className={cn('object-cover border border-border shrink-0', radiusClass, SIZES[size], className)}
      />
    )
  }

  return (
    <span
      aria-hidden
      className={cn(
        'flex items-center justify-center border font-semibold uppercase shrink-0 select-none',
        radiusClass,
        toneForName(name),
        SIZES[size],
        className,
      )}
    >
      {initials}
    </span>
  )
}

export interface PlayerAvatarProps {
  name?: string | null
  username?: string | null
  profilePicture?: string | null
  game?: GameId | string | null
  iconId?: number | null
  characterId?: number | null
  cardId?: number | null
  preferPortrait?: boolean
  enableLookup?: boolean
  size?: AvatarSize
  rounded?: 'full' | 'md'
  className?: string
}

/**
 * Account avatar when the user has not uploaded one.
 * CHUNITHM's equipped character, then maimai DX's icon, then O.N.G.E.K.I. (mu3), then WACCA.
 */
const DEFAULT_AVATAR_GAMES = ['chu3', 'mai2', 'ongeki', 'wacca'] as const
const NO_AVATAR_URLS: string[] = []

function isUnboundCardUsername(username: string): boolean {
  return /^user\d+$/i.test(username)
}

interface GameDetailAvatarFields {
  iconId?: number | null
  characterId?: number | null
  cardId?: number | null
}

async function resolveDefaultAvatarUrls(username: string): Promise<string[]> {
  for (const game of DEFAULT_AVATAR_GAMES) {
    try {
      const detail = await apiV2<GameDetailAvatarFields>(`/api/v2/game/${game}/user-detail`, {
        query: { username },
      })
      const urls = gameAvatarUrls(game, detail)
      if (urls.length > 0) return urls
    } catch {
      // No save for this game. Try the next one.
    }
  }
  return []
}

/**
 * Uploaded portrait, then the account default: current CHUNITHM character,
 * else maimai DX icon, else O.N.G.E.K.I. (mu3) card, else WACCA, else a monogram.
 * A game row that already passes icon/character/card ids keeps that game's art.
 */
export function PlayerAvatar({
  name,
  username,
  profilePicture,
  game,
  iconId,
  characterId,
  cardId,
  preferPortrait = true,
  enableLookup = true,
  size = 'sm',
  rounded = 'full',
  className,
}: PlayerAvatarProps) {
  const cleanUsername = username?.trim() || ''
  const explicitPortrait = useMemo(() => resolvePortraitUrl(profilePicture), [profilePicture])
  const hasDirectPortrait = Boolean(explicitPortrait)
  const directGameUrls = useMemo(
    () => gameAvatarUrls(game, { iconId, characterId, cardId }),
    [game, iconId, characterId, cardId],
  )
  const needsLookup =
    enableLookup &&
    Boolean(cleanUsername) &&
    !hasDirectPortrait &&
    directGameUrls.length === 0

  const hostRef = useRef<HTMLSpanElement>(null)
  const [inView, setInView] = useState(
    () => typeof window === 'undefined' || typeof IntersectionObserver === 'undefined',
  )

  useEffect(() => {
    if (!needsLookup || inView) return
    const el = hostRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true)
          observer.disconnect()
        }
      },
      { rootMargin: '200px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [needsLookup, inView])

  const canQuery = needsLookup && inView
  const unboundCard = isUnboundCardUsername(cleanUsername)

  const infoQuery = useQuery({
    queryKey: ['profile', 'info', cleanUsername],
    queryFn: () =>
      apiV2<AquaNetUser>('/api/v2/user/user-info', {
        query: { username: cleanUsername },
      }),
    enabled: canQuery && !unboundCard,
    staleTime: 10 * 60_000,
    retry: false,
  })

  const lookedUpPortrait = resolvePortraitUrl(infoQuery.data?.profilePicture) || ''
  const shouldLookupDefault =
    canQuery && (unboundCard || (!infoQuery.isPending && !lookedUpPortrait))

  const defaultQuery = useQuery({
    queryKey: ['avatar', 'default', cleanUsername],
    queryFn: () => resolveDefaultAvatarUrls(cleanUsername),
    enabled: shouldLookupDefault,
    staleTime: 10 * 60_000,
    retry: false,
  })

  const resolvedGameUrls = directGameUrls.length > 0 ? directGameUrls : (defaultQuery.data ?? NO_AVATAR_URLS)

  const portraitUrl = explicitPortrait || lookedUpPortrait || null

  const srcs = useMemo(() => {
    const out: string[] = []
    if (preferPortrait && portraitUrl) out.push(portraitUrl)
    for (const u of resolvedGameUrls) {
      if (!out.includes(u)) out.push(u)
    }
    if (!preferPortrait && portraitUrl && !out.includes(portraitUrl)) out.push(portraitUrl)
    return out
  }, [preferPortrait, portraitUrl, resolvedGameUrls])

  return (
    <span ref={hostRef} className="inline-flex shrink-0">
      <Avatar
        srcs={srcs}
        name={name || cleanUsername}
        size={size}
        rounded={rounded}
        className={className}
      />
    </span>
  )
}
