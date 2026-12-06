import { useMemo, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowsLeftRight,
  BookOpen,
  Buildings,
  Cards,
  CaretLeft,
  CaretRight,
  GearSix,
  Heart,
  House,
  IdentificationCard,
  Images,
  Lifebuoy,
  List,
  Moon,
  MusicNotes,
  Scroll,
  ShieldStar,
  SignOut,
  Sparkle,
  Sun,
  Translate,
  Trophy,
  UsersThree,
} from '@phosphor-icons/react'
import { BrandImage } from '@/components/common/BrandImage'
import { DashboardMainScroll } from '@/components/layout/DashboardMainScroll'
import { Badge, Button, Drawer, SkeletonBox, Tooltip, cn } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { useAdmin } from '@/hooks/useAdmin'
import { useI18n } from '@/lib/i18n'
import { useTheme } from '@/lib/theme'
import { useAppTexts } from '@/content/texts'
import { APP_NAME } from '@/lib/config'

type NavEntry = {
  key: string
  icon: typeof House
  label: string
  match: (pathname: string) => boolean
  adminOnly?: boolean
  badge?: string
}

type NavGroup = {
  id: string
  label: string
  entries: NavEntry[]
}

const exact = (p: string) => (path: string) => path === p
const prefix = (p: string) => (path: string) => path.startsWith(p)

function useNavGroups(): NavGroup[] {
  const texts = useAppTexts()
  const { isAdmin, role } = useAdmin()

  return useMemo(() => {
    const groups: NavGroup[] = [
      {
        id: 'basic',
        label: texts.nav.groups.basic,
        entries: [
          { key: '/home', icon: House, label: texts.nav.home, match: exact('/home') },
          { key: '/cards', icon: Cards, label: texts.nav.cards, match: prefix('/cards') },
          { key: '/arcades', icon: Buildings, label: texts.sdx.nav.arcades, match: prefix('/arcades') },
          { key: '/games/chu3', icon: Trophy, label: texts.layout.games, match: prefix('/games') },
          { key: '/ranking/chu3', icon: Trophy, label: texts.nav.ranking, match: prefix('/ranking') },
          { key: '/setup', icon: BookOpen, label: texts.nav.setup, match: exact('/setup') },
          { key: '/transfer', icon: ArrowsLeftRight, label: texts.nav.transfer, match: exact('/transfer') },
          { key: '/support', icon: Lifebuoy, label: texts.nav.support, match: exact('/support') },
          { key: '/settings/profile', icon: GearSix, label: texts.nav.settings, match: prefix('/settings') },
          {
            key: '/admin',
            icon: ShieldStar,
            label: texts.nav.admin,
            match: prefix('/admin'),
            adminOnly: true,
            badge: role ?? undefined,
          },
        ],
      },
      {
        id: 'maimai',
        label: texts.nav.groups.maimai,
        entries: [
          { key: '/pictures', icon: Images, label: texts.nav.pictures, match: exact('/pictures') },
          {
            key: '/collectibles/mai2',
            icon: IdentificationCard,
            label: texts.nav.mai2Collectibles,
            match: exact('/collectibles/mai2'),
          },
          { key: '/circle/mai2', icon: ShieldStar, label: texts.nav.mai2Circle, match: prefix('/circle') },
          { key: '/rank/mai2', icon: Trophy, label: texts.nav.mai2Rank, match: exact('/rank/mai2') },
          { key: '/friends/mai2', icon: UsersThree, label: texts.nav.mai2Friends, match: exact('/friends/mai2') },
          { key: '/games/mai2/songs', icon: MusicNotes, label: texts.nav.mai2Music, match: exact('/games/mai2/songs') },
        ],
      },
      {
        id: 'chunithm',
        label: texts.nav.groups.chunithm,
        entries: [
          { key: '/collectibles', icon: Sparkle, label: texts.nav.collectibles, match: exact('/collectibles') },
          { key: '/favorites', icon: Heart, label: texts.nav.chu3Favorites, match: exact('/favorites') },
          { key: '/team', icon: ShieldStar, label: texts.nav.team, match: prefix('/team') },
          { key: '/friends', icon: UsersThree, label: texts.nav.friends, match: exact('/friends') },
        ],
      },
      {
        id: 'ongeki',
        label: texts.nav.groups.ongeki,
        entries: [
          {
            key: '/collectibles/ongeki',
            icon: IdentificationCard,
            label: texts.nav.on9Collectibles,
            match: exact('/collectibles/ongeki'),
          },
          { key: '/on9-story', icon: Scroll, label: texts.nav.on9Story, match: exact('/on9-story') },
          { key: '/friends/ongeki', icon: UsersThree, label: texts.nav.on9Friends, match: exact('/friends/ongeki') },
        ],
      },
    ]

    return groups
      .map((g) => ({ ...g, entries: g.entries.filter((e) => !e.adminOnly || isAdmin) }))
      .filter((g) => g.entries.length > 0)
  }, [texts, isAdmin, role])
}

