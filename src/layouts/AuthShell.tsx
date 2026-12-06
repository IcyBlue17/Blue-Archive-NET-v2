import { Link, Outlet } from 'react-router-dom'
import { Disc3, Languages, Monitor, Moon, Sun } from 'lucide-react'
import { siteConfig } from '@/lib/config'
import { useTheme } from '@/lib/theme'
import { useI18n } from '@/lib/i18n'

export function AuthShell() {
  const { theme, cycleTheme } = useTheme()
  const { locale, toggleLocale } = useI18n()
  const ThemeIcon = theme === 'light' ? Sun : theme === 'dark' ? Moon : Monitor

  return (
    <div className="min-h-screen bg-bg text-fg flex flex-col">
      <header className="flex h-12 items-center justify-between px-4 sm:px-6 border-b border-border bg-surface">
        <Link to="/" className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent text-accent-fg">
            <Disc3 className="h-3.5 w-3.5" />
          </span>
          <span className="text-sm font-semibold tracking-tight">
            {siteConfig.app?.name || 'Blue Archive NET'}
          </span>
        </Link>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggleLocale}
            className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-fg-muted hover:bg-surface-subtle hover:text-fg cursor-pointer"
          >
            <Languages className="h-3.5 w-3.5" />
            <span className="uppercase">{locale}</span>
          </button>
          <button
            type="button"
            onClick={cycleTheme}
            aria-label="Toggle theme"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-fg-muted hover:bg-surface-subtle hover:text-fg cursor-pointer"
          >
            <ThemeIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-lg border border-border bg-surface p-6 shadow-sm">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
