import { Toaster as SonnerToaster } from 'sonner'
import { useEffect, useState } from 'react'
import { useTheme } from '@/lib/theme'

function useIsNarrow() {
  const [narrow, setNarrow] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 640px)').matches : false,
  )
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 640px)')
    const on = (e: MediaQueryListEvent) => setNarrow(e.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return narrow
}

export function Toaster() {
  const { resolved } = useTheme()
  const narrow = useIsNarrow()
  return (
    <SonnerToaster
      theme={resolved}
      position={narrow ? 'top-center' : 'bottom-right'}
      visibleToasts={3}
      richColors
      closeButton
      toastOptions={{
        className: 'font-sans text-xs border border-border',
      }}
    />
  )
}
