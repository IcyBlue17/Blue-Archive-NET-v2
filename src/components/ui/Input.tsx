import { forwardRef, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  leadingIcon?: ReactNode
  error?: boolean
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, leadingIcon, error, ...props },
  ref,
) {
  if (leadingIcon) {
    return (
      <div className="relative flex items-center">
        <span className="pointer-events-none absolute left-2.5 text-fg-subtle flex items-center">
          {leadingIcon}
        </span>
        <input
          ref={ref}
          className={cn(
            'h-9 w-full rounded-md border bg-surface pl-8 pr-3 text-sm text-fg placeholder:text-fg-subtle transition-colors',
            'focus:outline-none focus:border-fg/50 focus:ring-2 focus:ring-fg/10',
            'disabled:opacity-50 disabled:bg-surface-subtle',
            error ? 'border-danger focus:border-danger' : 'border-border',
            className,
          )}
          {...props}
        />
      </div>
    )
  }

  return (
    <input
      ref={ref}
      className={cn(
        'h-9 w-full rounded-md border bg-surface px-3 text-sm text-fg placeholder:text-fg-subtle transition-colors',
        'focus:outline-none focus:border-fg/50 focus:ring-2 focus:ring-fg/10',
        'disabled:opacity-50 disabled:bg-surface-subtle',
        error ? 'border-danger focus:border-danger' : 'border-border',
        className,
      )}
      {...props}
    />
  )
})

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { className, error, ...props },
  ref,
) {
  return (
    <textarea
      ref={ref}
      className={cn(
        'min-h-[84px] w-full rounded-md border bg-surface px-3 py-2 text-sm text-fg placeholder:text-fg-subtle transition-colors resize-y',
        'focus:outline-none focus:border-fg/50 focus:ring-2 focus:ring-fg/10',
        'disabled:opacity-50 disabled:bg-surface-subtle',
        error ? 'border-danger focus:border-danger' : 'border-border',
        className,
      )}
      {...props}
    />
  )
})

export interface FieldProps {
  label: string
  htmlFor?: string
  error?: string
  hint?: string
  required?: boolean
  className?: string
  children: ReactNode
}

export function Field({ label, htmlFor, error, hint, required, className, children }: FieldProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={htmlFor} className="block text-xs font-medium text-fg-muted">
        {label}
        {required ? <span className="text-danger ml-0.5">*</span> : null}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-xs text-danger">{error}</p>
      ) : hint ? (
        <p className="text-xs text-fg-subtle">{hint}</p>
      ) : null}
    </div>
  )
}

/** Inline error banner for form-level failures (shown next to the form, not as a toast). */
export function FormAlert({ children, className }: { children?: ReactNode; className?: string }) {
  if (!children) return null
  return (
    <div
      role="alert"
      className={cn('rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger', className)}
    >
      {children}
    </div>
  )
}
