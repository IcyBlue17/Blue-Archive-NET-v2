import { useEffect, useRef, useState, type ComponentProps, type HTMLAttributes, type TdHTMLAttributes, type ThHTMLAttributes } from 'react'
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'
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
  pageSize?: number
  pageSizeOptions?: number[]
  onPageSizeChange?: (pageSize: number) => void
  showJump?: boolean
  loading?: boolean
  className?: string
}

function buildPageList(current: number, totalPages: number): Array<number | 'ellipsis'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i)
  }
  const pages = new Set<number>([0, totalPages - 1, current - 1, current, current + 1])
  if (current <= 2) {
    pages.add(1)
    pages.add(2)
    pages.add(3)
  }
  if (current >= totalPages - 3) {
    pages.add(totalPages - 2)
    pages.add(totalPages - 3)
    pages.add(totalPages - 4)
  }
  const sorted = [...pages].filter((p) => p >= 0 && p < totalPages).sort((a, b) => a - b)
  const out: Array<number | 'ellipsis'> = []
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
      out.push('ellipsis')
    }
    out.push(sorted[i])
  }
  return out
}

export function Pagination({
  page,
  totalPages,
  total,
  onPageChange,
  pageSize,
  pageSizeOptions = [20, 50, 100],
  onPageSizeChange,
  showJump = false,
  loading = false,
  className,
}: PaginationProps) {
  const safeTotal = Math.max(1, totalPages)
  const clampedPage = Math.max(0, Math.min(safeTotal - 1, page))
  const [jumpInput, setJumpInput] = useState('')
  const items = buildPageList(clampedPage, safeTotal)

  const submitJump = (e: React.FormEvent) => {
    e.preventDefault()
    const target = Number(jumpInput.trim())
    if (!Number.isFinite(target)) return
    const next = Math.max(0, Math.min(safeTotal - 1, Math.trunc(target) - 1))
    if (next !== clampedPage) onPageChange(next)
    setJumpInput('')
  }

  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-2.5 pt-3 text-xs text-fg-muted', className)}>
      <div className="flex items-center gap-2.5 tabular-nums">
        <span>
          {clampedPage + 1} / {safeTotal}
          {total != null ? <span className="ml-2 text-fg-subtle">({total})</span> : null}
        </span>
        {onPageSizeChange && pageSize != null ? (
          <select
            value={pageSize}
            disabled={loading}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            aria-label="Page size"
            className="h-7 rounded-md border border-border bg-surface px-2 text-xs text-fg focus:outline-none focus:ring-2 focus:ring-ring/40"
          >
            {pageSizeOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt} / page
              </option>
            ))}
          </select>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-1">
        <Button
          variant="outline"
          size="xs"
          disabled={loading || clampedPage <= 0}
          onClick={() => onPageChange(0)}
          aria-label="First page"
        >
          <ChevronsLeft className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="outline"
          size="xs"
          disabled={loading || clampedPage <= 0}
          onClick={() => onPageChange(clampedPage - 1)}
          aria-label="Previous"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </Button>

        {items.map((entry, idx) =>
          entry === 'ellipsis' ? (
            <span key={`e-${idx}`} className="px-1.5 text-fg-subtle select-none">
              …
            </span>
          ) : (
            <Button
              key={entry}
              variant={entry === clampedPage ? 'primary' : 'outline'}
              size="xs"
              disabled={loading}
              onClick={() => onPageChange(entry)}
              className="min-w-7 px-2 tabular-nums"
              aria-current={entry === clampedPage ? 'page' : undefined}
            >
              {entry + 1}
            </Button>
          ),
        )}

        <Button
          variant="outline"
          size="xs"
          disabled={loading || clampedPage + 1 >= safeTotal}
          onClick={() => onPageChange(clampedPage + 1)}
          aria-label="Next"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="outline"
          size="xs"
          disabled={loading || clampedPage + 1 >= safeTotal}
          onClick={() => onPageChange(safeTotal - 1)}
          aria-label="Last page"
        >
          <ChevronsRight className="h-3.5 w-3.5" />
        </Button>

        {showJump && safeTotal > 1 ? (
          <form onSubmit={submitJump} className="ml-1 flex items-center gap-1">
            <input
              type="number"
              min={1}
              max={safeTotal}
              value={jumpInput}
              onChange={(e) => setJumpInput(e.target.value)}
              placeholder={String(clampedPage + 1)}
              aria-label="Jump to page"
              className="h-7 w-14 rounded-md border border-border bg-surface px-1.5 text-center text-xs font-mono tabular-nums text-fg focus:outline-none focus:ring-2 focus:ring-ring/40"
            />
          </form>
        ) : null}
      </div>
    </div>
  )
}
