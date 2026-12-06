import type { ReactNode } from 'react'
import { cn } from '@/components/ui/cn'

export type SectionCardProps = {
  title?: ReactNode
  subtitle?: ReactNode
  extra?: ReactNode
  className?: string
  bodyClassName?: string
  padding?: 'default' | 'none'
  children: ReactNode
}

export function SectionCard({
  title,
  subtitle,
  extra,
  className,
  bodyClassName,
  padding = 'default',
  children,
}: SectionCardProps) {
  return (
    <section
      className={cn(
        'border-app-line bg-app-base rounded-xl border',
        className,
      )}
      style={{ boxShadow: 'var(--app-shadow-sm)' }}
    >
      {title || extra || subtitle ? (
        <header className="border-app-line flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-5">
          <div className="min-w-0 flex-1">
            {title ? (
              <h2 className="text-app-strong truncate text-sm font-semibold sm:text-[15px]">
                {title}
              </h2>
            ) : null}
            {subtitle ? <p className="text-app-subtle mt-0.5 text-xs">{subtitle}</p> : null}
          </div>
          {extra ? <div className="flex shrink-0 flex-wrap items-center gap-2">{extra}</div> : null}
        </header>
      ) : null}
      <div className={cn(padding === 'default' && 'p-4 sm:p-5', bodyClassName)}>{children}</div>
    </section>
  )
}