function selectedKey(groups: NavGroup[], pathname: string): string | null {
  const all = groups.flatMap((g) => g.entries)
  const hit = all.find((e) => e.key === pathname) ?? all.find((e) => e.match(pathname))
  return hit ? hit.key : null
}

function SidebarNavList({
  groups,
  activeKey,
  collapsed,
  onNavigate,
}: {
  groups: NavGroup[]
  activeKey: string | null
  collapsed: boolean
  onNavigate: (path: string) => void
}) {
  return (
    <nav className="space-y-5 px-2.5 py-3">
      {groups.map((group) => (
        <div key={group.id}>
          {!collapsed ? (
            <div className="text-app-muted mb-1.5 px-2.5 text-[11px] font-semibold tracking-wider uppercase">
              {group.label}
            </div>
          ) : (
            <div className="border-app-line mx-2 my-2 border-t" />
          )}
          <div className="space-y-0.5">
            {group.entries.map((entry) => {
              const active = activeKey === entry.key
              const Icon = entry.icon
              const itemButton = (
                <button
                  key={entry.key}
                  type="button"
                  onClick={() => onNavigate(entry.key)}
                  className={cn(
                    'flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[13px] font-medium transition-colors duration-150',
                    collapsed && 'justify-center px-2',
                    active
                      ? 'bg-app-tint text-app-brand'
                      : 'text-app-subtle hover:bg-app-fill hover:text-app-default',
                  )}
                >
                  <Icon
                    className={cn('size-4 shrink-0', active ? 'text-app-brand' : 'text-app-muted')}
                    weight={active ? 'fill' : 'duotone'}
                    aria-hidden
                  />
                  {!collapsed ? (
                    <>
                      <span className="min-w-0 flex-1 truncate">{entry.label}</span>
                      {entry.badge ? (
                        <Badge tone="accent" className="px-1.5 py-0 text-[10px]">
                          {entry.badge}
                        </Badge>
                      ) : null}
                    </>
                  ) : null}
                </button>
              )

              return collapsed ? (
                <Tooltip key={entry.key} content={entry.label}>
                  {itemButton}
                </Tooltip>
              ) : (
                itemButton
              )
            })}
          </div>
        </div>
      ))}
    </nav>
  )
}

