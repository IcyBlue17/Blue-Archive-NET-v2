import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { siteConfig } from './config'
import { setErrorLocale } from './errors'
import { JA_BY_EN } from './i18n.ja'

export type Locale = 'zh' | 'en' | 'ja'

export const LOCALES: { id: Locale; label: string; short: string }[] = [
  { id: 'zh', label: '简体中文', short: '中' },
  { id: 'en', label: 'English', short: 'EN' },
  { id: 'ja', label: '日本語', short: '日' },
]

const STORAGE_KEY = 'banet-lang'

const MESSAGES: Record<Locale, Record<string, string>> = {
  zh: {
    // Navigation
    'nav.overview': '概览',
    'nav.games': '游戏',
    'nav.account': '账户',
    'nav.admin': '管理',
    'nav.cards': '卡片与桥接',
    'nav.arcades': '机厅',
    'nav.transfer': '数据迁移',
    'nav.settings': '设置',
    'nav.rankings': '排行榜',
    'nav.profile': '个人主页',
    'nav.setup': '接入配置',
    // Admin nav
    'admin.dashboard': '总览',
    'admin.users': '用户',
    'admin.cards': '卡片',
    'admin.sessions': '会话',
    'admin.keychips': 'Keychip',
    'admin.arcades': '机厅与策略',
    'admin.moderation': '审核',
    'admin.audit': '审计日志',
    'admin.roles': '角色权限',
    'admin.allnet': 'ALL.Net',
    'admin.chusan': 'CHUNITHM',
    'admin.ongeki': 'O.N.G.E.K.I.',
    // Game sub-nav
    'game.summary': '概览',
    'game.recent': '最近游玩',
    'game.music': '乐曲成绩',
    'game.ranking': '排行榜',
    'game.rivals': 'Rivals',
    'game.social': '团队 / 社团',
    'game.collection': '收藏与进度',
    'game.options': '游戏选项',
    // Auth
    'auth.signIn': '登录',
    'auth.signUp': '注册',
    'auth.signOut': '退出',
    'auth.resetPassword': '重置密码',
    'auth.confirmEmail': '验证邮箱',
    'auth.email': '邮箱',
    'auth.emailOrUsername': '邮箱或用户名',
    'auth.username': '用户名',
    'auth.password': '密码',
    'auth.passkey': '通行密钥登录',
    'auth.forgotPassword': '忘记密码',
    'auth.noAccount': '没有账号？',
    'auth.hasAccount': '已有账号？',
    // Common actions & states
    'common.save': '保存',
    'common.cancel': '取消',
    'common.confirm': '确认',
    'common.delete': '删除',
    'common.edit': '编辑',
    'common.create': '新建',
    'common.add': '添加',
    'common.remove': '移除',
    'common.search': '搜索',
    'common.refresh': '刷新',
    'common.reset': '重置',
    'common.close': '关闭',
    'common.back': '返回',
    'common.copy': '复制',
    'common.copied': '已复制',
    'common.loading': '加载中',
    'common.empty': '暂无数据',
    'common.error': '加载失败',
    'common.all': '全部',
    'common.status': '状态',
    'common.actions': '操作',
    'common.online': '在线',
    'common.offline': '离线',
    'common.enabled': '已启用',
    'common.disabled': '已禁用',
    'common.pending': '待处理',
    'common.approved': '已通过',
    'common.rejected': '已拒绝',
    'common.banned': '已封禁',
    'common.active': '生效中',
    'common.reason': '原因',
    'common.demoMode': '演示模式',
    'common.demoReset': '重置演示数据',
    'common.demoResetDone': '演示数据已重置',
    'common.prev': '上一页',
    'common.next': '下一页',
    // Metrics
    'metric.rating': 'Rating',
    'metric.highest': '最高',
    'metric.rank': '排名',
    'metric.plays': '游玩次数',
    'metric.accuracy': '达成率',
    'metric.score': '分数',
    'metric.fc': 'Full Combo',
    'metric.ap': 'All Perfect',
    'metric.aj': 'All Justice',
    'metric.lastSeen': '最近游玩',
    'metric.joined': '加入时间',
    'metric.playTime': '总时长',
  },
  en: {
    // Navigation
    'nav.overview': 'Overview',
    'nav.games': 'Games',
    'nav.account': 'Account',
    'nav.admin': 'Admin',
    'nav.cards': 'Cards & Bridge',
    'nav.arcades': 'Arcades',
    'nav.transfer': 'Transfer',
    'nav.settings': 'Settings',
    'nav.rankings': 'Rankings',
    'nav.profile': 'Profile',
    'nav.setup': 'Setup',
    // Admin nav
    'admin.dashboard': 'Dashboard',
    'admin.users': 'Users',
    'admin.cards': 'Cards',
    'admin.sessions': 'Sessions',
    'admin.keychips': 'Keychips',
    'admin.arcades': 'Arcades & Policies',
    'admin.moderation': 'Moderation',
    'admin.audit': 'Audit Log',
    'admin.roles': 'Roles',
    'admin.allnet': 'ALL.Net',
    'admin.chusan': 'CHUNITHM',
    'admin.ongeki': 'O.N.G.E.K.I.',
    // Game sub-nav
    'game.summary': 'Overview',
    'game.recent': 'Recent',
    'game.music': 'Music',
    'game.ranking': 'Ranking',
    'game.rivals': 'Rivals',
    'game.social': 'Team / Circle',
    'game.collection': 'Collection',
    'game.options': 'Options',
    // Auth
    'auth.signIn': 'Sign in',
    'auth.signUp': 'Sign up',
    'auth.signOut': 'Sign out',
    'auth.resetPassword': 'Reset password',
    'auth.confirmEmail': 'Confirm email',
    'auth.email': 'Email',
    'auth.emailOrUsername': 'Email or username',
    'auth.username': 'Username',
    'auth.password': 'Password',
    'auth.passkey': 'Sign in with Passkey',
    'auth.forgotPassword': 'Forgot password',
    'auth.noAccount': 'No account?',
    'auth.hasAccount': 'Already have an account?',
    // Common actions & states
    'common.save': 'Save',
    'common.cancel': 'Cancel',
    'common.confirm': 'Confirm',
    'common.delete': 'Delete',
    'common.edit': 'Edit',
    'common.create': 'Create',
    'common.add': 'Add',
    'common.remove': 'Remove',
    'common.search': 'Search',
    'common.refresh': 'Refresh',
    'common.reset': 'Reset',
    'common.close': 'Close',
    'common.back': 'Back',
    'common.copy': 'Copy',
    'common.copied': 'Copied',
    'common.loading': 'Loading',
    'common.empty': 'No data',
    'common.error': 'Failed to load',
    'common.all': 'All',
    'common.status': 'Status',
    'common.actions': 'Actions',
    'common.online': 'Online',
    'common.offline': 'Offline',
    'common.enabled': 'Enabled',
    'common.disabled': 'Disabled',
    'common.pending': 'Pending',
    'common.approved': 'Approved',
    'common.rejected': 'Rejected',
    'common.banned': 'Banned',
    'common.active': 'Active',
    'common.reason': 'Reason',
    'common.demoMode': 'Demo',
    'common.demoReset': 'Reset demo',
    'common.demoResetDone': 'Demo data reset',
    'common.prev': 'Prev',
    'common.next': 'Next',
    // Metrics
    'metric.rating': 'Rating',
    'metric.highest': 'Peak',
    'metric.rank': 'Rank',
    'metric.plays': 'Plays',
    'metric.accuracy': 'Accuracy',
    'metric.score': 'Score',
    'metric.fc': 'Full Combo',
    'metric.ap': 'All Perfect',
    'metric.aj': 'All Justice',
    'metric.lastSeen': 'Last played',
    'metric.joined': 'Joined',
    'metric.playTime': 'Play time',
  },
  ja: {
    // Navigation
    'nav.overview': '概要',
    'nav.games': 'ゲーム',
    'nav.account': 'アカウント',
    'nav.admin': '管理',
    'nav.cards': 'カードとブリッジ',
    'nav.arcades': '店舗',
    'nav.transfer': 'データ移行',
    'nav.settings': '設定',
    'nav.rankings': 'ランキング',
    'nav.profile': 'プロフィール',
    'nav.setup': '接続設定',
    // Admin nav
    'admin.dashboard': '概要',
    'admin.users': 'ユーザー',
    'admin.cards': 'カード',
    'admin.sessions': 'セッション',
    'admin.keychips': 'キーチップ',
    'admin.arcades': '店舗とポリシー',
    'admin.moderation': '審査',
    'admin.audit': '監査ログ',
    'admin.roles': 'ロールと権限',
    'admin.allnet': 'ALL.Net',
    'admin.chusan': 'CHUNITHM',
    'admin.ongeki': 'O.N.G.E.K.I.',
    // Game sub-nav
    'game.summary': '概要',
    'game.recent': '最近のプレイ',
    'game.music': '楽曲スコア',
    'game.ranking': 'ランキング',
    'game.rivals': 'ライバル',
    'game.social': 'チーム / サークル',
    'game.collection': 'コレクションと進行度',
    'game.options': 'ゲームオプション',
    // Auth
    'auth.signIn': 'ログイン',
    'auth.signUp': '新規登録',
    'auth.signOut': 'ログアウト',
    'auth.resetPassword': 'パスワード再設定',
    'auth.confirmEmail': 'メール確認',
    'auth.email': 'メールアドレス',
    'auth.emailOrUsername': 'メールアドレスまたはユーザー名',
    'auth.username': 'ユーザー名',
    'auth.password': 'パスワード',
    'auth.passkey': 'パスキーでログイン',
    'auth.forgotPassword': 'パスワードを忘れた場合',
    'auth.noAccount': 'アカウントをお持ちでない方',
    'auth.hasAccount': 'アカウントをお持ちの方',
    // Common actions & states
    'common.save': '保存',
    'common.cancel': 'キャンセル',
    'common.confirm': '確認',
    'common.delete': '削除',
    'common.edit': '編集',
    'common.create': '作成',
    'common.add': '追加',
    'common.remove': '削除',
    'common.search': '検索',
    'common.refresh': '更新',
    'common.reset': 'リセット',
    'common.close': '閉じる',
    'common.back': '戻る',
    'common.copy': 'コピー',
    'common.copied': 'コピーしました',
    'common.loading': '読み込み中',
    'common.empty': 'データがありません',
    'common.error': '読み込みに失敗しました',
    'common.all': 'すべて',
    'common.status': '状態',
    'common.actions': '操作',
    'common.online': 'オンライン',
    'common.offline': 'オフライン',
    'common.enabled': '有効',
    'common.disabled': '無効',
    'common.pending': '保留中',
    'common.approved': '承認済み',
    'common.rejected': '却下',
    'common.banned': '凍結済み',
    'common.active': '有効',
    'common.reason': '理由',
    'common.demoMode': 'デモモード',
    'common.demoReset': 'デモデータをリセット',
    'common.demoResetDone': 'デモデータをリセットしました',
    'common.prev': '前へ',
    'common.next': '次へ',
    // Metrics
    'metric.rating': 'Rating',
    'metric.highest': '最高',
    'metric.rank': '順位',
    'metric.plays': 'プレイ回数',
    'metric.accuracy': '達成率',
    'metric.score': 'スコア',
    'metric.fc': 'Full Combo',
    'metric.ap': 'All Perfect',
    'metric.aj': 'All Justice',
    'metric.lastSeen': '最終プレイ',
    'metric.joined': '登録日',
    'metric.playTime': '総プレイ時間',
  },
}

