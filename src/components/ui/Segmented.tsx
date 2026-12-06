import type { ReactNode } from 'react'
import { SegmentGroup } from '@ark-ui/react/segment-group'
import { cn } from '@/components/ui/cn'

export type SegmentedOption<T extends string | number = string> = {
  value: T
  label: ReactNode
  disabled?: boolean
}

export type SegmentedProps<T extends string | number = string> = {
  options: SegmentedOption<T>[]
  value?: T
  defaultValue?: T
  onChange?: (value: T) => void
  block?: boolean
  size?: 'sm' | 'md'
  className?: string
}

export function Segmented<T extends string | number = string>({
  options,
  value,
  defaultValue,
  onChange,
  block = false,
  size = 'md',
  className,
}: SegmentedProps<T>) {
  return (
    <SegmentGroup.Root
      value={value !== undefined ? String(value) : undefined}
      defaultValue={defaultValue !== undefined ? String(defaultValue) : undefined}
      onValueChange={(details) => {
        if (details.value === null) return
        const hit = options.find((o) => String(o.value) === details.value)
        if (hit && onChange) onChange(hit.value)
      }}
      className={cn(
        'bg-app-recessed border-app-line relative items-center gap-1 rounded-xl border p-1',
        block ? 'flex w-full' : 'inline-flex max-w-full overflow-x-auto',
        className,
      )}
    >
      <SegmentGroup.Indicator className="bg-app-base border-app-line top-[var(--top)] h-[var(--height)] w-[var(--width)] rounded-lg border shadow-2xs transition-all duration-200 ease-out" />
      {options.map((opt) => (
        <SegmentGroup.Item
          key={String(opt.value)}
          value={String(opt.value)}
          disabled={opt.disabled}
          className={cn(
            'relative z-10 inline-flex cursor-pointer items-center justify-center rounded-lg font-medium whitespace-nowrap transition-colors duration-150 select-none',
            'text-app-subtle hover:text-app-default data-[state=checked]:text-app-strong',
            'data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40',
            block && 'flex-1',
            size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-xs sm:text-sm',
          )}
        >
          <SegmentGroup.ItemHiddenInput />
          <SegmentGroup.ItemControl />
          <SegmentGroup.ItemText>{opt.label}</SegmentGroup.ItemText>
        </SegmentGroup.Item>
      ))}
    </SegmentGroup.Root>
  )
}
