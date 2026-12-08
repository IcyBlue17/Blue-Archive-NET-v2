import { getLastGame } from '@/lib/games'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from '@/lib/query'
import { ThemeProvider } from '@/lib/theme'
import { I18nProvider } from '@/lib/i18n'
import { AuthProvider } from '@/lib/auth'
import { Toaster } from '@/components/ui'
import { AppShell } from '@/layouts/AppShell'
import { AuthShell } from '@/layouts/AuthShell'
import { Suspense } from 'react'
import { lazyNamed, registerRoutePreload } from '@/lib/lazy'
import { PageSkeleton } from '@/components/ui'
import {
  ChangePasswordPage,
  HomePage,
  LoginPage,
  OAuthCallbackPage,
  RegisterPage,
  ResetPasswordPage,
  VerifyEmailPage,
} from '@/pages/core'
import { NotFoundPage } from '@/pages/misc/NotFoundPage'
import { AppErrorBoundary } from '@/components/ErrorBoundary'
import { TopProgressBar } from '@/components/TopProgressBar'

// Everything past the home page and sign-in is split into its own chunk so the
// first load does not pull in the admin console or the collectibles editor.
const CardsPage = lazyNamed(() => import('@/pages/cards/CardsPage'), 'CardsPage')
const MyArcadesPage = lazyNamed(() => import('@/pages/arcades/MyArcadesPage'), 'MyArcadesPage')
const ArcadePublicPage = lazyNamed(() => import('@/pages/arcades/ArcadePublicPage'), 'ArcadePublicPage')
const UserProfilePage = lazyNamed(() => import('@/pages/profile/UserProfilePage'), 'UserProfilePage')
const SettingsPage = lazyNamed(() => import('@/pages/settings/SettingsPage'), 'SettingsPage')
const SetupPage = lazyNamed(() => import('@/pages/setup/SetupPage'), 'SetupPage')
const GameDashboardPage = lazyNamed(() => import('@/pages/games/GameDashboardPage'), 'GameDashboardPage')
const RankingPage = lazyNamed(() => import('@/pages/games/RankingPage'), 'RankingPage')
const CollectiblesPage = lazyNamed(() => import('@/pages/games/CollectiblesPage'), 'CollectiblesPage')
const Chu3FavoritesPage = lazyNamed(() => import('@/pages/games/Chu3FavoritesPage'), 'Chu3FavoritesPage')
const FriendsPage = lazyNamed(() => import('@/pages/games/FriendsPage'), 'FriendsPage')
const TeamCirclePage = lazyNamed(() => import('@/pages/games/TeamCirclePage'), 'TeamCirclePage')
const Mai2RankPage = lazyNamed(() => import('@/pages/games/Mai2RankPage'), 'Mai2RankPage')
const MaiPhotoPage = lazyNamed(() => import('@/pages/games/MaiPhotoPage'), 'MaiPhotoPage')
const On9StoryPage = lazyNamed(() => import('@/pages/games/On9StoryPage'), 'On9StoryPage')
const AdminLayout = lazyNamed(() => import('@/pages/admin/AdminLayout'), 'AdminLayout')
const AdminOverviewPage = lazyNamed(() => import('@/pages/admin/AdminOverviewPage'), 'AdminOverviewPage')
const AdminUsersPage = lazyNamed(() => import('@/pages/admin/AdminUsersPage'), 'AdminUsersPage')
const AdminUserDetailPage = lazyNamed(() => import('@/pages/admin/AdminUserDetailPage'), 'AdminUserDetailPage')
const AdminCardsPage = lazyNamed(() => import('@/pages/admin/AdminCardsPage'), 'AdminCardsPage')
const AdminSessionsPage = lazyNamed(() => import('@/pages/admin/AdminSessionsPage'), 'AdminSessionsPage')
const AdminArcadesPage = lazyNamed(() => import('@/pages/admin/AdminArcadesPage'), 'AdminArcadesPage')
const AdminBillingPage = lazyNamed(() => import('@/pages/admin/AdminBillingPage'), 'AdminBillingPage')
const AdminModerationPage = lazyNamed(() => import('@/pages/admin/AdminModerationPage'), 'AdminModerationPage')
const AdminRolesPage = lazyNamed(() => import('@/pages/admin/AdminRolesPage'), 'AdminRolesPage')
const AdminAuditPage = lazyNamed(() => import('@/pages/admin/AdminAuditPage'), 'AdminAuditPage')
const AdminLegacyPage = lazyNamed(() => import('@/pages/admin/AdminLegacyPage'), 'AdminLegacyPage')

