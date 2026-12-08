import { useEffect, useRef, useState, type ReactNode } from 'react'
import { RouteBoundary } from '@/components/ErrorBoundary'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeftRight,
  ChevronRight,
  Building2,
  CreditCard,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  RotateCcw,
  Settings,
  Shield,
  Trophy,
  X,
} from 'lucide-react'
import { cn } from '@/lib/cn'
import { GAMES, IS_MOCK_DEMO, isGameId, type GameId } from '@/lib/config'
import { NO_SAVE_SECTIONS, gameSectionPath, getGameSections, parseGameSection } from '@/lib/gameSections'
import { useI18n } from '@/lib/i18n'
import { useAuth } from '@/lib/auth'
import { useStaggerReveal } from '@/lib/motion'
import { useModalLayer, usePresence, useScrollLock } from '@/lib/overlay'
import { ScrollManager } from '@/components/ScrollManager'
import { preloadOn } from '@/lib/lazy'
import { useUserGames } from '@/lib/useUserGames'
import { usePageTitle } from '@/lib/usePageTitle'
import { getMockBridge } from '@/mock/bridge'
import { PlayerAvatar } from '@/components/Avatar'
import { GameIcon } from '@/components/GameIcon'
import { Brand } from '@/components/Brand'
import { LanguageSelect, ThemeToggle } from '@/components/HeaderControls'
import { toast } from '@/components/ui'

/** The admin console has its own nested boundary, so its sub-pages share one key here. */
function adminScopedKey(pathname: string) {
  return pathname === '/admin' || pathname.startsWith('/admin/') ? '/admin' : pathname
}

interface NavItem {
  to: string
  label: string
  icon?: ReactNode
  end?: boolean
  /** Rendered dimmed, e.g. a game the user has no save for. */
  muted?: boolean
  hint?: string
}

function SidebarLink({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      {...preloadOn(item.to)}
      title={item.hint}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors',
          isActive
            ? 'bg-surface-subtle text-fg'
            : 'text-fg-muted hover:bg-surface-subtle/60 hover:text-fg',
          item.muted && !item.end && 'opacity-55',
        )
      }
    >
      <span className="flex items-center justify-center text-fg-subtle shrink-0">
        {item.icon}
      </span>
      <span className="truncate">{item.label}</span>
      {item.hint && item.muted ? (
        <span className="ml-auto shrink-0 text-[10px] font-normal text-fg-subtle">{item.hint}</span>
      ) : null}
    </NavLink>
  )
}

function SidebarSection({ title, items, onNavigate }: { title?: string; items: NavItem[]; onNavigate?: () => void }) {
  return (
    <div data-nav-section className="space-y-0.5">
      {title ? (
        <div className="px-2.5 pb-1 pt-3 text-[11px] font-medium uppercase tracking-wider text-fg-subtle">
          {title}
        </div>
      ) : null}
      {items.map((item) => (
        <SidebarLink key={item.to} item={item} onNavigate={onNavigate} />
      ))}
    </div>
  )
}

interface GameNavItem extends NavItem {
  game: GameId
}

