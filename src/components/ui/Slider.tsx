import { Slider as ArkSlider } from '@ark-ui/react/slider'
import { cn } from '@/components/ui/cn'

export type SliderProps = {
  min?: number
  max?: number
  step?: number
  value?: number
  defaultValue?: number
  onChange?: (value: number) => void
  onChangeComplete?: (value: number) => void
  disabled?: boolean
  className?: string
  'aria-label'?: string
}

export function Slider({
  min = 0,
  max = 100,
  step = 1,
  value,
  defaultValue,
  onChange,
  onChangeComplete,
  disabled = false,
  className,
  'aria-label': ariaLabel,
}: SliderProps) {
  return (
    <ArkSlider.Root
      min={min}
      max={max}
      step={step}
      value={value !== undefined ? [value] : undefined}
      defaultValue={defaultValue !== undefined ? [defaultValue] : undefined}
      disabled={disabled}
      onValueChange={(details) => {
        const next = details.value[0]
        if (next !== undefined) onChange?.(next)
      }}
      onValueChangeEnd={(details) => {
        const next = details.value[0]
        if (next !== undefined) onChangeComplete?.(next)
      }}
      className={cn('w-full select-none data-[disabled]:opacity-50', className)}
    >
      <ArkSlider.Control className="relative flex h-5 cursor-pointer items-center">
        <ArkSlider.Track className="bg-app-fill relative h-1.5 w-full overflow-hidden rounded-full">
          <ArkSlider.Range className="bg-app-brand h-full rounded-full" />
        </ArkSlider.Track>
        <ArkSlider.Thumb
          index={0}
          aria-label={ariaLabel}
          className="border-app-brand bg-app-base focus-visible:ring-app-brand/40 size-4 rounded-full border-2 shadow-xs transition-transform outline-none hover:scale-110 focus-visible:ring-2"
        >
          <ArkSlider.HiddenInput />
        </ArkSlider.Thumb>
      </ArkSlider.Control>
    </ArkSlider.Root>
  )
}
