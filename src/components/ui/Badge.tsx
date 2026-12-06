import type { ReactNode } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/components/ui/cn'

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap',
  {
    variants: {
      tone: {
        neutral: 'border-app-line bg-app-recessed text-app-subtle',
        accent: 'border-app-brand/25 bg-app-tint text-app-brand',
        success: 'border-app-success/25 bg-app-success-tint text-app-success',
        warning: 'border-app-warning/25 bg-app-warning-tint text-app-warning',
        danger: 'border-app-danger/25 bg-app-danger-tint text-app-danger',
        chu3: 'border-amber-500/25 bg-amber-500/10 text-amber-600 dark:text-amber-400',
        mai2: 'border-sky-500/25 bg-sky-500/10 text-sky-600 dark:text-sky-400',
        ongeki: 'border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400',
        wacca: 'border-teal-500/25 bg-teal-500/10 text-teal-600 dark:text-teal-400',
      },
    },
    defaultVariants: {
      tone: 'neutral',
    },
  },
)

export type BadgeTone = NonNullable<VariantProps<typeof badgeVariants>['tone']>

export function Badge({
  tone = 'neutral',
  dot = false,
  className,
  children,
}: {
  tone?: BadgeTone
  dot?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <span className={cn(badgeVariants({ tone }), className)}>
      {dot ? <span aria-hidden className="size-1.5 rounded-full bg-current" /> : null}
      {children}
    </span>
  )
}
