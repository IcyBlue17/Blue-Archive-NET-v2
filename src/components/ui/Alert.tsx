import type { ReactNode } from 'react'
import { CheckCircle, Info, Warning, XCircle } from '@phosphor-icons/react'
import { cn } from '@/components/ui/cn'

export type AlertTone = 'info' | 'success' | 'warning' | 'danger'

const TONE_CLASS: Record<AlertTone, string> = {
  info: 'border-app-brand/25 bg-app-tint text-app-default',
  success: 'border-app-success/25 bg-app-success-tint text-app-default',
  warning: 'border-app-warning/25 bg-app-warning-tint text-app-default',
  danger: 'border-app-danger/25 bg-app-danger-tint text-app-default',
}

const ICON_CLASS: Record<AlertTone, string> = {
  info: 'text-app-brand',
  success: 'text-app-success',
  warning: 'text-app-warning',
  danger: 'text-app-danger',
}

const ICONS: Record<AlertTone, typeof Info> = {
  info: Info,
  success: CheckCircle,
  warning: Warning,
  danger: XCircle,
}

export function Alert({
  tone = 'info',
  title,
  description,
  children,
  action,
  className,
}: {
  tone?: AlertTone
  title?: ReactNode
  description?: ReactNode
  children?: ReactNode
  action?: ReactNode
  className?: string
}) {
  const Icon = ICONS[tone]
  return (
    <div
      role="status"
      className={cn(
        'flex items-start gap-3 rounded-xl border px-3.5 py-3 text-sm',
        TONE_CLASS[tone],
        className,
      )}
    >
      <Icon className={cn('mt-0.5 size-4 shrink-0', ICON_CLASS[tone])} weight="duotone" aria-hidden />
      <div className="min-w-0 flex-1 space-y-0.5">
        {title ? <div className="font-medium text-app-strong">{title}</div> : null}
        {description ? <div className="text-app-subtle text-xs leading-relaxed">{description}</div> : null}
        {children ? <div className="text-app-subtle text-xs leading-relaxed">{children}</div> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}
