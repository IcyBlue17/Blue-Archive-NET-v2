import { useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useLatchedWhileOpen, useModalLayer, usePresence, useScrollLock } from '@/lib/overlay'

export interface SheetProps {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: ReactNode
  footer?: ReactNode
  width?: 'sm' | 'md' | 'lg'
  className?: string
  children: ReactNode
}

const WIDTH_MAP = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-xl',
}

export function Sheet({ open, onClose, title, subtitle, footer, width = 'md', className, children }: SheetProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const { mounted, closing } = usePresence(open, 180)
  useScrollLock(open)
  useModalLayer(open, panelRef, onClose)
  const shown = useLatchedWhileOpen({ title, subtitle, footer, children }, open)

  if (!mounted) return null
  const state = closing ? 'closed' : 'open'

  return createPortal(
    <div
      data-state={state}
      className={cn(
        'anim-overlay fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px]',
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
          'anim-sheet flex h-full w-full flex-col border-l border-border bg-surface-elevated shadow-2xl outline-none',
          WIDTH_MAP[width],
          className,
        )}
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-border shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold tracking-tight text-fg truncate">{shown.title}</h3>
            {shown.subtitle != null ? <div className="mt-0.5 text-xs text-fg-muted truncate">{shown.subtitle}</div> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-md p-1 text-fg-subtle hover:bg-surface-subtle hover:text-fg transition-colors cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain p-5">{shown.children}</div>
        {shown.footer ? (
          <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-border bg-surface-subtle/50 shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {shown.footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  )
}
