import type { ReactNode } from 'react'
import { Inbox } from 'lucide-react'
import { cn } from '@/lib/cn'

export interface EmptyStateProps {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
  className?: string
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-2.5 rounded-lg border border-dashed border-border py-10 px-4 text-center',
        className,
      )}
    >
      <div className="text-fg-subtle">{icon ?? <Inbox className="h-6 w-6" />}</div>
      <p className="text-sm font-medium text-fg-muted">{title}</p>
      {description ? <p className="max-w-md text-xs text-fg-subtle">{description}</p> : null}
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  )
}
