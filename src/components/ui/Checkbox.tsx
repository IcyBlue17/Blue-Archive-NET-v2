import type { ReactNode } from 'react'
import { Checkbox as ArkCheckbox } from '@ark-ui/react/checkbox'
import { Check, Minus } from '@phosphor-icons/react'
import { cn } from '@/components/ui/cn'

export type CheckboxProps = {
  checked?: boolean | 'indeterminate'
  defaultChecked?: boolean
  onChange?: (checked: boolean) => void
  onCheckedChange?: (checked: boolean) => void
  disabled?: boolean
  children?: ReactNode
  label?: ReactNode
  className?: string
  'aria-label'?: string
}

export function Checkbox({
  checked,
  defaultChecked,
  onChange,
  onCheckedChange,
  disabled = false,
  children,
  label,
  className,
  'aria-label': ariaLabel,
}: CheckboxProps) {
  const text = children ?? label
  return (
    <ArkCheckbox.Root
      checked={checked}
      defaultChecked={defaultChecked}
      disabled={disabled}
      aria-label={ariaLabel}
      onCheckedChange={(details) => {
        const next = details.checked === true
        onChange?.(next)
        onCheckedChange?.(next)
      }}
      className={cn(
        'inline-flex cursor-pointer items-center gap-2 text-sm text-app-default select-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50',
        className,
      )}
    >
      <ArkCheckbox.HiddenInput />
      <ArkCheckbox.Control className="border-app-border bg-app-base data-[state=checked]:border-app-brand data-[state=checked]:bg-app-brand data-[state=indeterminate]:border-app-brand data-[state=indeterminate]:bg-app-brand flex size-4 shrink-0 items-center justify-center rounded-[5px] border text-white transition-colors duration-150 dark:data-[state=checked]:text-zinc-950">
        <ArkCheckbox.Indicator>
          <Check className="size-3" weight="bold" />
        </ArkCheckbox.Indicator>
        <ArkCheckbox.Indicator indeterminate>
          <Minus className="size-3" weight="bold" />
        </ArkCheckbox.Indicator>
      </ArkCheckbox.Control>
      {text ? <ArkCheckbox.Label className="leading-snug">{text}</ArkCheckbox.Label> : null}
    </ArkCheckbox.Root>
  )
}
