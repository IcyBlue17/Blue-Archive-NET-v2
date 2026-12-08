import type { ReactNode } from 'react'
import { RouteBoundary } from '@/components/ErrorBoundary'
import { NavLink, Outlet } from 'react-router-dom'
import {
  Activity,
  Building2,
  CreditCard,
  FileClock,
  Radio,
  Receipt,
  ShieldAlert,
  ShieldOff,
  UserCheck,
  Users,
  Wrench,
} from 'lucide-react'
import { cn } from '@/lib/cn'
import { preloadOn } from '@/lib/lazy'
import { useAuth } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { Badge, EmptyState, PageSkeleton } from '@/components/ui'

interface AdminTab {
  to: string
  label: string
  icon: ReactNode
  end?: boolean
}

export function AdminLayout({ children }: { children?: ReactNode }) {
  const { isAdmin, isLoading, admin } = useAuth()
  const { t, bi } = useI18n()

  if (isLoading) {
    return <PageSkeleton />
  }

  if (!isAdmin) {
    return (
      <div className="py-12">
        <EmptyState
          icon={<ShieldOff className="h-7 w-7 text-danger" />}
          title={bi('需要管理员权限', 'Administrator access required')}
        />
      </div>
    )
  }

  const tabs: AdminTab[] = [
    { to: '/admin', label: t('admin.dashboard'), icon: <Activity className="h-3.5 w-3.5" />, end: true },
    { to: '/admin/users', label: t('admin.users'), icon: <Users className="h-3.5 w-3.5" /> },
    { to: '/admin/cards', label: t('admin.cards'), icon: <CreditCard className="h-3.5 w-3.5" /> },
    { to: '/admin/sessions', label: bi('会话 / Keychip', 'Sessions'), icon: <Radio className="h-3.5 w-3.5" /> },
    { to: '/admin/arcades', label: t('admin.arcades'), icon: <Building2 className="h-3.5 w-3.5" /> },
    { to: '/admin/billing', label: bi('计费', 'Billing'), icon: <Receipt className="h-3.5 w-3.5" /> },
    { to: '/admin/moderation', label: t('admin.moderation'), icon: <ShieldAlert className="h-3.5 w-3.5" /> },
    { to: '/admin/roles', label: t('admin.roles'), icon: <UserCheck className="h-3.5 w-3.5" /> },
    { to: '/admin/audit', label: t('admin.audit'), icon: <FileClock className="h-3.5 w-3.5" /> },
    { to: '/admin/allnet', label: bi('兼容工具', 'Legacy'), icon: <Wrench className="h-3.5 w-3.5" /> },
  ]

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 border-b border-border overflow-x-auto">
        <nav className="flex items-center gap-0.5 min-w-0" aria-label="Admin sections">
          {tabs.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              {...preloadOn(tab.to)}
              className={({ isActive }) =>
                cn(
                  'inline-flex items-center gap-1.5 whitespace-nowrap px-2.5 py-2 -mb-px border-b-2 text-xs font-medium transition-colors',
                  isActive
                    ? 'border-fg text-fg'
                    : 'border-transparent text-fg-muted hover:text-fg hover:border-border-strong',
                )
              }
            >
              <span className="text-fg-subtle">{tab.icon}</span>
              <span>{tab.label}</span>
            </NavLink>
          ))}
        </nav>
        {admin?.role ? (
          <Badge tone="neutral" mono className="shrink-0 mb-1.5 hidden sm:inline-flex">
            {admin.role}
          </Badge>
        ) : null}
      </div>

      {children ?? (
        <RouteBoundary>
          <Outlet />
        </RouteBoundary>
      )}
    </div>
  )
}
