import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/cn'

export interface StatProps {
  label: string
  value: ReactNode
  meta?: ReactNode
  icon?: ReactNode
  className?: string
}

export function Stat({ label, value, meta, icon, className }: StatProps) {
  return (
    <div className={cn('rounded-lg border border-border bg-surface p-3', className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-fg-muted truncate">{label}</span>
        {icon ? <span className="text-fg-subtle shrink-0">{icon}</span> : null}
      </div>
      <div className="mt-1 text-lg font-semibold tracking-tight tabular-nums text-fg truncate">
        {value}
      </div>
      {meta != null ? <div className="mt-1 text-xs text-fg-subtle tabular-nums truncate">{meta}</div> : null}
    </div>
  )
}

export function StatGrid({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn('grid grid-cols-2 gap-2.5 sm:grid-cols-4', className)}>
      {children}
    </div>
  )
}

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md'
}

export function Card({ padding = 'md', className, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-lg border border-border bg-surface',
        padding === 'sm' && 'p-2.5',
        padding === 'md' && 'p-3 sm:p-3.5',
        className,
      )}
      {...props}
    />
  )
}

export interface SectionHeaderProps {
  title: string
  meta?: ReactNode
  action?: ReactNode
  className?: string
}

export function SectionHeader({ title, meta, action, className }: SectionHeaderProps) {
  return (
    <div className={cn('flex items-center justify-between gap-3', className)}>
      <div className="flex items-baseline gap-2 min-w-0">
        <h2 className="text-sm font-semibold tracking-tight text-fg truncate">{title}</h2>
        {meta != null ? <span className="text-xs text-fg-subtle tabular-nums shrink-0">{meta}</span> : null}
      </div>
      {action ? <div className="flex items-center gap-2 shrink-0">{action}</div> : null}
    </div>
  )
}

export interface PageHeaderProps {
  title: string
  badge?: ReactNode
  actions?: ReactNode
  className?: string
}

export function PageHeader({ title, badge, actions, className }: PageHeaderProps) {
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border', className)}>
      <div className="flex items-center gap-2.5 min-w-0">
        <h1 className="text-lg font-semibold tracking-tight text-fg truncate">{title}</h1>
        {badge}
      </div>
      {actions ? <div className="flex min-w-0 max-w-full items-center gap-2">{actions}</div> : null}
    </div>
  )
}
