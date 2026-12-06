import { useMemo } from 'react'
import { toast } from 'sonner'

export type ToastVariant = 'success' | 'error' | 'info' | 'warning'

export type ToastInput = {
  title: string
  description?: string
  variant?: ToastVariant
}

export function useToast() {
  return useMemo(
    () => ({
      add({ title, description, variant = 'info' }: ToastInput) {
        const opts = {
          description,
          duration: variant === 'error' ? 6000 : 3200,
        }
        if (variant === 'success') toast.success(title, opts)
        else if (variant === 'error') toast.error(title, opts)
        else if (variant === 'warning') toast.warning(title, opts)
        else toast.info(title, opts)
      },
    }),
    [],
  )
}
