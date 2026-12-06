/* eslint-disable react-refresh/only-export-components -- small hooks / helpers live next to the components that use them */
import type { ReactNode } from 'react'
import { EyeOff, Globe, Lock } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useI18n } from '@/lib/i18n'
import type { SectionId, Visibility } from './customization'

export interface SectionAccess {
  /** Owner looking at their own page (and not previewing as a visitor). */
  editing: boolean
  visibility: Record<SectionId, Visibility>
  onVisibilityChange: (id: SectionId, v: Visibility) => void
}

/** Whether a section is rendered at all. */
export function sectionShown(access: SectionAccess, id: SectionId): boolean {
  const v = access.visibility[id] ?? 'public'
  return access.editing || v === 'public'
}

export function useVisibilityLabels() {
  const { bi } = useI18n()
  return {
    public: { label: bi('公开', 'Public', '公開'), icon: Globe },
    self: { label: bi('仅自己', 'Only me', '自分のみ'), icon: Lock },
    hidden: { label: bi('隐藏', 'Hidden', '非表示'), icon: EyeOff },
  } satisfies Record<Visibility, { label: string; icon: typeof Globe }>
}

export function VisibilityPicker({
  value,
  onChange,
  className,
}: {
  value: Visibility
  onChange: (v: Visibility) => void
  className?: string
}) {
  const labels = useVisibilityLabels()
  const { bi } = useI18n()
  return (
    <div
      role="radiogroup"
      aria-label={bi('可见范围', 'Visibility')}
      className={cn('inline-flex items-center rounded-md border border-border bg-surface-subtle p-0.5', className)}
    >
      {(Object.keys(labels) as Visibility[]).map((v) => {
        const { label, icon: Icon } = labels[v]
        const active = v === value
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={active}
            title={label}
            onClick={() => onChange(v)}
            className={cn(
              'inline-flex h-6 items-center gap-1 rounded px-1.5 text-[11px] font-medium transition-colors cursor-pointer',
              active ? 'bg-surface text-fg shadow-[0_1px_2px_rgba(0,0,0,0.08)]' : 'text-fg-subtle hover:text-fg',
            )}
          >
            <Icon className="h-3 w-3" />
            <span className="hidden sm:inline">{label}</span>
          </button>
        )
      })}
    </div>
  )
}

export function ProfileSection({
  id,
  access,
  title,
  icon,
  meta,
  action,
  className,
  bodyClassName,
  children,
}: {
  id: SectionId
  access: SectionAccess
  title: string
  icon?: ReactNode
  meta?: ReactNode
  action?: ReactNode
  className?: string
  bodyClassName?: string
  children: ReactNode
}) {
  const { bi } = useI18n()
  if (!sectionShown(access, id)) return null
  const visibility = access.visibility[id] ?? 'public'
  const hidden = access.editing && visibility === 'hidden'

  return (
    <section
      aria-labelledby={`profile-${id}`}
      className={cn(
        'min-w-0 rounded-xl border bg-surface',
        hidden ? 'border-dashed border-border-strong bg-transparent' : 'border-border',
        className,
      )}
    >
      <header className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3.5 sm:px-5 sm:pt-4">
        <div className="flex min-w-0 items-center gap-2">
          {icon ? <span className="text-[var(--pa)] shrink-0">{icon}</span> : null}
          <h2 id={`profile-${id}`} className="truncate text-sm font-semibold tracking-tight text-fg">
            {title}
          </h2>
          {meta != null ? <span className="truncate text-xs text-fg-subtle tabular-nums">{meta}</span> : null}
        </div>
        <div className="flex items-center gap-2">
          {hidden ? null : action}
          {access.editing ? (
            <VisibilityPicker value={visibility} onChange={(v) => access.onVisibilityChange(id, v)} />
          ) : null}
        </div>
      </header>
      {hidden ? (
        <p className="px-4 pb-4 pt-2 text-xs text-fg-subtle sm:px-5">
          {bi('这个板块已隐藏，访客看不到，你自己也只看到这行提示。', 'This section is hidden from everyone; only this note is shown to you.')}
        </p>
      ) : (
        <div className={cn('px-4 pb-4 pt-3 sm:px-5 sm:pb-5', bodyClassName)}>
          {visibility === 'self' && access.editing ? (
            <p className="mb-3 inline-flex items-center gap-1.5 rounded-md bg-surface-subtle px-2 py-1 text-[11px] text-fg-muted">
              <Lock className="h-3 w-3" />
              {bi('仅自己可见', 'Only visible to you')}
            </p>
          ) : null}
          {children}
        </div>
      )}
    </section>
  )
}
