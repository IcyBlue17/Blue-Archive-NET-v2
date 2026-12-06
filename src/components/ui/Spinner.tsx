import { cn } from '@/components/ui/cn'

const SIZES = {
  xs: 'size-3.5 border-[1.5px]',
  sm: 'size-4 border-2',
  md: 'size-6 border-2',
  lg: 'size-8 border-[2.5px]',
} as const

export function Spinner({
  size = 'md',
  className,
  label,
}: {
  size?: keyof typeof SIZES
  className?: string
  label?: string
}) {
  return (
    <span
      role="status"
      aria-label={label ?? 'Loading'}
      className={cn(
        'border-app-border border-t-app-brand inline-block shrink-0 animate-spin rounded-full',
        SIZES[size],
        className,
      )}
    />
  )
}
