import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeftRight, KeyRound, Shield, SlidersHorizontal, User } from 'lucide-react'
import { useAuth } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { PageHeader, PageSkeleton, Tab, TabList, TabPanel, Tabs } from '@/components/ui'
import { ProfileTab } from './ProfileTab'
import { SecurityTab } from './SecurityTab'
import { KeychipsTab } from './KeychipsTab'
import { GameSettingsTab } from './GameSettingsTab'
import { DataTab } from './DataTab'

export type SettingsTabId = 'profile' | 'security' | 'keychips' | 'games' | 'data'

const VALID_TABS: readonly SettingsTabId[] = ['profile', 'security', 'keychips', 'games', 'data']

function isSettingsTab(v: string | undefined): v is SettingsTabId {
  return Boolean(v && (VALID_TABS as readonly string[]).includes(v))
}

export function SettingsPage({ defaultTab = 'profile' }: { defaultTab?: SettingsTabId }) {
  const { tab: paramTab } = useParams<{ tab?: string }>()
  const location = useLocation()
  const navigate = useNavigate()
  const { bi, t } = useI18n()
  const { isLoading } = useAuth()

  const [localTab, setLocalTab] = useState<SettingsTabId>(
    isSettingsTab(paramTab) ? paramTab : defaultTab,
  )

  const activeTab: SettingsTabId = isSettingsTab(paramTab) ? paramTab : localTab

  if (isLoading) return <PageSkeleton />

  const handleTabChange = (next: string) => {
    if (!isSettingsTab(next)) return
    setLocalTab(next)
    if (location.pathname.startsWith('/settings/')) {
      navigate(`/settings/${next}`, { replace: true })
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t('nav.settings')} />

      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <TabList>
          <Tab value="profile">
            <User className="h-3.5 w-3.5" />
            {bi('个人资料', 'Profile')}
          </Tab>
          <Tab value="security">
            <Shield className="h-3.5 w-3.5" />
            {bi('安全与绑定', 'Security')}
          </Tab>
          <Tab value="keychips">
            <KeyRound className="h-3.5 w-3.5" />
            Keychips
          </Tab>
          <Tab value="games">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {bi('通用游戏设置', 'General game settings')}
          </Tab>
          <Tab value="data">
            <ArrowLeftRight className="h-3.5 w-3.5" />
            {bi('数据与迁移', 'Data & Transfer')}
          </Tab>
        </TabList>

        <TabPanel value="profile">
          <ProfileTab />
        </TabPanel>
        <TabPanel value="security">
          <SecurityTab />
        </TabPanel>
        <TabPanel value="keychips">
          <KeychipsTab />
        </TabPanel>
        <TabPanel value="games">
          <GameSettingsTab />
        </TabPanel>
        <TabPanel value="data">
          <DataTab />
        </TabPanel>
      </Tabs>
    </div>
  )
}
