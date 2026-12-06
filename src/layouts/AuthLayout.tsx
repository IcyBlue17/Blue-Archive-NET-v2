import { Outlet } from 'react-router-dom'
import { Moon, Sun, Translate } from '@phosphor-icons/react'
import { BrandImage } from '@/components/common/BrandImage'
import { BuildInfoFooter } from '@/components/layout/buildinfo'
import { Button } from '@/components/ui/Button'
import { useI18n } from '@/lib/i18n'
import { useTheme } from '@/lib/theme'
import { APP_NAME } from '@/lib/config'

export function AuthLayout() {
  const { locale, setLocale } = useI18n()
  const { theme, toggle } = useTheme()

  return (
    <div className="bg-app-surface flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2">
          <BrandImage kind="mark" />
          <span className="text-app-strong text-sm font-semibold tracking-tight">{APP_NAME}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            size="xs"
            variant="ghost"
            icon={<Translate className="size-3.5" />}
            onClick={() => setLocale(locale === 'zh' ? 'en' : 'zh')}
          >
            {locale === 'zh' ? 'EN' : '中文'}
          </Button>
          <Button
            size="xs"
            variant="ghost"
            aria-label="Toggle theme"
            onClick={toggle}
            icon={theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
          />
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6">
        <div className="w-full max-w-md space-y-6">
          <div className="flex flex-col items-center gap-2 text-center">
            <BrandImage kind="logo" className="h-12 w-auto" />
          </div>
          <Outlet />
        </div>
      </main>
      <BuildInfoFooter className="px-6 pb-6" />
    </div>
  )
}
