import { defineConfig, loadEnv, type HtmlTagDescriptor } from 'vite'
import react from '@vitejs/plugin-react'
import Icons from 'unplugin-icons/vite'
import tailwindcss from '@tailwindcss/vite'
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

type BuildSiteConfig = {
  app?: {
    name?: string
    title?: string
    description?: string
    favicon?: string
  }
  api?: {
    host?: string
    devProxyTarget?: string
  }
  analytics?: {
    umamiScriptUrl?: string
    umamiWebsiteId?: string
  }
}

function loadSiteConfig(): BuildSiteConfig {
  try {
    const raw = readFileSync(new URL('./site.config.json', import.meta.url), 'utf8')
    return JSON.parse(raw) as BuildSiteConfig
  } catch {
    return {}
  }
}

function commandOutput(command: string) {
  try {
    return execSync(command, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  } catch {
    return ''
  }
}

function formatBuildTime(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0')
  return (
    [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('/') +
    ` ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  )
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const siteCfg = loadSiteConfig()

  const proxy =
    env.VITE_DEV_PROXY_TARGET?.trim() ||
    env.VITE_AQUA_HOST?.trim() ||
    siteCfg.api?.devProxyTarget?.trim() ||
    siteCfg.api?.host?.trim() ||
    'http://127.0.0.1:8080'
  const target = proxy.replace(/\/$/, '')

  const envCommit = (process.env.VERCEL_GIT_COMMIT_SHA ?? '').trim()
  const buildInfo = {
    commit: envCommit.slice(0, 7) || commandOutput('git rev-parse --short=7 HEAD') || 'unknown',
    builtAt: formatBuildTime(new Date()),
    bunVersion: process.versions.bun || commandOutput('bun --version') || 'unknown',
  }

  const pageTitle = siteCfg.app?.title?.trim() || siteCfg.app?.name?.trim() || 'Blue Archive NET'
  const pageDesc = siteCfg.app?.description?.trim() || 'SorutoDX Arcade Network Portal'
  const favicon = siteCfg.app?.favicon?.trim()
  const umamiUrl = siteCfg.analytics?.umamiScriptUrl?.trim()
  const umamiId = siteCfg.analytics?.umamiWebsiteId?.trim()

  return {
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    define: {
      __BUILD_INFO__: JSON.stringify(buildInfo),
    },
    plugins: [
      react(),
      Icons({
        autoInstall: false,
        compiler: 'jsx',
        jsx: 'react',
      }),
      tailwindcss(),
      {
        name: 'banet-site-config-html',
        transformIndexHtml(html) {
          const tags: HtmlTagDescriptor[] = [
            {
              tag: 'meta',
              attrs: { name: 'description', content: pageDesc },
              injectTo: 'head',
            },
          ]
          if (favicon) {
            tags.push({
              tag: 'link',
              attrs: { rel: 'icon', type: 'image/png', href: favicon },
              injectTo: 'head',
            })
          }
          if (umamiUrl && umamiId) {
            tags.push({
              tag: 'script',
              attrs: { defer: true, src: umamiUrl, 'data-website-id': umamiId },
              injectTo: 'head',
            })
          }
          return {
            html: html.replace(/<title>.*?<\/title>/i, `<title>${pageTitle}</title>`),
            tags,
          }
        },
      },
    ],
    server: {
      proxy: {
        '/api': {
          target,
          changeOrigin: true,
          secure: target.startsWith('https://'),
        },
        '/uploads': {
          target,
          changeOrigin: true,
          secure: target.startsWith('https://'),
        },
        '/d': {
          target,
          changeOrigin: true,
          secure: target.startsWith('https://'),
        },
      },
    },
  }
})
