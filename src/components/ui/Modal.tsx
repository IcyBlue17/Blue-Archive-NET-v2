import type { ReactNode } from 'react'
import { Dialog } from '@ark-ui/react/dialog'
import { Portal } from '@ark-ui/react/portal'
import { X } from '@phosphor-icons/react'
import { cn } from '@/components/ui/cn'

const WIDTH_CLASS = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-3xl',
  xl: 'max-w-5xl',
} as const

export type ModalProps = {
  open: boolean
  onClose: () => void
  onOpenChange?: (open: boolean) => void
  title?: ReactNode
  description?: ReactNode
  footer?: ReactNode
  size?: keyof typeof WIDTH_CLASS
  closable?: boolean
  children: ReactNode
  className?: string
}

export function Modal({
  open,
  onClose,
  onOpenChange,
  title,
  description,
  footer,
  size = 'md',
  closable = true,
  children,
  className,
}: ModalProps) {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(details) => {
        onOpenChange?.(details.open)
        if (!details.open) onClose()
      }}
      lazyMount
      unmountOnExit
    >
      <Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]" />
        <Dialog.Positioner className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4">
          <Dialog.Content
            className={cn(
              'banet-modal-panel border-app-line bg-app-elevated text-app-default relative flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-2xl border outline-none',
              WIDTH_CLASS[size],
              className,
            )}
            style={{ boxShadow: 'var(--app-shadow-md)' }}
          >
            {title || closable ? (
              <div className="border-app-line flex items-start justify-between gap-4 border-b px-5 py-4">
                <div className="min-w-0 flex-1">
                  {title ? (
                    <Dialog.Title className="text-app-strong text-base font-semibold leading-snug">
                      {title}
                    </Dialog.Title>
                  ) : null}
                  {description ? (
                    <Dialog.Description className="text-app-subtle mt-1 text-xs">
                      {description}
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
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
            {footer ? (
              <div className="border-app-line bg-app-recessed/50 flex flex-wrap items-center justify-end gap-2 border-t px-5 py-3">
                {footer}
              </div>
            ) : null}
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  )
}
