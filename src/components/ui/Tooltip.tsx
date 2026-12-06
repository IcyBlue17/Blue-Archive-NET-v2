import type { ReactNode } from 'react'
import { Portal } from '@ark-ui/react/portal'
import { Tooltip as ArkTooltip } from '@ark-ui/react/tooltip'

export function Tooltip({
  content,
  children,
}: {
  content: ReactNode
  children: ReactNode
}) {
  return (
    <ArkTooltip.Root openDelay={250} closeDelay={80}>
      <ArkTooltip.Trigger asChild>{children}</ArkTooltip.Trigger>
      <Portal>
        <ArkTooltip.Positioner className="z-50">
          <ArkTooltip.Content className="banet-popover-panel border-app-line bg-app-elevated text-app-default max-w-xs rounded-lg border px-2.5 py-1.5 text-xs shadow-md outline-none">
            {content}
          </ArkTooltip.Content>
        </ArkTooltip.Positioner>
      </Portal>
    </ArkTooltip.Root>
  )
}
