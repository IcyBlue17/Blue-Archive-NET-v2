import { ExternalLink, MessageCircle, Send, Users } from 'lucide-react'
import { siteConfig } from '@/lib/config'
import { cn } from '@/lib/cn'

/** Links from `community` in site.config.json; renders nothing when none are set. */
export function CommunityLinks({ className }: { className?: string }) {
  const c = siteConfig.community ?? { discord: '', telegram: '', qq: '', github: '' }
  const items = [
    { key: 'discord', label: 'Discord', href: c.discord, icon: <MessageCircle className="h-3.5 w-3.5" /> },
    { key: 'telegram', label: 'Telegram', href: c.telegram, icon: <Send className="h-3.5 w-3.5" /> },
    { key: 'qq', label: 'QQ', href: c.qq, icon: <Users className="h-3.5 w-3.5" /> },
    { key: 'github', label: 'GitHub', href: c.github, icon: <ExternalLink className="h-3.5 w-3.5" /> },
  ].filter((i) => i.href?.trim())
  if (items.length === 0) return null
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      {items.map((i) => {
        // QQ groups are usually a number, not a URL.
        const isUrl = /^https?:\/\//i.test(i.href)
        const cls =
          'inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-fg-muted transition-colors hover:border-border-strong hover:text-fg'
        return isUrl ? (
          <a key={i.key} href={i.href} target="_blank" rel="noreferrer noopener" className={cls}>
            {i.icon}
            {i.label}
          </a>
        ) : (
          <span key={i.key} className={cls}>
            {i.icon}
            {i.label} {i.href}
          </span>
        )
      })}
    </div>
  )
}
