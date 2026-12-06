import { useState } from 'react'
import { cn } from '@/lib/cn'
import { GAME_MAP, isGameId, type GameId } from '@/lib/config'

const GAME_ICON_SRC: Record<GameId, string> = {
  chu3: '/icons/games/chu3.png',
  mai2: '/icons/games/mai2.png',
  ongeki: '/icons/games/ongeki.png',
  wacca: '/icons/games/wacca.png',
}

export interface GameIconProps {
  game: GameId | string
  size?: number
  className?: string
}

export function GameIcon({ game, size = 20, className }: GameIconProps) {
  const [failed, setFailed] = useState(false)
  const validId = isGameId(game) ? game : undefined
  const meta = validId ? GAME_MAP[validId] : undefined
  const src = validId ? GAME_ICON_SRC[validId] : undefined

  const radiusClass = size >= 28 ? 'rounded-lg' : 'rounded-[5px]'

  if (!src || failed) {
    const label = (meta?.shortName ?? String(game)).slice(0, 2).toUpperCase()
    return (
      <span
        aria-label={meta?.name ?? String(game)}
        style={{
          width: size,
          height: size,
          backgroundColor: meta?.accent ? `${meta.accent}1f` : undefined,
          color: meta?.accent,
        }}
        className={cn(
          'inline-flex shrink-0 items-center justify-center border border-border/70 bg-surface-subtle font-mono text-[9px] font-semibold leading-none select-none',
          radiusClass,
          className,
        )}
      >
        {label}
      </span>
    )
  }

  return (
    <img
      src={src}
      alt={meta?.name ?? String(game)}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      style={{ width: size, height: size }}
      className={cn(
        'inline-block shrink-0 object-cover ring-1 ring-inset ring-black/10 dark:ring-white/10',
        radiusClass,
        className,
      )}
    />
  )
}
