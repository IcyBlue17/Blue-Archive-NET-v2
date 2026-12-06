import type { ReactNode } from 'react'
import { Tabs as ArkTabs } from '@ark-ui/react/tabs'
import { cn } from '@/components/ui/cn'

export type TabItem = {
  key: string
  label: ReactNode
  badge?: ReactNode
  disabled?: boolean
}

export type TabsProps = {
  items: TabItem[]
  activeKey?: string
  defaultActiveKey?: string
  onChange?: (key: string) => void
  variant?: 'underline' | 'pills'
  className?: string
  children?: ReactNode
}

export function Tabs({
  items,
  activeKey,
  defaultActiveKey,
  onChange,
  variant = 'underline',
  className,
  children,
}: TabsProps) {
  return (
    <ArkTabs.Root
      value={activeKey}
      defaultValue={defaultActiveKey}
      onValueChange={(details) => onChange?.(details.value)}
      className={cn('w-full', className)}
    >
      <ArkTabs.List
        className={cn(
          'relative flex items-center gap-1 overflow-x-auto no-scrollbar',
          variant === 'underline'
            ? 'border-app-line border-b pb-px'
            : 'bg-app-recessed border-app-line inline-flex max-w-full rounded-xl border p-1',
        )}
      >
        {items.map((item) => (
          <ArkTabs.Trigger
            key={item.key}
            value={item.key}
            disabled={item.disabled}
            className={cn(
              'relative z-10 inline-flex shrink-0 cursor-pointer items-center gap-1.5 text-sm font-medium whitespace-nowrap transition-colors duration-150 outline-none',
              'disabled:cursor-not-allowed disabled:opacity-40',
              variant === 'underline'
                ? 'text-app-subtle hover:text-app-default data-[selected]:text-app-strong px-3 py-2'
                : 'text-app-subtle hover:text-app-default data-[selected]:text-app-strong rounded-lg px-3 py-1.5 text-xs',
            )}
          >
            <span>{item.label}</span>
            {item.badge !== undefined ? item.badge : null}
          </ArkTabs.Trigger>
        ))}
        <ArkTabs.Indicator
          className={cn(
            'w-[var(--width)] transition-all duration-200 ease-out',
            variant === 'underline'
              ? 'bg-app-brand bottom-0 h-0.5 rounded-full'
              : 'bg-app-base border-app-line top-[var(--top)] h-[var(--height)] rounded-lg border shadow-2xs',
          )}
        />
      </ArkTabs.List>
      {children}
    </ArkTabs.Root>
  )
}
