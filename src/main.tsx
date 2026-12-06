import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/react'
import './styles/app.css'
import App from '@/App.tsx'
import { APP_TITLE } from '@/lib/config'
import { siteConfig } from '@/lib/siteConfig'
import { initSentry } from '@/lib/sentry'

initSentry()

document.title = APP_TITLE

createRoot(document.getElementById('react-root')!).render(
  <StrictMode>
    <>
      <App />
      {siteConfig.analytics.vercelAnalytics ? (
        <>
          <Analytics />
          <SpeedInsights />
        </>
      ) : null}
    </>
  </StrictMode>,
)
