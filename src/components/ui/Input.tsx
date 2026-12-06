import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react'
import { cn } from '@/components/ui/cn'

export type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'size' | 'prefix'> & {
  size?: 'sm' | 'md' | 'lg'
  invalid?: boolean
  prefix?: ReactNode
  suffix?: ReactNode
  wrapperClassName?: string
}

const INPUT_SIZE: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'h-8 text-xs px-2.5',
  md: 'h-9 text-sm px-3',
  lg: 'h-10 text-sm px-3.5',
}

export function Input({
  size = 'md',
  invalid = false,
  prefix,
  suffix,
  className,
  wrapperClassName,
  disabled,
  ...rest
}: InputProps) {
  const borderClass = invalid
    ? 'border-app-danger focus-within:ring-app-danger/30'
    : 'border-app-border focus-within:border-app-brand focus-within:ring-app-brand/25'

  if (prefix || suffix) {
    return (
      <div
        className={cn(
          'bg-app-base text-app-default flex items-center gap-2 rounded-lg border transition-colors duration-150 focus-within:ring-2',
          INPUT_SIZE[size],
          borderClass,
          disabled && 'bg-app-recessed cursor-not-allowed opacity-60',
          wrapperClassName,
        )}
      >
        {prefix ? <span className="text-app-muted flex shrink-0 items-center">{prefix}</span> : null}
        <input
          disabled={disabled}
          className={cn(
            'placeholder:text-app-muted min-w-0 flex-1 bg-transparent text-inherit outline-none disabled:cursor-not-allowed',
            className,
          )}
          {...rest}
        />
        {suffix ? <span className="text-app-muted flex shrink-0 items-center">{suffix}</span> : null}
      </div>
    )
  }

  return (
    <input
      disabled={disabled}
      className={cn(
        'bg-app-base text-app-default placeholder:text-app-muted w-full rounded-lg border transition-colors duration-150 outline-none focus:ring-2',
        INPUT_SIZE[size],
        invalid
          ? 'border-app-danger focus:ring-app-danger/30'
          : 'border-app-border focus:border-app-brand focus:ring-app-brand/25',
        disabled && 'bg-app-recessed cursor-not-allowed opacity-60',
        className,
      )}
      {...rest}
    />
  )
}

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  invalid?: boolean
}

export function Textarea({ invalid = false, className, disabled, ...rest }: TextareaProps) {
  return (
    <textarea
      disabled={disabled}
      className={cn(
        'bg-app-base text-app-default placeholder:text-app-muted w-full rounded-lg border px-3 py-2 text-sm transition-colors duration-150 outline-none focus:ring-2',
        invalid
          ? 'border-app-danger focus:ring-app-danger/30'
          : 'border-app-border focus:border-app-brand focus:ring-app-brand/25',
        disabled && 'bg-app-recessed cursor-not-allowed opacity-60',
        className,
      )}
      {...rest}
    />
  )
}

export type NumberInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange' | 'size'> & {
  size?: 'sm' | 'md' | 'lg'
  value?: number | null
  onValueChange?: (value: number | null) => void
  invalid?: boolean
}

export function NumberInput({
  value,
  onValueChange,
  min,
  max,
  step = 1,
  className,
  size = 'md',
  ...rest
}: NumberInputProps) {
  return (
    <Input
      type="number"
      size={size}
      min={min}
      max={max}
      step={step}
      value={value ?? ''}
      className={cn('font-mono tabular-nums', className)}
      onChange={(e) => {
        const raw = e.target.value
        if (raw.trim() === '') {
          onValueChange?.(null)
          return
        }
        const n = Number(raw)
        if (!Number.isFinite(n)) return
        let clamped = n
        if (typeof min === 'number' && clamped < min) clamped = min
        if (typeof max === 'number' && clamped > max) clamped = max
        onValueChange?.(clamped)
      }}
      {...rest}
    />
  )
}
