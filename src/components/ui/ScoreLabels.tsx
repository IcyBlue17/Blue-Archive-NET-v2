import type { ReactNode } from 'react'
import { cn } from '@/components/ui/cn'

const RAINBOW = 'linear-gradient(90deg, #f43f5e, #f59e0b, #22c55e, #38bdf8, #a855f7)'

const DIFF_BG: Record<number, string> = {
  0: '#16a34a',
  1: '#f59e0b',
  2: '#e11d48',
  3: '#9333ea',
  4: '#27272a',
  10: RAINBOW,
}

const ON9_DIFF_BG: Record<number, string> = { ...DIFF_BG, 4: '#4c1d95' }

const MAI2_DIFF_BG: Record<number, string> = {
  0: '#16a34a',
  1: '#d97706',
  2: '#dc2626',
  3: '#7c3aed',
  4: '#db2777',
  5: RAINBOW,
}

export function DifficultyBadge({
  level,
  game = 'chu3',
  children,
}: {
  level: number
  game?: 'chu3' | 'ongeki' | 'mai2'
  children: ReactNode
}) {
  const bg = (game === 'ongeki' ? ON9_DIFF_BG : game === 'mai2' ? MAI2_DIFF_BG : DIFF_BG)[level] ?? '#64748b'
  return (
    <span
      className="inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] leading-tight font-semibold whitespace-nowrap text-white"
      style={{ background: bg }}
    >
      {children}
    </span>
  )
}

function rankToneClass(rank: string): string {
  const r = rank.trim().toUpperCase()
  if (r.startsWith('SSS')) return 'text-amber-600 dark:text-amber-400'
  if (r.startsWith('S')) return 'text-sky-600 dark:text-sky-400'
  return 'text-zinc-600 dark:text-zinc-300'
}

export function RankText({ rank, className = '' }: { rank: string; className?: string }) {
  if (!rank || rank === '—') return <span className={className}>{rank || '—'}</span>
  return (
    <span className={cn('font-semibold font-mono tabular-nums', rankToneClass(rank), className)}>
      {rank}
    </span>
  )
}
