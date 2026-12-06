import { useEffect, useState } from 'react'
import { getAppTexts } from '@/content/texts'
import { useAuth } from '@/hooks/useAuth'
import * as userApi from '@/api/user'
import { settingFieldLabel } from '@/lib/settingsFieldLabels'
import type { SettingFieldLocale } from '@/lib/settingsFieldLabels'
import { GameOptionFields } from '@/components/settings/GameOptionFields'
import type { GameOption } from '@/lib/types'
import { Checkbox, Select, Text } from '@/components/ui'

const ROUNDING_KEY = 'rounding'

export function GlobalGameSettingsSection({
  options,
  locale,
  onSet,
  err,
}: {
  options: GameOption[]
  locale: SettingFieldLocale
  onSet: (key: string, value: string) => Promise<void>
  err: string | null
}) {
  const copy = getAppTexts(locale)
  const { user } = useAuth()
  const [rounding, setRounding] = useState(true)
  const [region, setRegion] = useState(0)
  const [regionBusy, setRegionBusy] = useState(false)
  const [regionErr, setRegionErr] = useState<string | null>(null)

  useEffect(() => {
    const s = localStorage.getItem(ROUNDING_KEY)
    if (s === 'false') setRounding(false)
    else if (s === 'true') setRounding(true)
  }, [])

  useEffect(() => {
    const p = parseInt(String(user?.region ?? ''), 10)
    if (!Number.isNaN(p) && p > 0) setRegion(p)
    else setRegion(0)
  }, [user?.region])

  function setRoundingPersist(v: boolean) {
    setRounding(v)
    localStorage.setItem(ROUNDING_KEY, String(v))
  }

  async function onRegionChange(next: number) {
    setRegion(next)
    if (next <= 0) return
    setRegionBusy(true)
    setRegionErr(null)
    try {
      await userApi.changeRegion(next)
    } catch (e) {
      setRegionErr(e instanceof Error ? e.message : copy.common.failed)
    } finally {
      setRegionBusy(false)
    }
  }

  const r = settingFieldLabel('rounding', locale)

  return (
    <div className="flex flex-col gap-6">
      <blockquote className="border-app-line text-app-subtle border-l-2 pl-3 text-sm">
        {copy.globalSettings.webHint}
      </blockquote>

      <Checkbox
        className="items-start"
        checked={rounding}
        onChange={setRoundingPersist}
      >
        <span className="flex flex-col gap-0.5">
          <span className="text-sm font-medium">{r.name}</span>
          <span className="text-app-subtle text-xs">{r.desc}</span>
        </span>
      </Checkbox>

      <div className="bg-app-line h-px w-full opacity-40" />

      <blockquote className="border-app-line text-app-subtle border-l-2 pl-3 text-sm">
        {copy.globalSettings.regionHint}
      </blockquote>

      <div className="flex max-w-md flex-col gap-2">
        <span className="text-sm font-medium">{copy.globalSettings.prefecture}</span>
        <span className="text-app-subtle text-xs">{copy.globalSettings.syncHint}</span>
        <Select<number>
          className="max-w-md"
          aria-label={copy.globalSettings.prefecture}
          value={region}
          disabled={regionBusy}
          onChange={(v) => void onRegionChange(Number(v))}
          options={[
            { value: 0, label: copy.globalSettings.select },
            ...copy.globalSettings.prefectures.slice(1).map((name, i) => ({
              value: i + 1,
              label: name,
            })),
          ]}
        />
        {regionErr ? <Text className="text-app-danger text-sm">{regionErr}</Text> : null}
      </div>

      <div className="bg-app-line h-px w-full opacity-40" />

      <div>
        <Text className="text-sm mb-3">
          {copy.globalSettings.profileOptions}
        </Text>
        <GameOptionFields
          options={options}
          gameFilter={(g) => g === 'profile'}
          locale={locale}
          onSet={onSet}
          error={err}
        />
      </div>
    </div>
  )
}
