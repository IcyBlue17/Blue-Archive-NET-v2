import { Suspense } from 'react'
import { PageSkeleton } from '@/components/ui'
import { Outlet } from 'react-router-dom'
import { Brand } from '@/components/Brand'
import { LanguageSelect, ThemeToggle } from '@/components/HeaderControls'
import { usePageTitle } from '@/lib/usePageTitle'

export function AuthShell() {
  usePageTitle()
  return (
    <div className="min-h-screen bg-bg text-fg flex flex-col">
      <header className="flex h-12 items-center justify-between px-4 sm:px-6 border-b border-border bg-surface">
        <Brand />
        <div className="flex items-center gap-1">
          <LanguageSelect />
          <ThemeToggle />
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-lg border border-border bg-surface p-6 shadow-sm">
          <Suspense fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </div>
      </main>
    </div>
  )
}
