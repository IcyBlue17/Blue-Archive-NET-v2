import type { HTMLAttributes } from 'react'
import { cn } from '@/components/ui/cn'

export type TextProps = HTMLAttributes<HTMLSpanElement> & {
  tone?: 'default' | 'subtle' | 'muted' | 'strong' | 'brand' | 'danger' | 'success' | 'warning'
  mono?: boolean
}

const TONE_CLASS: Record<NonNullable<TextProps['tone']>, string> = {
  default: 'text-app-default',
  subtle: 'text-app-subtle',
  muted: 'text-app-muted',
  strong: 'text-app-strong font-medium',
  brand: 'text-app-brand',
  danger: 'text-app-danger',
  success: 'text-app-success',
  warning: 'text-app-warning',
}

export function Text({ tone = 'default', mono = false, className, children, ...rest }: TextProps) {
  return (
    <span
      className={cn(TONE_CLASS[tone], mono && 'font-mono tabular-nums', className)}
      {...rest}
    >
      {children}
    </span>
  )
}
