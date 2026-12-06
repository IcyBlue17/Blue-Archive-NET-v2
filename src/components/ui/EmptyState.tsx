import type { ReactNode } from 'react'
import { Tray } from '@phosphor-icons/react'
import { cn } from '@/components/ui/cn'

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'border-app-line bg-app-recessed/50 flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-10 text-center',
        className,
      )}
    >
      <div className="text-app-muted mb-2 flex size-9 items-center justify-center rounded-lg border border-app-line bg-app-base">
        {icon ?? <Tray className="size-4" weight="duotone" aria-hidden />}
      </div>
      <div className="text-app-default text-sm font-medium">{title}</div>
      {description ? <div className="text-app-subtle mt-1 max-w-sm text-xs">{description}</div> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}
