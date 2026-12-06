import { useState } from 'react'
import { Check, Copy } from '@phosphor-icons/react'
import { cn } from '@/components/ui/cn'
import { useI18n } from '@/lib/i18n'

export function ClipboardField({ text, className }: { text: string; className?: string }) {
  const { locale } = useI18n()
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div
      className={cn(
        'bg-app-recessed border-app-line flex items-center justify-between gap-2 rounded-lg border px-3 py-2 font-mono text-sm tabular-nums',
        className,
      )}
    >
      <span className="min-w-0 flex-1 break-all select-all">{text}</span>
      <button
        type="button"
        onClick={() => void copy()}
        title={locale === 'en' ? 'Copy' : '复制'}
        className="border-app-line bg-app-base text-app-subtle hover:text-app-strong inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-xs font-sans transition-colors"
      >
        {copied ? (
          <>
            <Check className="text-app-success size-3.5" weight="bold" />
            <span className="text-app-success">{locale === 'en' ? 'Copied' : '已复制'}</span>
          </>
        ) : (
          <>
            <Copy className="size-3.5" />
            <span>{locale === 'en' ? 'Copy' : '复制'}</span>
          </>
        )}
      </button>
    </div>
  )
}
