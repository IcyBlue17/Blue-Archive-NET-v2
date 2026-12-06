import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Disc3 } from 'lucide-react'
import { siteConfig } from '@/lib/config'
import { cn } from '@/lib/cn'

const APP_NAME = siteConfig.app?.name || 'Blue Archive NET'

/** Site mark + name. Uses `app.markPath` / `app.logoPath` / `app.favicon` from site.config.json. */
export function Brand({ onClick, className, compact }: { onClick?: () => void; className?: string; compact?: boolean }) {
  const logo = siteConfig.app?.logoPath?.trim()
  const mark = siteConfig.app?.markPath?.trim() || siteConfig.app?.favicon?.trim()
  const [logoBroken, setLogoBroken] = useState(false)
  const [markBroken, setMarkBroken] = useState(false)

  return (
    <Link to="/" onClick={onClick} className={cn('flex items-center gap-2 min-w-0', className)} aria-label={APP_NAME}>
      {logo && !logoBroken && !compact ? (
        <img
          src={logo}
          alt={APP_NAME}
          onError={() => setLogoBroken(true)}
          className="h-6 w-auto max-w-[160px] object-contain"
        />
      ) : (
        <>
          {mark && !markBroken ? (
            <img
              src={mark}
              alt=""
              onError={() => setMarkBroken(true)}
              className="h-6 w-6 rounded-md object-cover shrink-0"
            />
          ) : (
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent text-accent-fg shrink-0">
              <Disc3 className="h-3.5 w-3.5" />
            </span>
          )}
          <span className="text-sm font-semibold tracking-tight text-fg truncate">
            {compact ? siteConfig.app?.shortName || APP_NAME : APP_NAME}
          </span>
        </>
      )}
    </Link>
  )
}
