import { ArrowSquareOut } from '@phosphor-icons/react'
import { Button, PageHeader, SectionCard, Text } from '@/components/ui'
import { DISCORD_INVITE, GITHUB_REPOSITORY, QQ_INVITE, TELEGRAM_INVITE } from '@/lib/config'
import { useAppTexts } from '@/content/texts'

export function SupportPage() {
  const texts = useAppTexts()
  const links = [
    { label: 'Discord', href: DISCORD_INVITE },
    { label: 'Telegram', href: TELEGRAM_INVITE },
    { label: 'QQ', href: QQ_INVITE },
    { label: 'GitHub', href: GITHUB_REPOSITORY },
  ].filter((x) => Boolean(x.href))

  return (
    <div className="space-y-6">
      <PageHeader title={texts.nav.support} crumbs={[{ label: texts.nav.home, href: '/home' }]} />
      <SectionCard title={texts.support.community}>
        {links.length === 0 ? (
          <Text tone="subtle" className="text-sm">
            {texts.support.noLinks}
          </Text>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {links.map((item) => (
              <Button
                key={item.label}
                block
                href={item.href}
                target="_blank"
                rel="noreferrer"
                icon={<ArrowSquareOut className="size-4" />}
              >
                {item.label}
              </Button>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  )
}
