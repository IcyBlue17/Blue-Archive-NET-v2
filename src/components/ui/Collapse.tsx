import type { ReactNode } from 'react'
import { Accordion } from '@ark-ui/react/accordion'
import { CaretDown } from '@phosphor-icons/react'
import { cn } from '@/components/ui/cn'

export type CollapseItem = {
  key: string
  label: ReactNode
  extra?: ReactNode
  children: ReactNode
}

export function Collapse({
  items,
  defaultActiveKeys,
  multiple = true,
  className,
}: {
  items: CollapseItem[]
  defaultActiveKeys?: string[]
  multiple?: boolean
  className?: string
}) {
  return (
    <Accordion.Root
      multiple={multiple}
      collapsible
      defaultValue={defaultActiveKeys}
      className={cn('divide-app-line border-app-line bg-app-base divide-y overflow-hidden rounded-xl border', className)}
    >
      {items.map((item) => (
        <Accordion.Item key={item.key} value={item.key}>
          <Accordion.ItemTrigger className="hover:bg-app-recessed/70 flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left text-sm font-medium text-app-strong transition-colors">
            <span className="min-w-0 flex-1">{item.label}</span>
            <span className="flex shrink-0 items-center gap-2">
              {item.extra}
              <Accordion.ItemIndicator className="text-app-muted transition-transform duration-150 data-[state=open]:rotate-180">
                <CaretDown className="size-4" weight="bold" />
              </Accordion.ItemIndicator>
            </span>
          </Accordion.ItemTrigger>
          <Accordion.ItemContent className="border-app-line border-t px-4 py-4">
            {item.children}
          </Accordion.ItemContent>
        </Accordion.Item>
      ))}
    </Accordion.Root>
  )
}
