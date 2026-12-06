import { createContext, useContext, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

interface TabsContextValue {
  value: string
  onChange: (value: string) => void
  variant: 'underline' | 'pill'
}

const TabsContext = createContext<TabsContextValue | null>(null)

export interface TabsProps {
  value: string
  onValueChange: (value: string) => void
  variant?: 'underline' | 'pill'
  className?: string
  children: ReactNode
}

export function Tabs({ value, onValueChange, variant = 'underline', className, children }: TabsProps) {
  return (
    <TabsContext.Provider value={{ value, onChange: onValueChange, variant }}>
      <div className={cn('w-full', className)}>{children}</div>
    </TabsContext.Provider>
  )
}

export function TabList({ className, children }: { className?: string; children: ReactNode }) {
  const ctx = useContext(TabsContext)
  if (!ctx) throw new Error('TabList must be used inside Tabs')
  return (
    <div
      role="tablist"
      className={cn(
        ctx.variant === 'underline'
          ? 'flex items-center gap-1 border-b border-border overflow-x-auto'
          : 'inline-flex items-center gap-1 rounded-lg bg-surface-subtle p-1 border border-border overflow-x-auto',
        className,
      )}
    >
      {children}
    </div>
  )
}

export interface TabProps {
  value: string
  className?: string
  children: ReactNode
  badge?: ReactNode
}

export function Tab({ value, className, children, badge }: TabProps) {
  const ctx = useContext(TabsContext)
  if (!ctx) throw new Error('Tab must be used inside Tabs')
  const active = ctx.value === value

  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={() => ctx.onChange(value)}
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium transition-colors cursor-pointer',
        ctx.variant === 'underline'
          ? cn(
              'px-3 py-2 -mb-px border-b-2',
              active
                ? 'border-fg text-fg'
                : 'border-transparent text-fg-muted hover:text-fg hover:border-border-strong',
            )
          : cn(
              'px-2.5 py-1 rounded-md',
              active
                ? 'bg-surface text-fg shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                : 'text-fg-muted hover:text-fg',
            ),
        className,
      )}
    >
      {children}
      {badge != null ? (
        <span className="ml-0.5 rounded bg-surface-subtle px-1.5 py-0.5 text-[10px] tabular-nums text-fg-muted">
          {badge}
        </span>
      ) : null}
    </button>
  )
}

export function TabPanel({ value, className, children }: { value: string; className?: string; children: ReactNode }) {
  const ctx = useContext(TabsContext)
  if (!ctx) throw new Error('TabPanel must be used inside Tabs')
  if (ctx.value !== value) return null
  return (
    <div role="tabpanel" className={cn('pt-4', className)}>
      {children}
    </div>
  )
}
