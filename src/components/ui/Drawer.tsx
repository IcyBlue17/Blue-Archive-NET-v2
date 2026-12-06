import type { ReactNode } from 'react'
import { Dialog } from '@ark-ui/react/dialog'
import { Portal } from '@ark-ui/react/portal'
import { X } from '@phosphor-icons/react'
import { cn } from '@/components/ui/cn'

export type DrawerProps = {
  open: boolean
  onClose: () => void
  side?: 'left' | 'right'
  title?: ReactNode
  subtitle?: ReactNode
  closable?: boolean
  widthClassName?: string
  children: ReactNode
  className?: string
}

export function Drawer({
  open,
  onClose,
  side = 'right',
  title,
  subtitle,
  closable = false,
  widthClassName = 'w-72 max-w-[90vw]',
  children,
  className,
}: DrawerProps) {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(details) => {
        if (!details.open) onClose()
      }}
      lazyMount
      unmountOnExit
    >
      <Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]" />
        <Dialog.Positioner
          className={cn(
            'fixed inset-0 z-50 flex',
            side === 'left' ? 'justify-start' : 'justify-end',
          )}
        >
          <Dialog.Content
            className={cn(
              side === 'left' ? 'banet-drawer-left border-r' : 'banet-drawer-right border-l',
              'border-app-line bg-app-base text-app-default flex h-dvh flex-col overflow-hidden outline-none',
              widthClassName,
              className,
            )}
            style={{ boxShadow: 'var(--app-shadow-md)' }}
          >
            {title || closable ? (
              <div className="border-app-line flex items-start justify-between gap-3 border-b px-4 py-3.5">
                <div className="min-w-0 flex-1">
                  {title ? (
                    <Dialog.Title className="text-app-strong truncate text-sm font-semibold">
                      {title}
                    </Dialog.Title>
                  ) : null}
                  {subtitle ? (
                    <Dialog.Description className="text-app-subtle mt-0.5 truncate text-xs">
                      {subtitle}
                    </Dialog.Description>
                  ) : null}
                </div>
                {closable ? (
                  <Dialog.CloseTrigger asChild>
                    <button
                      type="button"
                      aria-label="Close"
                      className="text-app-muted hover:bg-app-fill hover:text-app-default flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors"
                    >
                      <X className="size-4" weight="bold" />
                    </button>
                  </Dialog.CloseTrigger>
                ) : null}
              </div>
            ) : null}
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{children}</div>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  )
}
