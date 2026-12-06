import type { ReactNode } from 'react'
import { BuildInfoFooter } from '@/components/layout/buildinfo'

export function DashboardMainScroll({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <main className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-4 py-5 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-[1440px]">{children}</div>
        <BuildInfoFooter className="mx-auto mt-8 max-w-[1440px] pt-4 pb-2" />
      </main>
    </div>
  )
}
