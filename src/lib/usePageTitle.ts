import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { GAME_MAP, isGameId, siteConfig } from '@/lib/config'
import { useI18n } from '@/lib/i18n'

const APP = siteConfig.app?.title || siteConfig.app?.name || 'Blue Archive NET'

/** Sets `document.title` from the current route, e.g. "maimai DX - Blue Archive NET". */
export function usePageTitle() {
  const { pathname } = useLocation()
  const { t, bi, locale } = useI18n()

  useEffect(() => {
    const seg = pathname.split('/').filter(Boolean).map((s) => decodeURIComponent(s))
    let page: string
    const [a, b] = seg
    if (!a) page = t('nav.overview')
    else if (a === 'games' && isGameId(b)) page = GAME_MAP[b].name
    else if ((a === 'ranking' || a === 'rankings')) page = isGameId(b) ? `${t('nav.rankings')} - ${GAME_MAP[b].name}` : t('nav.rankings')
    else if (a === 'u' && b) page = `@${b}`
    else if (a === 'admin') page = b ? `${t(`admin.${b}`, b)} - ${t('nav.admin')}` : t('nav.admin')
    else {
      const map: Record<string, string> = {
        cards: t('nav.cards'),
        arcades: t('nav.arcades'),
        setup: t('nav.setup'),
        transfer: t('nav.transfer'),
        settings: t('nav.settings'),
        login: t('auth.signIn'),
        register: t('auth.signUp'),
        'reset-password': t('auth.resetPassword'),
        'change-password': bi('修改密码', 'Change password'),
        'confirm-email': t('auth.confirmEmail'),
        'verify-email': t('auth.confirmEmail'),
        collectibles: bi('收藏品', 'Collectibles'),
        favorites: bi('收藏夹', 'Favorites'),
        friends: bi('Rivals', 'Rivals'),
        team: bi('团队', 'Team'),
        circle: bi('社团', 'Circle'),
        pictures: bi('纪念照片', 'Photos'),
        'on9-story': bi('章节进度', 'Story'),
        rank: bi('友人对战', 'Friend Battle'),
      }
      page = map[a] ?? bi('页面不存在', 'Page not found')
    }
    document.title = page ? `${page} - ${APP}` : APP
  }, [pathname, t, bi, locale])
}
