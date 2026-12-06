import type { CardSummary, CardSummaryGame, GameName } from '@/lib/types'
import { cardSummaryKeyToGame, formatDisplayRating } from '@/lib/gameRatingDisplay'
import { gameTitle } from '@/lib/gameTitles'
import type { AppTexts } from '@/content/texts'
import { formatDateTimeMaybe } from '@/lib/format'
import { Badge, type BadgeTone } from '@/components/ui'

const SUMMARY_KEYS: (keyof CardSummary)[] = ['chu3', 'mai2', 'ongeki', 'wacca', 'diva']

function gameTone(key: keyof CardSummary): BadgeTone {
  if (key === 'chu3') return 'chu3'
  if (key === 'mai2') return 'mai2'
  if (key === 'ongeki') return 'ongeki'
  if (key === 'wacca') return 'wacca'
  return 'neutral'
}

export function CardSummaryGrid({
  summary,
  locale,
  texts,
  itemClassName = 'border-app-line bg-app-base rounded-xl border px-4 py-3.5 transition-colors hover:bg-app-recessed/50',
  nameClassName = 'text-app-default mt-2.5 text-sm font-medium',
  detailClassName = 'text-app-subtle mt-1 text-xs',
  ratingLabel,
  lastLoginLabel,
}: {
  summary: CardSummary
  locale: 'zh' | 'en'
  texts: AppTexts
  itemClassName?: string
  nameClassName?: string
  detailClassName?: string
  ratingLabel: string
  lastLoginLabel: string
}) {
  return (
    <>
      {SUMMARY_KEYS.map((key) => {
        const row = summary[key] as CardSummaryGame | null | undefined
        if (!row) return null
        const title = gameTitle(key as GameName, locale)
        const g = cardSummaryKeyToGame(key)
        const ratingStr =
          g != null
            ? formatDisplayRating(row.rating, g)
            : Number.isFinite(row.rating)
              ? String(Math.round(row.rating))
              : '—'
        return (
          <div key={String(key)} className={itemClassName}>
            <div className="flex items-center justify-between gap-2">
              <Badge tone={gameTone(key)} dot>
                {title}
              </Badge>
              <span className="text-app-strong font-mono text-sm font-semibold tabular-nums">
                {ratingStr}
              </span>
            </div>
            <div className={nameClassName}>
              <span className="text-app-muted mr-1.5 text-xs font-normal">
                {texts.homePage.inGameName}
              </span>
              {row.name || '—'}
            </div>
            <div className={detailClassName}>
              {ratingLabel}: <span className="font-mono tabular-nums">{ratingStr}</span>
            </div>
            <div className={detailClassName}>
              {lastLoginLabel}:{' '}
              <span className="font-mono tabular-nums">
                {formatDateTimeMaybe(row.lastLogin, locale)}
              </span>
            </div>
          </div>
        )
      })}
    </>
  )
}
