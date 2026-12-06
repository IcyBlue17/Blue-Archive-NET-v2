import type { ReactNode } from 'react'
import { cn } from '@/components/ui/cn'

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'default',
  className,
}: {
  label: ReactNode
  value: ReactNode
  hint?: ReactNode
  icon?: ReactNode
  tone?: 'default' | 'accent' | 'success' | 'warning' | 'danger'
  className?: string
}) {
  const valueTone =
    tone === 'accent'
      ? 'text-app-brand'
      : tone === 'success'
        ? 'text-app-success'
        : tone === 'warning'
          ? 'text-app-warning'
          : tone === 'danger'
            ? 'text-app-danger'
            : 'text-app-strong'

  return (
    <div
      className={cn(
        'border-app-line bg-app-base flex flex-col justify-between gap-2 rounded-xl border px-4 py-3.5',
        className,
      )}
      style={{ boxShadow: 'var(--app-shadow-sm)' }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-app-subtle text-xs font-medium">{label}</span>
        {icon ? <span className="text-app-muted">{icon}</span> : null}
      </div>
      <div className={cn('font-mono text-xl font-semibold tracking-tight tabular-nums sm:text-2xl', valueTone)}>
        {value}
      </div>
      {hint ? <div className="text-app-muted text-xs">{hint}</div> : null}
    </div>
  )
}
