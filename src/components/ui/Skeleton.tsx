import { cn } from '@/components/ui/cn'

export function SkeletonBox({ className = '' }: { className?: string }) {
  return <div aria-hidden className={cn('skeleton-shimmer rounded-xl', className)} />
}
