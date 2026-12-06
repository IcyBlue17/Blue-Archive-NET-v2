import { useState } from 'react'
import { cn } from '@/lib/cn'

const SIZES = {
  xs: 'h-5 w-5 text-[10px]',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-sm',
} as const

/** Profile picture with an initials fallback (also used when the image fails to load). */
export function Avatar({
  src,
  name,
  size = 'md',
  className,
}: {
  src?: string | null
  name?: string | null
  size?: keyof typeof SIZES
  className?: string
}) {
  const [broken, setBroken] = useState<string | null>(null)
  const initials = (name?.trim() || '?').slice(0, 2)
  if (src && broken !== src) {
    return (
      <img
        src={src}
        alt=""
        onError={() => setBroken(src)}
        className={cn('rounded-full object-cover border border-border shrink-0', SIZES[size], className)}
      />
    )
  }
  return (
    <span
      aria-hidden
      className={cn(
        'flex items-center justify-center rounded-full bg-surface-subtle border border-border font-semibold uppercase text-fg shrink-0',
        SIZES[size],
        className,
      )}
    >
      {initials}
    </span>
  )
}
