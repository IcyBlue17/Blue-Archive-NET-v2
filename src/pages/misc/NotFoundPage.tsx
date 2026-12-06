import { Link, useLocation } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { useI18n } from '@/lib/i18n'
import { Button, EmptyState } from '@/components/ui'

export function NotFoundPage() {
  const { bi, t } = useI18n()
  const { pathname } = useLocation()
  return (
    <div className="py-16">
      <h1 className="sr-only">404</h1>
      <EmptyState
        icon={<Compass className="h-7 w-7" />}
        title={bi('页面不存在', 'Page not found')}
        description={bi(
          `没有找到 ${pathname}。链接可能已失效，或者地址输错了。`,
          `Nothing lives at ${pathname}. The link may be outdated or mistyped.`,
          `${pathname} は見つかりませんでした。リンクが古いか、アドレスが間違っている可能性があります。`,
        )}
        action={
          <div className="flex items-center gap-2">
            <Link to="/">
              <Button variant="primary" size="sm">
                {bi('回到首页', 'Go home')}
              </Button>
            </Link>
            <Link to="/rankings">
              <Button variant="ghost" size="sm">
                {t('nav.rankings')}
              </Button>
            </Link>
          </div>
        }
      />
    </div>
  )
}
