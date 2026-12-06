import { flagUrl } from '@/lib/countryFlag'
import { cn } from '@/lib/cn'

export function CountryCode({
  code,
  className,
  textClassName,
}: {
  code: string | null | undefined
  className?: string
  textClassName?: string
}) {
  const text = (code ?? '').trim()
  if (!text) return null
  const src = flagUrl(text)
  return (
    <span className={cn('inline-flex items-center gap-1 align-middle', className)}>
      {src ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          className="h-3.5 w-[1.15rem] shrink-0 rounded-[2px] border border-border/70 object-cover"
        />
      ) : null}
      <span className={cn('text-xs text-fg-subtle font-medium tracking-wide', textClassName)}>
        {text}
      </span>
    </span>
  )
}
