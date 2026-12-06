import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from '@/lib/query'
import { ThemeProvider } from '@/lib/theme'
import { I18nProvider } from '@/lib/i18n'
import { AuthProvider } from '@/lib/auth'
import { Toaster } from '@/components/ui'
import { AppShell } from '@/layouts/AppShell'
import { AuthShell } from '@/layouts/AuthShell'
import {
  ArcadePublicPage,
  CardsPage,
  ChangePasswordPage,
  HomePage,
  LoginPage,
  MyArcadesPage,
  OAuthCallbackPage,
  RegisterPage,
  ResetPasswordPage,
  SettingsPage,
  SetupPage,
  UserProfilePage,
  VerifyEmailPage,
} from '@/pages/core'
import {
  Chu3FavoritesPage,
  CollectiblesPage,
  FriendsPage,
  GameDashboardPage,
  Mai2RankPage,
  MaiPhotoPage,
  On9StoryPage,
  RankingPage,
  TeamCirclePage,
} from '@/pages/games'
import {
  AdminArcadesPage,
  AdminAuditPage,
  AdminCardsPage,
  AdminLayout,
  AdminLegacyPage,
  AdminModerationPage,
  AdminOverviewPage,
  AdminRolesPage,
  AdminSessionsPage,
  AdminUserDetailPage,
  AdminUsersPage,
} from '@/pages/admin'

export function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                {/* Auth Routes */}
                <Route element={<AuthShell />}>
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/reset-password" element={<ResetPasswordPage />} />
                  <Route path="/change-password" element={<ChangePasswordPage />} />
                  <Route path="/confirm-email" element={<VerifyEmailPage />} />
                  <Route path="/verify-email" element={<VerifyEmailPage />} />
                  <Route path="/oauth/callback" element={<OAuthCallbackPage />} />
                </Route>

                {/* Main App Routes */}
                <Route element={<AppShell />}>
                  {/* Core Pages */}
                  <Route path="/" element={<HomePage />} />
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
                  <Route path="/games/:game/ranking" element={<RankingPage />} />
                  <Route path="/games/:game/rivals" element={<FriendsPage />} />
                  <Route path="/games/:game/social" element={<TeamCirclePage />} />
                  <Route path="/games/:game/collection" element={<CollectiblesPage />} />
                  <Route path="/games/:game/options" element={<SettingsPage defaultTab="games" />} />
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
                    <Route path="moderation" element={<AdminModerationPage />} />
                    <Route path="roles" element={<AdminRolesPage />} />
                    <Route path="audit" element={<AdminAuditPage />} />
                    <Route path="allnet" element={<AdminLegacyPage />} />
                    <Route path="chusan" element={<AdminLegacyPage />} />
                    <Route path="ongeki" element={<AdminLegacyPage />} />
                  </Route>

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Route>
              </Routes>
            </BrowserRouter>
            <Toaster />
          </AuthProvider>
        </QueryClientProvider>
      </I18nProvider>
    </ThemeProvider>
  )
}
