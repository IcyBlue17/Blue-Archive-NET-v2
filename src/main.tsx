import './lib/sentry'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import * as Sentry from '@sentry/react'
import './styles/index.css'
import { App } from './App'
import { reloadForNewDeploy } from './components/ErrorBoundary'
import { siteConfig } from './lib/config'
import { getToken, syncImageCookie } from './api/client'

/** Optional Umami analytics from `analytics.umamiScriptUrl` / `umamiWebsiteId`. */
function loadAnalytics() {
  const src = siteConfig.analytics?.umamiScriptUrl?.trim()
  const id = siteConfig.analytics?.umamiWebsiteId?.trim()
  if (!src || !id || import.meta.env.DEV) return
  const s = document.createElement('script')
  s.defer = true
  s.src = src
  s.dataset.websiteId = id
  document.head.appendChild(s)
}

// A preloaded chunk or stylesheet from an older deploy is gone: reload once to get the new build.
window.addEventListener('vite:preloadError', (event) => {
  if (reloadForNewDeploy()) event.preventDefault()
})

async function boot() {
  // Demo fixtures are loaded on demand so they never ship in a normal build.
  if (import.meta.env.VITE_MOCK_DEMO === 'true' || import.meta.env.VITE_MOCK_DEMO === '1') {
    const { installMock } = await import('./mock/install')
    installMock()
  } else {
    loadAnalytics()
    // Refresh the image-auth cookie for sessions that logged in before it existed.
    const token = getToken()
    if (token) syncImageCookie(token)
  }
  createRoot(document.getElementById('root')!, {
    onUncaughtError: Sentry.reactErrorHandler(),
    onCaughtError: Sentry.reactErrorHandler(),
    onRecoverableError: Sentry.reactErrorHandler(),
  }).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

void boot()