// Which chunks each path needs, so sidebar links can start the download on hover.
registerRoutePreload('/cards', CardsPage)
registerRoutePreload('/arcades', MyArcadesPage)
registerRoutePreload('/arcades/:id', ArcadePublicPage)
registerRoutePreload('/u/:username/*', UserProfilePage)
registerRoutePreload('/settings/*', SettingsPage)
registerRoutePreload('/transfer', SettingsPage)
registerRoutePreload('/setup', SetupPage)
registerRoutePreload('/rankings', RankingPage)
registerRoutePreload('/ranking/:game', RankingPage)
registerRoutePreload('/games/:game/*', GameDashboardPage)
registerRoutePreload('/collectibles/*', CollectiblesPage)
registerRoutePreload('/favorites', Chu3FavoritesPage)
registerRoutePreload('/friends/*', FriendsPage)
registerRoutePreload('/team', TeamCirclePage)
registerRoutePreload('/circle/:game', TeamCirclePage)
registerRoutePreload('/rank/mai2', Mai2RankPage)
registerRoutePreload('/on9-story', On9StoryPage)
registerRoutePreload('/pictures', MaiPhotoPage)
registerRoutePreload('/admin', AdminLayout, AdminOverviewPage)
registerRoutePreload('/admin/users', AdminLayout, AdminUsersPage)
registerRoutePreload('/admin/users/:auId', AdminLayout, AdminUserDetailPage)
registerRoutePreload('/admin/cards', AdminLayout, AdminCardsPage)
registerRoutePreload('/admin/sessions', AdminLayout, AdminSessionsPage)
registerRoutePreload('/admin/keychips', AdminLayout, AdminSessionsPage)
registerRoutePreload('/admin/arcades', AdminLayout, AdminArcadesPage)
registerRoutePreload('/admin/billing', AdminLayout, AdminBillingPage)
registerRoutePreload('/admin/moderation', AdminLayout, AdminModerationPage)
registerRoutePreload('/admin/roles', AdminLayout, AdminRolesPage)
registerRoutePreload('/admin/audit', AdminLayout, AdminAuditPage)
registerRoutePreload('/admin/:legacy', AdminLayout, AdminLegacyPage)

export function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <AppErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <TopProgressBar />
          <AuthProvider>
            <BrowserRouter>
              <Suspense fallback={<PageSkeleton />}>
              <Routes>
                {/* Auth Routes */}
                <Route element={<AuthShell />}>
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/reset-password" element={<ResetPasswordPage />} />
                  <Route path="/change-password" element={<ChangePasswordPage />} />
                  <Route path="/confirm-email" element={<VerifyEmailPage />} />
                  <Route path="/verify-email" element={<VerifyEmailPage />} />
                  {/* Path the confirmation email links to (/verify?code=…), same as the old frontend */}
                  <Route path="/verify" element={<VerifyEmailPage />} />
                  <Route path="/oauth/callback" element={<OAuthCallbackPage />} />
                </Route>

                {/* Main App Routes */}
                <Route element={<AppShell />}>
                  {/* Core Pages */}
                  <Route path="/" element={<HomePage />} />
                  {/* Old frontend paths, kept so bookmarks and shared links still work */}
                  <Route path="/home" element={<Navigate to="/" replace />} />
                  <Route path="/support" element={<Navigate to="/" replace />} />
                  <Route path="/games" element={<LastGameRedirect />} />
                  <Route path="/ranking" element={<Navigate to="/rankings" replace />} />
                  <Route path="/u/:username" element={<UserProfilePage />} />
                  <Route path="/u/:username/:game" element={<UserProfilePage />} />
                  <Route path="/cards" element={<CardsPage />} />
                  <Route path="/arcades" element={<MyArcadesPage />} />
                  <Route path="/arcades/:id" element={<ArcadePublicPage />} />
                  <Route path="/setup" element={<SetupPage />} />
                  <Route path="/transfer" element={<SettingsPage defaultTab="data" />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/settings/:tab" element={<SettingsPage />} />

                  {/* Game Pages */}
                  <Route path="/rankings" element={<RankingPage />} />
                  <Route path="/ranking/:game" element={<RankingPage />} />
                  <Route path="/games/:game" element={<GameDashboardPage />} />
                  <Route path="/games/:game/:section" element={<GameDashboardPage />} />
                  <Route path="/collectibles" element={<CollectiblesPage />} />
                  <Route path="/collectibles/:game" element={<CollectiblesPage />} />
                  <Route path="/favorites" element={<Chu3FavoritesPage />} />
                  <Route path="/friends" element={<FriendsPage />} />
                  <Route path="/friends/:game" element={<FriendsPage />} />
                  <Route path="/team" element={<TeamCirclePage />} />
                  <Route path="/circle/:game" element={<TeamCirclePage />} />
                  <Route path="/rank/mai2" element={<Mai2RankPage />} />
                  <Route path="/on9-story" element={<On9StoryPage />} />
                  <Route path="/pictures" element={<MaiPhotoPage />} />

                  {/* Admin Console */}
                  <Route path="/admin" element={<AdminLayout />}>
                    <Route index element={<AdminOverviewPage />} />
                    <Route path="users" element={<AdminUsersPage />} />
                    <Route path="users/:auId" element={<AdminUserDetailPage />} />
                    <Route path="cards" element={<AdminCardsPage />} />
                    <Route path="sessions" element={<AdminSessionsPage />} />
                    <Route path="keychips" element={<AdminSessionsPage />} />
                    <Route path="arcades" element={<AdminArcadesPage />} />
                    <Route path="billing" element={<AdminBillingPage />} />
                    <Route path="moderation" element={<AdminModerationPage />} />
                    <Route path="roles" element={<AdminRolesPage />} />
                    <Route path="audit" element={<AdminAuditPage />} />
                    <Route path="allnet" element={<AdminLegacyPage />} />
                    <Route path="chusan" element={<AdminLegacyPage />} />
                    <Route path="ongeki" element={<AdminLegacyPage />} />
                  </Route>

                  <Route path="*" element={<NotFoundPage />} />
                </Route>
              </Routes>
              </Suspense>
            </BrowserRouter>
            <Toaster />
          </AuthProvider>
        </QueryClientProvider>
        </AppErrorBoundary>
      </I18nProvider>
    </ThemeProvider>
  )
}

function LastGameRedirect() {
  return <Navigate to={`/games/${getLastGame() ?? 'chu3'}`} replace />
}
