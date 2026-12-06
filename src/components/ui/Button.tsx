import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/components/ui/cn'
import { Spinner } from '@/components/ui/Spinner'

const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-1.5 font-medium whitespace-nowrap',
    'rounded-lg border transition-all duration-150 select-none cursor-pointer',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-brand/40 focus-visible:ring-offset-1 focus-visible:ring-offset-app-base',
    'disabled:pointer-events-none disabled:opacity-50 active:scale-[0.985]',
  ].join(' '),
  {
    variants: {
      variant: {
        primary:
          'border-app-brand bg-app-brand text-app-brand-fg shadow-xs hover:bg-app-brand-hover hover:border-app-brand-hover',
        secondary:
          'border-app-line bg-app-recessed text-app-default hover:bg-app-fill hover:border-app-border',
        outline:
          'border-app-border bg-app-base text-app-default shadow-2xs hover:bg-app-recessed',
        ghost:
          'border-transparent bg-transparent text-app-subtle hover:bg-app-fill hover:text-app-default',
        danger:
          'border-app-danger bg-app-danger text-white shadow-xs hover:opacity-90',
        'danger-outline':
          'border-app-danger/40 bg-app-danger-tint text-app-danger hover:bg-app-danger hover:text-white hover:border-app-danger',
      },
      size: {
        xs: 'h-7 px-2.5 text-xs',
        sm: 'h-8 px-3 text-xs',
        md: 'h-9 px-3.5 text-sm',
        lg: 'h-10 px-4 text-sm',
      },
      block: {
        true: 'w-full',
        false: '',
      },
    },
    defaultVariants: {
      variant: 'outline',
      size: 'md',
      block: false,
    },
  },
)

export type ButtonVariant = NonNullable<VariantProps<typeof buttonVariants>['variant']>
export type ButtonSize = NonNullable<VariantProps<typeof buttonVariants>['size']>

type BaseProps = {
  variant?: ButtonVariant
  size?: ButtonSize
  block?: boolean
  danger?: boolean
  loading?: boolean
  icon?: ReactNode
  className?: string
  children?: ReactNode
}

export type ButtonProps = BaseProps &
  (
    | ({ href: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof BaseProps | 'href'>)
    | ({ href?: undefined } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof BaseProps>)
  )

export function Button(props: ButtonProps) {
  const {
    variant,
    size = 'md',
    block = false,
    danger = false,
    loading = false,
    icon,
    className,
    children,
    ...rest
  } = props

  const resolvedVariant: ButtonVariant = danger
    ? variant === 'primary'
      ? 'danger'
      : 'danger-outline'
    : variant ?? 'outline'

  const classes = cn(buttonVariants({ variant: resolvedVariant, size, block }), className)

  if ('href' in props && props.href !== undefined) {
    const { href, ...anchorProps } = rest as AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }
    return (
      <a href={href} className={classes} {...anchorProps}>
        {loading ? <Spinner size="xs" /> : icon}
        {children}
      </a>
    )
  }

  const { type = 'button', disabled, ...btnProps } = rest as ButtonHTMLAttributes<HTMLButtonElement>
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={classes}
      {...btnProps}
    >
      {loading ? <Spinner size="xs" /> : icon}
      {children}
    </button>
  )
}