interface I18nContextValue {
  locale: Locale
  setLocale: (locale: Locale) => void
  toggleLocale: () => void
  t: (key: string, fallback?: string) => string
  /**
   * Inline bilingual text. Japanese comes from the third argument, else from
   * the central English→Japanese table in `i18n.ja.ts`, else English.
   */
  bi: (zh: string, en: string, ja?: string) => string
}

const I18nContext = createContext<I18nContextValue | null>(null)

function readInitialLocale(): Locale {
  if (typeof window === 'undefined') return siteConfig.app?.defaultLocale ?? 'zh'
  const stored = window.localStorage.getItem(STORAGE_KEY)
  if (stored === 'zh' || stored === 'en' || stored === 'ja') return stored
  const nav = window.navigator?.language?.toLowerCase() ?? ''
  if (!window.localStorage.getItem(STORAGE_KEY) && nav.startsWith('ja')) return 'ja'
  return siteConfig.app?.defaultLocale ?? 'zh'
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    const initial = readInitialLocale()
    setErrorLocale(initial)
    return initial
  })

  useEffect(() => {
    document.documentElement.lang = locale === 'zh' ? 'zh-CN' : locale === 'ja' ? 'ja' : 'en'
    setErrorLocale(locale)
  }, [locale])

  const value = useMemo<I18nContextValue>(() => {
    const setLocale = (next: Locale) => {
      setLocaleState(next)
      window.localStorage.setItem(STORAGE_KEY, next)
    }
    const order: Locale[] = ['zh', 'en', 'ja']
    const toggleLocale = () => setLocale(order[(order.indexOf(locale) + 1) % order.length])
    const t = (key: string, fallback?: string) =>
      MESSAGES[locale][key] ?? (locale === 'ja' ? MESSAGES.en[key] : undefined) ?? fallback ?? key
    const bi = (zh: string, en: string, ja?: string) => {
      if (locale === 'zh') return zh
      if (locale === 'ja') return ja ?? JA_BY_EN[en] ?? en
      return en
    }
    return { locale, setLocale, toggleLocale, t, bi }
  }, [locale])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider')
  return ctx
}
