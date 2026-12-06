import { useEffect, useRef, useState, type ComponentProps, type HTMLAttributes, type TdHTMLAttributes, type ThHTMLAttributes } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Button } from './Button'

/**
 * Wide tables scroll sideways on phones; edge shadows show there is more to see
 * so columns past the fold (score, rating, time) are not silently hidden.
 */
export function Table({ className, ...props }: HTMLAttributes<HTMLTableElement>) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ left: false, right: false })

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const update = () => {
      const left = el.scrollLeft > 2
      const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2
      setEdges((prev) => (prev.left === left && prev.right === right ? prev : { left, right }))
    }
    update()
    el.addEventListener('scroll', update, { passive: true })
    const ro = new ResizeObserver(update)
    ro.observe(el)
    if (el.firstElementChild) ro.observe(el.firstElementChild)
    return () => {
      el.removeEventListener('scroll', update)
      ro.disconnect()
    }
  }, [])

  return (
    <div className="relative w-full rounded-lg border border-border bg-surface">
      <div ref={scrollRef} className="w-full overflow-x-auto rounded-lg">
        <table className={cn('w-full border-collapse text-left text-sm', className)} {...props} />
      </div>
      <div
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-y-0 left-0 w-6 rounded-l-lg bg-gradient-to-r from-black/10 to-transparent transition-opacity dark:from-black/40',
          edges.left ? 'opacity-100' : 'opacity-0',
        )}
      />
      <div
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-y-0 right-0 w-6 rounded-r-lg bg-gradient-to-l from-black/10 to-transparent transition-opacity dark:from-black/40',
          edges.right ? 'opacity-100' : 'opacity-0',
        )}
      />
    </div>
  )
}

export function TableHead({ className, ...props }: HTMLAttributes<HTMLTableSectionElement>) {
  return <thead className={cn('bg-surface-subtle/70 border-b border-border', className)} {...props} />
}

export function TableBody({ className, ...props }: HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className={cn('divide-y divide-border', className)} {...props} />
}

export function TableRow({ className, ...props }: ComponentProps<'tr'>) {
  return (
    <tr
      className={cn('transition-colors hover:bg-surface-subtle/50', className)}
      {...props}
    />
  )
}

export function TableHeader({ className, ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      className={cn(
        'px-3 py-2 text-[11px] font-medium uppercase tracking-wider text-fg-subtle whitespace-nowrap',
        className,
      )}
      {...props}
    />
  )
}

export function TableCell({ className, ...props }: TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={cn('px-3 py-2.5 text-sm text-fg align-middle', className)} {...props} />
}

export interface PaginationProps {
  page: number // 0-indexed
  totalPages: number
  total?: number
  onPageChange: (page: number) => void
  className?: string
}

export function Pagination({ page, totalPages, total, onPageChange, className }: PaginationProps) {
  const safeTotal = Math.max(1, totalPages)
  return (
    <div className={cn('flex items-center justify-between gap-3 pt-3 text-xs text-fg-muted', className)}>
      <div className="tabular-nums">
        {page + 1} / {safeTotal}
        {total != null ? <span className="ml-2 text-fg-subtle">({total})</span> : null}
      </div>
      <div className="flex items-center gap-1.5">
        <Button
          variant="outline"
          size="xs"
          disabled={page <= 0}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="outline"
          size="xs"
          disabled={page + 1 >= safeTotal}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  )
}