/** Game as a first-level entry with its own expandable second-level menu. */
function GameNavGroup({
  item,
  open,
  onToggle,
  activeSection,
  onNavigate,
}: {
  item: GameNavItem
  open: boolean
  onToggle: () => void
  activeSection: string | null
  onNavigate?: () => void
}) {
  const { bi } = useI18n()
  const sections = getGameSections(item.game, bi).filter(
    (s) => !item.muted || NO_SAVE_SECTIONS.includes(s.id),
  )
  const isActiveGame = activeSection !== null
  const subId = `nav-game-${item.game}`
  return (
    <div>
      <div
        className={cn(
          'group flex items-center rounded-md transition-colors',
          isActiveGame ? 'bg-surface-subtle text-fg' : 'text-fg-muted hover:bg-surface-subtle/60 hover:text-fg',
        )}
      >
        <Link
          to={item.to}
          {...preloadOn(item.to)}
          onClick={() => {
            if (!open) onToggle()
            onNavigate?.()
          }}
          title={item.hint}
          className={cn(
            'flex min-w-0 flex-1 items-center gap-2.5 px-2.5 py-1.5 text-[13px] font-medium',
            item.muted && 'opacity-55',
          )}
        >
          <span className="flex items-center justify-center shrink-0">{item.icon}</span>
          <span className="truncate">{item.label}</span>
          {item.hint && item.muted ? (
            <span className="ml-auto shrink-0 text-[10px] font-normal text-fg-subtle">{item.hint}</span>
          ) : null}
        </Link>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={subId}
          aria-label={open ? bi(`收起 ${item.label}`, `Collapse ${item.label}`) : bi(`展开 ${item.label}`, `Expand ${item.label}`)}
          className="mr-1 rounded p-1 text-fg-subtle hover:text-fg cursor-pointer"
        >
          <ChevronRight className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-90')} />
        </button>
      </div>
      <div
        className={cn(
          'grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none',
          open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
        )}
        inert={!open}
      >
        <div id={subId} className="min-h-0 overflow-hidden">
        <div className="ml-[18px] mt-0.5 mb-1 space-y-0.5 border-l border-border pl-2">
          {sections.map((sec) => (
            <Link
              key={sec.id}
              to={gameSectionPath(item.game, sec.id)}
              {...preloadOn(gameSectionPath(item.game, sec.id))}
              onClick={onNavigate}
              aria-current={activeSection === sec.id ? 'page' : undefined}
              className={cn(
                'flex items-center gap-2 rounded-md px-2 py-1 text-[12.5px] transition-colors',
                activeSection === sec.id
                  ? 'bg-surface-subtle font-medium text-fg'
                  : 'text-fg-muted hover:bg-surface-subtle/60 hover:text-fg',
              )}
            >
              <span className="flex items-center justify-center shrink-0 text-fg-subtle">{sec.icon}</span>
              <span className="truncate">{sec.label}</span>
            </Link>
          ))}
        </div>
        </div>
      </div>
    </div>
  )
}

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const sidebarRef = useRef<HTMLElement>(null)
  const drawerRef = useRef<HTMLElement>(null)
  const { t, bi } = useI18n()
  const { user, isAuthenticated, isAdmin, logout } = useAuth()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const location = useLocation()
  const userGames = useUserGames()

  // Which game page (and section) is open, so its submenu starts expanded.
  const pathParts = location.pathname.split('/')
  const currentGame: GameId | null = pathParts[1] === 'games' && isGameId(pathParts[2]) ? pathParts[2] : null
  const currentSection = currentGame ? (parseGameSection(pathParts[3]) ?? 'overview') : null
  const [expanded, setExpanded] = useState<Partial<Record<GameId, boolean>>>({})
  const isExpanded = (g: GameId) => expanded[g] ?? g === currentGame
  const toggleGame = (g: GameId) => setExpanded((prev) => ({ ...prev, [g]: !isExpanded(g) }))
  usePageTitle()

  useStaggerReveal(sidebarRef, '[data-nav-section]', [])

  const drawer = usePresence(mobileOpen, 180)
  useScrollLock(mobileOpen)
  useModalLayer(mobileOpen, drawerRef, () => setMobileOpen(false))
  // Back / Forward (or any navigation not started from the menu) closes it too.
  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  const mainNav: NavItem[] = [
    { to: '/', label: t('nav.overview'), icon: <LayoutDashboard className="h-3.5 w-3.5" />, end: true },
    { to: '/rankings', label: t('nav.rankings'), icon: <Trophy className="h-3.5 w-3.5" /> },
  ]

  // Played games first (most recent first), unplayed ones dimmed at the bottom.
  const played = userGames.played
  const knowsSaves = isAuthenticated && userGames.isSuccess
  const gameNav: GameNavItem[] = [...GAMES]
    .sort((a, b) => {
      const ia = played.indexOf(a.id)
      const ib = played.indexOf(b.id)
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)
    })
    .map((g) => {
      const noSave = knowsSaves && !played.includes(g.id)
      return {
        game: g.id,
        to: `/games/${g.id}`,
        label: g.name,
        icon: <GameIcon game={g.id} size={18} />,
        muted: noSave,
        hint: noSave ? bi('未游玩', 'No save') : undefined,
      }
    })

  const accountNav: NavItem[] = [
    { to: '/cards', label: t('nav.cards'), icon: <CreditCard className="h-3.5 w-3.5" /> },
    { to: '/arcades', label: t('nav.arcades'), icon: <Building2 className="h-3.5 w-3.5" /> },
    { to: '/setup', label: t('nav.setup'), icon: <KeyRound className="h-3.5 w-3.5" /> },
    { to: '/transfer', label: t('nav.transfer'), icon: <ArrowLeftRight className="h-3.5 w-3.5" /> },
    { to: '/settings', label: t('nav.settings'), icon: <Settings className="h-3.5 w-3.5" /> },
  ]

  // Admin sub-pages live in the admin layout's own tab bar; one sidebar entry is enough.
  const adminNav: NavItem[] = [
    { to: '/admin', label: t('nav.admin'), icon: <Shield className="h-3.5 w-3.5" /> },
  ]

  const handleResetDemo = () => {
    getMockBridge()?.reset()
    void qc.invalidateQueries()
    toast.success(t('common.demoResetDone'))
  }

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const sidebarContent = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col">
      <div className="flex h-12 items-center justify-between px-3 border-b border-border shrink-0">
        <Brand onClick={onNavigate} />
        {onNavigate ? (
          <button
            type="button"
            onClick={onNavigate}
            aria-label={bi('关闭菜单', 'Close menu')}
            className="rounded-md p-1 text-fg-subtle hover:bg-surface-subtle hover:text-fg lg:hidden cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <nav aria-label={bi('主导航', 'Main navigation')} className="flex-1 overflow-y-auto px-2 py-2.5 space-y-1">
        <SidebarSection items={mainNav} onNavigate={onNavigate} />
        <div data-nav-section className="space-y-0.5">
          <div className="px-2.5 pb-1 pt-3 text-[11px] font-medium uppercase tracking-wider text-fg-subtle">
            {t('nav.games')}
          </div>
          {gameNav.map((item) => (
            <GameNavGroup
              key={item.game}
              item={item}
              open={isExpanded(item.game)}
              onToggle={() => toggleGame(item.game)}
              activeSection={item.game === currentGame ? currentSection : null}
              onNavigate={onNavigate}
            />
          ))}
        </div>
        <SidebarSection title={t('nav.account')} items={accountNav} onNavigate={onNavigate} />
        {isAdmin ? (
          <SidebarSection items={adminNav} onNavigate={onNavigate} />
        ) : null}
      </nav>
    </div>
  )

  return (
    <div className="min-h-screen bg-bg text-fg flex">
      <ScrollManager />
      <a href="#main" className="skip-link">
        {bi('跳到主要内容', 'Skip to content')}
      </a>
      {/* Desktop Sidebar */}
      <aside
        ref={sidebarRef}
        className="hidden lg:flex lg:w-56 lg:flex-col lg:fixed lg:inset-y-0 border-r border-border bg-surface z-30"
      >
        {sidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {drawer.mounted ? (
        <div
          data-state={drawer.closing ? 'closed' : 'open'}
          className={cn(
            'anim-overlay fixed inset-0 z-50 flex lg:hidden bg-black/50 backdrop-blur-[2px]',
            drawer.closing && 'pointer-events-none',
          )}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false)
          }}
        >
          <aside
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label={bi('导航菜单', 'Navigation menu')}
            tabIndex={-1}
            data-state={drawer.closing ? 'closed' : 'open'}
            className="anim-drawer w-72 max-w-[85vw] bg-surface border-r border-border h-full shadow-2xl outline-none"
          >
            {sidebarContent(() => setMobileOpen(false))}
          </aside>
        </div>
      ) : null}

      {/* Main Column */}
      <div className="flex flex-1 flex-col lg:pl-56 min-w-0">
        <header className="sticky top-0 z-20 flex h-12 items-center justify-between gap-3 border-b border-border bg-surface/85 backdrop-blur-sm px-4 sm:px-6">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label={bi('打开菜单', 'Open menu')}
              aria-expanded={mobileOpen}
              className="rounded-md p-1.5 text-fg-muted hover:bg-surface-subtle hover:text-fg lg:hidden cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <Brand compact className="lg:hidden" />

            {IS_MOCK_DEMO ? (
              <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-subtle px-2.5 py-0.5 text-xs">
                <span className="h-1.5 w-1.5 rounded-full bg-success" />
                <span className="hidden font-medium text-fg whitespace-nowrap sm:inline">{t('common.demoMode')}</span>
                <button
                  type="button"
                  onClick={handleResetDemo}
                  title={t('common.demoReset')}
                  className="ml-0.5 rounded p-0.5 text-fg-subtle hover:text-fg transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5">
            <LanguageSelect />
            <ThemeToggle />

            {isAuthenticated && user ? (
              <div className="ml-1 flex items-center gap-1 pl-2 border-l border-border">
                <Link
                  to={`/u/${encodeURIComponent(user.username)}`}
                  {...preloadOn(`/u/${encodeURIComponent(user.username)}`)}
                  aria-label={`${t('nav.profile')}: ${user.displayName}`}
                  className="inline-flex h-8 items-center gap-2 rounded-md px-2 text-xs font-medium text-fg hover:bg-surface-subtle transition-colors"
                >
                  <PlayerAvatar
                    name={user.displayName || user.username}
                    username={user.username}
                    profilePicture={user.profilePicture}
                    size="xs"
                  />
                  <span className="hidden sm:inline max-w-[120px] truncate">{user.displayName}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  title={t('auth.signOut')}
                  aria-label={t('auth.signOut')}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-fg-muted hover:bg-surface-subtle hover:text-danger transition-colors cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="ml-1 inline-flex h-8 items-center rounded-md bg-accent px-3 text-xs font-medium text-accent-fg hover:bg-accent-hover transition-colors"
              >
                {t('auth.signIn')}
              </Link>
            )}
          </div>
        </header>

        <main id="main" tabIndex={-1} className="flex-1 w-full outline-none max-w-7xl mx-auto px-3 sm:px-5 py-4">
          <RouteBoundary pageKey={adminScopedKey}>
            <Outlet />
          </RouteBoundary>
        </main>
      </div>
    </div>
  )
}
