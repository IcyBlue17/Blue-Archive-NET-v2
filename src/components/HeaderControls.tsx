import { Languages, Monitor, Moon, Sun } from 'lucide-react'
import { useTheme } from '@/lib/theme'
import { LOCALES, useI18n, type Locale } from '@/lib/i18n'

/** Language dropdown: shows every language at once instead of a blind zh → en → ja cycle. */
export function LanguageSelect() {
  const { locale, setLocale, bi } = useI18n()
  return (
    <label className="relative inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-fg-muted hover:bg-surface-subtle hover:text-fg transition-colors cursor-pointer focus-within:ring-2 focus-within:ring-accent/40">
      <Languages className="h-3.5 w-3.5" aria-hidden />
      <span>{LOCALES.find((l) => l.id === locale)?.short ?? locale}</span>
      <select
        value={locale}
        onChange={(e) => setLocale(e.target.value as Locale)}
        aria-label={bi('界面语言', 'Language', '表示言語')}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      >
        {LOCALES.map((l) => (
          <option key={l.id} value={l.id}>
            {l.label}
          </option>
        ))}
      </select>
    </label>
  )
}

export function ThemeToggle() {
  const { theme, cycleTheme } = useTheme()
  const { bi } = useI18n()
  const ThemeIcon = theme === 'light' ? Sun : theme === 'dark' ? Moon : Monitor
  const name =
    theme === 'light' ? bi('浅色', 'Light', 'ライト') : theme === 'dark' ? bi('深色', 'Dark', 'ダーク') : bi('跟随系统', 'System', 'システム')
  const label = `${bi('主题', 'Theme', 'テーマ')}: ${name}`
  return (
    <button
      type="button"
      onClick={cycleTheme}
      title={label}
      aria-label={label}
      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-fg-muted hover:bg-surface-subtle hover:text-fg transition-colors cursor-pointer"
    >
      <ThemeIcon className="h-3.5 w-3.5" />
    </button>
  )
}
