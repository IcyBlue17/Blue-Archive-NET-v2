import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

interface TabsContextValue {
  value: string
  onChange: (value: string) => void
  variant: 'underline' | 'pill'
}

const TabsContext = createContext<TabsContextValue | null>(null)

export interface TabsProps {
  value: string
  onValueChange: (value: string) => void
  variant?: 'underline' | 'pill'
  className?: string
  children: ReactNode
}

export function Tabs({ value, onValueChange, variant = 'underline', className, children }: TabsProps) {
  return (
    <TabsContext.Provider value={{ value, onChange: onValueChange, variant }}>
      <div className={cn('w-full', className)}>{children}</div>
    </TabsContext.Provider>
  )
}

export function TabList({ className, children }: { className?: string; children: ReactNode }) {
  const ctx = useContext(TabsContext)
  if (!ctx) throw new Error('TabList must be used inside Tabs')
  const ref = useRef<HTMLDivElement>(null)
  const [fade, setFade] = useState({ left: false, right: false })
  const indicatorRef = useRef<HTMLSpanElement>(null)
  const placed = useRef(false)

  // One indicator slides between tabs instead of each tab toggling its own
  // underline / background. Positioned before paint so it never flashes at 0.
  useLayoutEffect(() => {
    const list = ref.current
    const bar = indicatorRef.current
    if (!list || !bar) return
    const place = () => {
      const tab = list.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
      if (!tab || tab.offsetWidth === 0) {
        bar.style.opacity = '0'
        placed.current = false
        return
      }
      // Jump into place the first time (and after a hidden → shown switch), slide afterwards.
      if (!placed.current) bar.style.transition = 'none'
      bar.style.opacity = '1'
      bar.style.width = `${tab.offsetWidth}px`
      bar.style.transform = `translateX(${tab.offsetLeft}px)`
      if (!placed.current) {
        void bar.offsetWidth
        bar.style.transition = ''
        placed.current = true
      }
    }
    place()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(place) : null
    ro?.observe(list)
    for (const t of list.querySelectorAll('[role="tab"]')) ro?.observe(t)
    return () => ro?.disconnect()
  }, [ctx.value, children])

  // Show edge fades when tabs overflow, so phones can tell there is more to scroll to.
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () =>
      setFade({
        left: el.scrollLeft > 2,
        right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2,
      })
    update()
    el.addEventListener('scroll', update, { passive: true })
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null
    ro?.observe(el)
    return () => {
      el.removeEventListener('scroll', update)
      ro?.disconnect()
    }
  }, [children])

  // Arrow keys move between tabs, as in the WAI-ARIA tabs pattern.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    const tabs = Array.from(ref.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]') ?? [])
    const idx = tabs.findIndex((t) => t === document.activeElement)
    if (idx < 0) return
    e.preventDefault()
    const next = tabs[(idx + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length]
    next.focus()
    next.click()
  }

  return (
    <div className={cn('relative', ctx.variant === 'pill' ? 'inline-flex max-w-full' : 'w-full')}>
      <div
        ref={ref}
        role="tablist"
        onKeyDown={onKeyDown}
        className={cn(
          'scrollbar-none',
          ctx.variant === 'underline'
            ? 'relative flex items-center gap-1 border-b border-border overflow-x-auto'
            : 'relative inline-flex max-w-full items-center gap-1 rounded-lg bg-surface-subtle p-1 border border-border overflow-x-auto',
          className,
        )}
      >
        <span
          ref={indicatorRef}
          aria-hidden
          className={cn(
            'pointer-events-none absolute left-0 opacity-0 transition-[transform,width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none',
            ctx.variant === 'underline'
              ? 'bottom-0 h-0.5 rounded-full bg-fg'
              : 'top-1 bottom-1 rounded-md bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.06)] dark:bg-surface-elevated',
          )}
        />
        {children}
      </div>
      {fade.left ? (
        <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-bg to-transparent" />
      ) : null}
      {fade.right ? (
        <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-bg to-transparent" />
      ) : null}
    </div>
  )
}

export interface TabProps {
  value: string
  className?: string
  children: ReactNode
  badge?: ReactNode
}

export function Tab({ value, className, children, badge }: TabProps) {
  const ctx = useContext(TabsContext)
  if (!ctx) throw new Error('Tab must be used inside Tabs')
  const active = ctx.value === value
  const ref = useRef<HTMLButtonElement>(null)

  // Keep the selected tab visible when the list scrolls horizontally.
  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [active])

  return (
    <button
      ref={ref}
      type="button"
      role="tab"
      aria-selected={active}
      tabIndex={active ? 0 : -1}
      onClick={() => ctx.onChange(value)}
      className={cn(
        'relative z-[1] inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium transition-colors cursor-pointer',
        ctx.variant === 'underline'
          ? cn(
              'px-3 py-2 -mb-px border-b-2',
              active
                ? 'border-transparent text-fg'
                : 'border-transparent text-fg-muted hover:text-fg hover:border-border-strong',
            )
          : cn(
              'px-2.5 py-1 rounded-md',
              active
                ? 'text-fg'
                : 'text-fg-muted hover:text-fg hover:bg-surface/50',
            ),
        className,
      )}
    >
      {children}
      {badge != null ? (
        <span className="ml-0.5 rounded bg-surface-subtle px-1.5 py-0.5 text-[10px] tabular-nums text-fg-muted">
          {badge}
        </span>
      ) : null}
    </button>
  )
}

export function TabPanel({ value, className, children }: { value: string; className?: string; children: ReactNode }) {
  const ctx = useContext(TabsContext)
  if (!ctx) throw new Error('TabPanel must be used inside Tabs')
  if (ctx.value !== value) return null
  return (
    <div role="tabpanel" className={cn('anim-page pt-4', className)}>
      {children}
    </div>
  )
}
