import { Link } from 'react-router-dom'
import { useAppTexts } from '@/content/texts'
import { BuildInfoFooter } from '@/components/layout/buildinfo'
import { Button, Text } from '@/components/ui'

export function PageNotFound() {
  const texts = useAppTexts()
  return (
    <div className="bg-app-surface flex min-h-dvh flex-col">
      <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
        <div className="text-app-strong font-mono text-5xl font-semibold tracking-tight tabular-nums">
          404
        </div>
        <Text tone="subtle" className="text-sm">
          {texts.notFound.title}
        </Text>
        <Link to="/home">
          <Button variant="primary">{texts.notFound.backHome}</Button>
        </Link>
      </main>
      <BuildInfoFooter className="mx-auto w-full max-w-4xl px-6 pb-6" />
    </div>
  )
}
