import { Switch as ArkSwitch } from '@ark-ui/react/switch'
import { cn } from '@/components/ui/cn'

export type SwitchProps = {
  checked?: boolean
  defaultChecked?: boolean
  onChange?: (checked: boolean) => void
  onCheckedChange?: (checked: boolean) => void
  disabled?: boolean
  size?: 'sm' | 'md'
  className?: string
  'aria-label'?: string
}

export function Switch({
  checked,
  defaultChecked,
  onChange,
  onCheckedChange,
  disabled = false,
  size = 'md',
  className,
  'aria-label': ariaLabel,
}: SwitchProps) {
  const isSm = size === 'sm'
  return (
    <ArkSwitch.Root
      checked={checked}
      defaultChecked={defaultChecked}
      disabled={disabled}
      aria-label={ariaLabel}
      onCheckedChange={(details) => {
        onChange?.(details.checked)
        onCheckedChange?.(details.checked)
      }}
      className={cn(
        'inline-flex shrink-0 cursor-pointer items-center select-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50',
        className,
      )}
    >
      <ArkSwitch.HiddenInput />
      <ArkSwitch.Control
        className={cn(
          'bg-app-border data-[state=checked]:bg-app-brand relative inline-flex shrink-0 items-center rounded-full p-0.5 transition-colors duration-150',
          isSm ? 'h-4 w-7' : 'h-5 w-9',
        )}
      >
        <ArkSwitch.Thumb
          className={cn(
            'block rounded-full bg-white shadow-xs transition-transform duration-150',
            isSm
              ? 'size-3 data-[state=checked]:translate-x-3'
              : 'size-4 data-[state=checked]:translate-x-4',
          )}
        />
      </ArkSwitch.Control>
    </ArkSwitch.Root>
  )
}
