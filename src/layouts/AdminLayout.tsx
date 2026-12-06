import { NavLink, Outlet } from 'react-router-dom'
import { ShieldCheck } from '@phosphor-icons/react'
import { Badge, PageHeader } from '@/components/ui'
import { cn } from '@/components/ui/cn'
import { useAdmin } from '@/hooks/useAdmin'
import { useAppTexts } from '@/content/texts'

type AdminNavItem = {
  path: string
  label: string
  end?: boolean
  visible: boolean
}

function AdminNavBar({ title, items }: { title: string; items: AdminNavItem[] }) {
  const visibleItems = items.filter((it) => it.visible)
  if (!visibleItems.length) return null
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-app-muted mr-1 text-[11px] font-medium uppercase tracking-wider">
        {title}
      </span>
      <nav className="flex flex-wrap gap-1.5">
        {visibleItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.end}
            className={({ isActive }) =>
              cn(
                'inline-flex h-7 items-center rounded-lg border px-2.5 text-xs font-medium transition-colors',
                isActive
                  ? 'border-app-brand/40 bg-app-tint text-app-brand'
                  : 'border-app-line bg-app-base text-app-subtle hover:bg-app-recessed hover:text-app-default',
              )
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}

export function AdminLayout() {
  const texts = useAppTexts()
  const { isSdxAdmin, role, hasPerm } = useAdmin()

  const sdxItems: AdminNavItem[] = [
    { path: '/admin', label: texts.sdx.adminTabs.dashboard, end: true, visible: isSdxAdmin },
    { path: '/admin/users', label: texts.sdx.adminTabs.users, visible: isSdxAdmin && hasPerm('user.read') },
    { path: '/admin/cards', label: texts.sdx.adminTabs.cards, visible: isSdxAdmin && hasPerm('user.read') },
    {
      path: '/admin/sessions',
      label: texts.sdx.adminTabs.sessions,
      visible: isSdxAdmin && (hasPerm('session.kick') || hasPerm('keychip.edit') || hasPerm('system.read')),
    },
    { path: '/admin/arcades', label: texts.sdx.adminTabs.arcades, visible: isSdxAdmin && hasPerm('arcade.read') },
    {
      path: '/admin/moderation',
      label: texts.sdx.adminTabs.moderation,
      visible: isSdxAdmin && hasPerm('moderation.review'),
    },
    { path: '/admin/roles', label: texts.sdx.adminTabs.roles, visible: isSdxAdmin && hasPerm('role.grant') },
    { path: '/admin/audit', label: texts.sdx.adminTabs.audit, visible: isSdxAdmin && hasPerm('audit.read') },
  ]

  const legacyAllowed = !isSdxAdmin || hasPerm('game.config')
  const legacyItems: AdminNavItem[] = [
    { path: '/admin', label: texts.admin.tabs.overview, end: true, visible: !isSdxAdmin },
    { path: '/admin/users', label: texts.admin.tabs.users, visible: !isSdxAdmin },
    { path: '/admin/login-bonus', label: texts.admin.tabs.loginBonus, visible: legacyAllowed },
    { path: '/admin/unlock-challenge', label: texts.admin.tabs.unlock, visible: legacyAllowed },
    { path: '/admin/download-order', label: texts.admin.tabs.downloadOrder, visible: legacyAllowed },
    { path: '/admin/config-reload', label: texts.admin.tabs.configReload, visible: legacyAllowed },
    { path: '/admin/ongeki-ranking', label: texts.admin.tabs.ongekiRanking, visible: legacyAllowed },
    { path: '/admin/chusan-ranking', label: texts.admin.tabs.chusanRanking, visible: legacyAllowed },
    { path: '/admin/allnet-title-tls', label: texts.admin.tabs.allnetTitleTls, visible: legacyAllowed },
    { path: '/admin/ongeki-events', label: texts.admin.tabs.ongekiEvents, visible: legacyAllowed },
  ]

  return (
    <div>
      <PageHeader
        title={texts.nav.admin}
        crumbs={[
          { label: texts.nav.home, href: '/home' },
          { label: texts.nav.admin, href: '/admin' },
        ]}
        actions={
          role ? (
            <Badge tone="accent" dot>
              <ShieldCheck className="mr-1 size-3" weight="bold" />
              {texts.sdx.adminOps.roleLabel}: {role}
            </Badge>
          ) : null
        }
      />

      <div className="border-app-line bg-app-recessed/50 mb-6 flex flex-col gap-2.5 rounded-xl border p-3">
        {isSdxAdmin ? <AdminNavBar title={texts.sdx.nav.adminOpsGroup} items={sdxItems} /> : null}
        {legacyAllowed ? <AdminNavBar title={texts.sdx.nav.adminLegacyGroup} items={legacyItems} /> : null}
      </div>

      <Outlet />
    </div>
  )
}
