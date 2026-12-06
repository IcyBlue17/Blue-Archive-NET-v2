import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import gsap from 'gsap'
import {
  Activity,
  ArrowLeftRight,
  Building2,
  CreditCard,
  Disc3,
  FileClock,
  Gamepad2,
  KeyRound,
  Languages,
  LayoutDashboard,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Radio,
  RotateCcw,
  Settings,
  Shield,
  ShieldAlert,
  Sparkles,
  Sun,
  Trophy,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import { cn } from '@/lib/cn'
import { GAMES, IS_MOCK_DEMO, siteConfig } from '@/lib/config'
import { useTheme } from '@/lib/theme'
import { useI18n } from '@/lib/i18n'
import { useAuth } from '@/lib/auth'
import { useStaggerReveal } from '@/lib/motion'
import { resetMockState } from '@/mock/state'
import { GameIcon } from '@/components/GameIcon'
import { toast } from '@/components/ui'

interface NavItem {
  to: string
  label: string
  icon?: ReactNode
  end?: boolean
}

function SidebarLink({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors',
          isActive
            ? 'bg-surface-subtle text-fg'
            : 'text-fg-muted hover:bg-surface-subtle/60 hover:text-fg',
        )
      }
    >
      <span className="flex items-center justify-center text-fg-subtle shrink-0">
        {item.icon}
      </span>
      <span className="truncate">{item.label}</span>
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

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const sidebarRef = useRef<HTMLElement>(null)
  const drawerRef = useRef<HTMLElement>(null)
  const { theme, cycleTheme } = useTheme()
  const { locale, toggleLocale, t } = useI18n()
  const { user, isAuthenticated, isAdmin, logout } = useAuth()
  const qc = useQueryClient()
  const navigate = useNavigate()

  useStaggerReveal(sidebarRef, '[data-nav-section]', [])

  useLayoutEffect(() => {
    if (!mobileOpen) return
    const el = drawerRef.current
    if (!el) return
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return
    }
    const ctx = gsap.context(() => {
      gsap.from(el, {
        x: -24,
        opacity: 0,
        duration: 0.24,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      })
    }, drawerRef)
    return () => ctx.revert()
  }, [mobileOpen])

  const mainNav: NavItem[] = [
    { to: '/', label: t('nav.overview'), icon: <LayoutDashboard className="h-3.5 w-3.5" />, end: true },
    { to: '/rankings', label: t('nav.rankings'), icon: <Trophy className="h-3.5 w-3.5" /> },
  ]

  const gameNav: NavItem[] = GAMES.map((g) => ({
    to: `/games/${g.id}`,
    label: g.name,
    icon: <GameIcon game={g.id} size={18} />,
  }))

  const accountNav: NavItem[] = [
    { to: '/cards', label: t('nav.cards'), icon: <CreditCard className="h-3.5 w-3.5" /> },
    { to: '/arcades', label: t('nav.arcades'), icon: <Building2 className="h-3.5 w-3.5" /> },
    { to: '/setup', label: locale === 'zh' ? '接入配置' : 'Setup', icon: <KeyRound className="h-3.5 w-3.5" /> },
    { to: '/transfer', label: t('nav.transfer'), icon: <ArrowLeftRight className="h-3.5 w-3.5" /> },
    { to: '/settings', label: t('nav.settings'), icon: <Settings className="h-3.5 w-3.5" /> },
  ]

  const adminNav: NavItem[] = [
    { to: '/admin', label: t('admin.dashboard'), icon: <Activity className="h-3.5 w-3.5" />, end: true },
    { to: '/admin/users', label: t('admin.users'), icon: <Users className="h-3.5 w-3.5" /> },
    { to: '/admin/cards', label: t('admin.cards'), icon: <CreditCard className="h-3.5 w-3.5" /> },
    { to: '/admin/sessions', label: t('admin.sessions'), icon: <Radio className="h-3.5 w-3.5" /> },
    { to: '/admin/keychips', label: t('admin.keychips'), icon: <KeyRound className="h-3.5 w-3.5" /> },
    { to: '/admin/arcades', label: t('admin.arcades'), icon: <Building2 className="h-3.5 w-3.5" /> },
    { to: '/admin/moderation', label: t('admin.moderation'), icon: <ShieldAlert className="h-3.5 w-3.5" /> },
    { to: '/admin/audit', label: t('admin.audit'), icon: <FileClock className="h-3.5 w-3.5" /> },
    { to: '/admin/roles', label: t('admin.roles'), icon: <UserCheck className="h-3.5 w-3.5" /> },
    { to: '/admin/allnet', label: t('admin.allnet'), icon: <Shield className="h-3.5 w-3.5" /> },
    { to: '/admin/chusan', label: t('admin.chusan'), icon: <Gamepad2 className="h-3.5 w-3.5" /> },
    { to: '/admin/ongeki', label: t('admin.ongeki'), icon: <Sparkles className="h-3.5 w-3.5" /> },
  ]

  const handleResetDemo = () => {
    resetMockState()
    void qc.invalidateQueries()
    toast.success(t('common.demoResetDone'))
  }

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const ThemeIcon = theme === 'light' ? Sun : theme === 'dark' ? Moon : Monitor

  const sidebarContent = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col">
      <div className="flex h-12 items-center justify-between px-3 border-b border-border shrink-0">
        <Link to="/" onClick={onNavigate} className="flex items-center gap-2 min-w-0">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent text-accent-fg shrink-0">
            <Disc3 className="h-3.5 w-3.5" />
          </span>
          <span className="text-sm font-semibold tracking-tight text-fg truncate">
            {siteConfig.app?.name || 'Blue Archive NET'}
          </span>
        </Link>
        {onNavigate ? (
          <button
            type="button"
            onClick={onNavigate}
            aria-label="Close menu"
            className="rounded-md p-1 text-fg-subtle hover:bg-surface-subtle hover:text-fg lg:hidden cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-2.5 space-y-1">
        <SidebarSection items={mainNav} onNavigate={onNavigate} />
        <SidebarSection title={t('nav.games')} items={gameNav} onNavigate={onNavigate} />
        <SidebarSection title={t('nav.account')} items={accountNav} onNavigate={onNavigate} />
        {isAdmin ? (
          <SidebarSection title={t('nav.admin')} items={adminNav} onNavigate={onNavigate} />
        ) : null}
      </nav>
    </div>
  )

  return (
    <div className="min-h-screen bg-bg text-fg flex">
      {/* Desktop Sidebar */}
      <aside
        ref={sidebarRef}
        className="hidden lg:flex lg:w-56 lg:flex-col lg:fixed lg:inset-y-0 border-r border-border bg-surface z-30"
      >
        {sidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-black/50 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false)
          }}
        >
          <aside
            ref={drawerRef}
            className="w-64 max-w-[80vw] bg-surface border-r border-border h-full"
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
              aria-label="Open menu"
              className="rounded-md p-1.5 text-fg-muted hover:bg-surface-subtle hover:text-fg lg:hidden cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>

            {IS_MOCK_DEMO ? (
              <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-subtle px-2.5 py-0.5 text-xs">
                <span className="h-1.5 w-1.5 rounded-full bg-success" />
                <span className="font-medium text-fg">{t('common.demoMode')}</span>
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
            <button
              type="button"
              onClick={toggleLocale}
              title="Language"
              className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-fg-muted hover:bg-surface-subtle hover:text-fg transition-colors cursor-pointer"
            >
              <Languages className="h-3.5 w-3.5" />
              <span className="uppercase">{locale}</span>
            </button>

            <button
              type="button"
              onClick={cycleTheme}
              title={`Theme: ${theme}`}
              aria-label="Toggle theme"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-fg-muted hover:bg-surface-subtle hover:text-fg transition-colors cursor-pointer"
            >
              <ThemeIcon className="h-3.5 w-3.5" />
            </button>

            {isAuthenticated && user ? (
              <div className="ml-1 flex items-center gap-1 pl-2 border-l border-border">
                <Link
                  to={`/u/${encodeURIComponent(user.username)}`}
                  className="inline-flex h-8 items-center gap-2 rounded-md px-2 text-xs font-medium text-fg hover:bg-surface-subtle transition-colors"
                >
                  {user.profilePicture ? (
                    <img
                      src={user.profilePicture}
                      alt={user.displayName}
                      className="h-5 w-5 rounded-full object-cover border border-border"
                    />
                  ) : (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-surface-subtle text-[10px] font-semibold uppercase">
                      {user.displayName.slice(0, 2)}
                    </span>
                  )}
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

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