export function DashboardLayout() {
  const nav = useNavigate()
  const loc = useLocation()
  const texts = useAppTexts()
  const { locale, setLocale } = useI18n()
  const { theme, toggle } = useTheme()
  const { user, logout, loading } = useAuth()
  const [collapsed, setCollapsed] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)

  const groups = useNavGroups()
  const activeKey = selectedKey(groups, loc.pathname)

  function handleNavigate(path: string) {
    nav(path)
    setDrawerOpen(false)
  }

  const brandBlock = (isCollapsed: boolean) => (
    <Link
      to="/home"
      className={cn(
        'border-app-line flex h-14 shrink-0 items-center gap-2.5 border-b px-3.5 transition-colors hover:bg-app-recessed/60',
        isCollapsed && 'justify-center px-2',
      )}
    >
      <BrandImage kind="mark" />
      {!isCollapsed ? (
        <span className="text-app-strong truncate text-sm font-semibold tracking-tight">{APP_NAME}</span>
      ) : null}
    </Link>
  )

  const userFooter = (isCollapsed: boolean, showCollapseBtn: boolean) => (
    <div className="border-app-line shrink-0 border-t p-2.5">
      {isCollapsed ? (
        <div className="flex flex-col items-center gap-1.5">
          {showCollapseBtn ? (
            <Button
              size="xs"
              variant="ghost"
              aria-label={texts.layout.openMenu}
              onClick={() => setCollapsed(false)}
              icon={<CaretRight className="size-4" weight="bold" />}
            />
          ) : null}
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 px-1">
            {loading && !user ? (
              <SkeletonBox className="h-4 w-24 rounded-md" />
            ) : (
              <Link
                to="/settings/profile"
                className="text-app-default hover:text-app-brand min-w-0 flex-1 truncate text-xs font-medium"
              >
                {user?.displayName || user?.username || '—'}
              </Link>
            )}
            {showCollapseBtn ? (
              <button
                type="button"
                aria-label={texts.layout.collapseMenu}
                onClick={() => setCollapsed(true)}
                className="text-app-muted hover:bg-app-fill hover:text-app-default flex size-6 cursor-pointer items-center justify-center rounded-md transition-colors"
              >
                <CaretLeft className="size-3.5" weight="bold" />
              </button>
            ) : null}
          </div>
          <div className="flex items-center gap-1">
            <Button
              size="xs"
              variant="ghost"
              onClick={() => setLocale(locale === 'zh' ? 'en' : 'zh')}
              icon={<Translate className="size-3.5" />}
            >
              {locale === 'zh' ? 'EN' : '中文'}
            </Button>
            <Button
              size="xs"
              variant="ghost"
              aria-label={texts.layout.darkMode}
              onClick={toggle}
              icon={theme === 'dark' ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
            />
            <Button
              size="xs"
              variant="ghost"
              danger
              className="ml-auto"
              onClick={logout}
              icon={<SignOut className="size-3.5" />}
            >
              {texts.nav.logout}
            </Button>
          </div>
        </div>
      )}
    </div>
  )

  return (
    <div className="bg-app-surface flex h-dvh w-full overflow-hidden">
      {/* Desktop Rail Sidebar */}
      <aside
        className={cn(
          'border-app-line bg-app-base hidden h-dvh shrink-0 flex-col border-r transition-[width] duration-200 md:flex',
          collapsed ? 'w-16' : 'w-[236px]',
        )}
      >
        {brandBlock(collapsed)}
        <div className="min-h-0 flex-1 overflow-y-auto">
          <SidebarNavList
            groups={groups}
            activeKey={activeKey}
            collapsed={collapsed}
            onNavigate={handleNavigate}
          />
        </div>
        {userFooter(collapsed, true)}
      </aside>

      {/* Mobile Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        side="left"
        widthClassName="w-72"
      >
        {brandBlock(false)}
        <div className="min-h-0 flex-1 overflow-y-auto">
          <SidebarNavList
            groups={groups}
            activeKey={activeKey}
            collapsed={false}
            onNavigate={handleNavigate}
          />
        </div>
        {userFooter(false, false)}
      </Drawer>

      {/* Main Content Area */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className="border-app-line bg-app-base/90 flex h-14 shrink-0 items-center justify-between gap-3 border-b px-4 backdrop-blur-sm md:hidden">
          <div className="flex min-w-0 items-center gap-2.5">
            <Button
              size="sm"
              variant="ghost"
              aria-label={texts.layout.openMenu}
              onClick={() => setDrawerOpen(true)}
              icon={<List className="size-4" weight="bold" />}
            />
            <BrandImage kind="mark" />
            <span className="text-app-strong truncate text-sm font-semibold">{APP_NAME}</span>
          </div>
          <div className="flex items-center gap-1">
            <Button
              size="xs"
              variant="ghost"
              onClick={() => setLocale(locale === 'zh' ? 'en' : 'zh')}
              icon={<Translate className="size-3.5" />}
            />
            <Button
              size="xs"
              variant="ghost"
              onClick={toggle}
              icon={theme === 'dark' ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
            />
          </div>
        </header>

        <DashboardMainScroll>
          <Outlet />
        </DashboardMainScroll>
      </div>
    </div>
  )
}
