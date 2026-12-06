import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CaretRight } from '@phosphor-icons/react'

export type Crumb = { label: string; href?: string }

export function PageHeader({
  title,
  subtitle,
  crumbs,
  actions,
}: {
  title: ReactNode
  subtitle?: ReactNode
  crumbs?: Crumb[]
  actions?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 space-y-1.5">
        {crumbs && crumbs.length > 0 ? (
          <nav aria-label="Breadcrumb" className="text-app-muted flex flex-wrap items-center gap-1 text-xs">
            {crumbs.map((c, idx) => (
              <span key={`${c.label}-${idx}`} className="inline-flex items-center gap-1">
                {c.href ? (
                  <Link to={c.href} className="hover:text-app-default transition-colors">
                    {c.label}
                  </Link>
                ) : (
                  <span>{c.label}</span>
                )}
                <CaretRight className="size-3 opacity-60" weight="bold" aria-hidden />
              </span>
            ))}
            <span className="text-app-subtle font-medium">{title}</span>
          </nav>
        ) : null}
        <h1 className="text-app-strong truncate text-xl font-semibold tracking-tight sm:text-2xl">
          {title}
        </h1>
        {subtitle ? <p className="text-app-subtle text-sm">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}
