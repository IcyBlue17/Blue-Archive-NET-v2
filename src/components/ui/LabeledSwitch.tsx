import type { ReactNode } from 'react'
import { Switch, type SwitchProps } from '@/components/ui/Switch'
import { cn } from '@/components/ui/cn'

export function LabeledSwitch({
  label,
  className,
  ...rest
}: SwitchProps & {
  label: ReactNode
}) {
  return (
    <label className={cn('inline-flex cursor-pointer items-center gap-2 text-sm text-app-default', className)}>
      <Switch {...rest} />
      <span>{label}</span>
    </label>
  )
}
