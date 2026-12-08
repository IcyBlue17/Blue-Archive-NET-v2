import { useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useLatchedWhileOpen, useModalLayer, usePresence, useScrollLock } from '@/lib/overlay'
import { Button } from './Button'

export interface DialogProps {
  open: boolean
  onClose: () => void
  title: string
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
  className?: string
  bodyClassName?: string
  children: ReactNode
}

const SIZE_MAP = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-xl',
  xl: 'max-w-4xl',
}

export function Dialog({
  open,
  onClose,
  title,
  footer,
  size = 'md',
  className,
  bodyClassName,
  children,
}: DialogProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const { mounted, closing } = usePresence(open)
  useScrollLock(open)
  useModalLayer(open, panelRef, onClose)
  // Parents often clear the state the dialog shows at the same time they close it.
  const shown = useLatchedWhileOpen({ title, footer, children }, open)

  if (!mounted) return null
  const state = closing ? 'closed' : 'open'

  return createPortal(
    <div
      data-state={state}
      className={cn(
        'anim-overlay fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center sm:p-4',
        closing && 'pointer-events-none',
      )}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={shown.title}
        tabIndex={-1}
        data-state={state}
        className={cn(
          'anim-pop dialog-mobile-sheet w-full overflow-hidden flex flex-col max-h-[88dvh] outline-none',
          'rounded-t-xl border border-b-0 border-border bg-surface-elevated shadow-2xl sm:rounded-lg sm:border-b',
          'pb-[env(safe-area-inset-bottom)] sm:pb-0',
          SIZE_MAP[size],
          className,
        )}
      >
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-border shrink-0">
          <h3 className="text-sm font-semibold tracking-tight text-fg truncate">{shown.title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-md p-1 text-fg-subtle hover:bg-surface-subtle hover:text-fg transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className={cn('p-4 overflow-y-auto overscroll-contain min-h-0 flex-1', bodyClassName)}>{shown.children}</div>
        {shown.footer ? (
          <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-border bg-surface-subtle/50 shrink-0">
            {shown.footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  )
}

export interface ConfirmDialogProps {
  /** Keep the confirm button disabled, e.g. until the user types a confirmation. */
  confirmDisabled?: boolean
  open: boolean
  onClose: () => void
  onConfirm: () => void | Promise<void>
  title: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
  loading?: boolean
  children?: ReactNode
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  loading = false,
  confirmDisabled = false,
  children,
}: ConfirmDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            size="sm"
            loading={loading}
            disabled={confirmDisabled}
            onClick={() => void onConfirm()}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
    </Dialog>
  )
}
