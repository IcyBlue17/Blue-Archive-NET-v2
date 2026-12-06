import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Collapse, Input, Select, SkeletonBox, Slider, Switch, Text } from '@/components/ui'
import * as gameApi from '@/api/game'
import { getAppTexts } from '@/content/texts'
import {
  CHU3_OPTION_FIELDS,
  CHU3_OPTION_GROUP_ORDER,
  chu3OptionInt,
  formatChu3Offset,
  formatChu3Speed,
  formatChu3Volume,
  parseChu3UserOption,
  sliderMax,
  sliderMin,
  type Chu3OptionField,
  type Chu3OptionGroupId,
} from '@/lib/chu3UserOption'
import { qk } from '@/lib/query'
import type { SettingFieldLocale } from '@/lib/settingsFieldLabels'
import type { Chu3UserGameOption } from '@/lib/types'

function fieldLabel(
  copy: ReturnType<typeof getAppTexts>,
  key: string,
): { name: string; desc: string } {
  const row = copy.chu3UserOption.fields[key as keyof typeof copy.chu3UserOption.fields]
  if (row) return row
  return { name: key, desc: '' }
}

function choiceList(copy: ReturnType<typeof getAppTexts>, name: string | undefined): string[] {
  if (!name) return []
  const lists = copy.chu3UserOption.choices
  return (lists[name as keyof typeof lists] ?? []) as string[]
}

function formatSliderValue(field: Chu3OptionField, value: number): string {
  if (field.key === 'speed' || field.key === 'speed_120') return formatChu3Speed(value)
  if (field.key.includes('TimingOffset')) {
    const signed = formatChu3Offset(value)
    return Number(signed) > 0 ? `+${signed}` : signed
  }
  if (field.key === 'headphone') return formatChu3Volume(value, field.max ?? 60)
  if (field.control === 'slider' && (field.max ?? 0) <= 11) return String(value)
  return String(value)
}

function FieldCopy({ name, desc }: { name: string; desc: string }) {
  return (
    <label className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="text-app-default text-sm font-medium">{name}</span>
      {desc ? <span className="text-app-subtle text-xs">{desc}</span> : null}
    </label>
  )
}

function OptionRow({
  field,
  value,
  locale,
  disabled,
  onSave,
}: {
  field: Chu3OptionField
  value: number
  locale: SettingFieldLocale
  disabled: boolean
  onSave: (key: string, next: number) => Promise<void>
}) {
  const copy = getAppTexts(locale)
  const { name, desc } = fieldLabel(copy, field.key)
  const [draft, setDraft] = useState(String(value))
  const [slide, setSlide] = useState(value)
  const choices = choiceList(copy, field.choices)

  useEffect(() => {
    setDraft(String(value))
    setSlide(value)
  }, [value])

  if (field.control === 'switch') {
    return (
      <div className="flex items-start justify-between gap-4">
        <FieldCopy name={name} desc={desc} />
        <Switch
          checked={value !== 0}
          disabled={disabled}
          onChange={(checked) => void onSave(field.key, checked ? 1 : 0)}
        />
      </div>
    )
  }

  if (field.control === 'select') {
    const maxChoice = Math.max(choices.length - 1, value, 0)
    const options = Array.from({ length: maxChoice + 1 }, (_, i) => ({
      value: i,
      label: choices[i] ?? `${copy.chu3UserOption.valueLabel} ${i}`,
    }))
    return (
      <div className="flex max-w-xl flex-col gap-1.5">
        <FieldCopy name={name} desc={desc} />
        <Select<number>
          aria-label={name}
          searchable={options.length > 10}
          value={value}
          disabled={disabled}
          onChange={(next) => void onSave(field.key, Number(next))}
          options={options}
        />
      </div>
    )
  }

  if (field.control === 'number') {
    return (
      <div className="flex max-w-xl flex-col gap-1.5">
        <FieldCopy name={name} desc={desc} />
        <Input
          type="number"
          className="max-w-xs"
          value={draft}
          disabled={disabled}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            const next = chu3OptionInt(draft, value)
            if (next !== value) void onSave(field.key, next)
            else setDraft(String(value))
          }}
        />
      </div>
    )
  }

  const min = sliderMin(field, slide)
  const max = sliderMax(field, slide)
  return (
    <div className="flex max-w-xl flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <FieldCopy name={name} desc={desc} />
        <span className="text-app-brand shrink-0 font-mono text-xs font-medium tabular-nums">
          {formatSliderValue(field, slide)}
        </span>
      </div>
      <Slider
        aria-label={name}
        min={min}
        max={max}
        value={slide}
        disabled={disabled}
        onChange={setSlide}
        onChangeComplete={(next) => {
          if (next !== value) void onSave(field.key, next)
        }}
      />
    </div>
  )
}

function groupFields(id: Chu3OptionGroupId) {
  return CHU3_OPTION_FIELDS.filter((f) => f.group === id)
}

export function Chu3UserGameOptionSettings({ locale }: { locale: SettingFieldLocale }) {
  const copy = getAppTexts(locale)
  const qc = useQueryClient()
  const [saving, setSaving] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const optQuery = useQuery({
    queryKey: qk.chu3UserOption,
    queryFn: async () => parseChu3UserOption(await gameApi.userOption('chu3')),
  })

  const options = optQuery.data ?? null
  const grouped = useMemo(() => {
    return CHU3_OPTION_GROUP_ORDER.map((id) => ({
      id,
      fields: groupFields(id),
    }))
  }, [])

  async function saveField(field: string, value: number) {
    setSaving(field)
    setErr(null)
    try {
      await gameApi.userOptionSet('chu3', field, value)
      if (field !== 'optionSet' && chu3OptionInt(options?.optionSet) !== 3) {
        await gameApi.userOptionSet('chu3', 'optionSet', 3)
      }
      await qc.invalidateQueries({ queryKey: qk.chu3UserOption })
    } catch (e) {
      setErr(e instanceof Error ? e.message : copy.chu3UserOption.failed)
    } finally {
      setSaving(null)
    }
  }

  if (optQuery.isPending && !optQuery.data) {
    return (
      <section>
        <h3 className="text-app-strong mb-2 text-base font-semibold">{copy.chu3UserOption.section}</h3>
        <div className="flex flex-col gap-3">
          <SkeletonBox className="h-11 w-full rounded-lg" />
          <SkeletonBox className="h-11 w-full rounded-lg" />
          <SkeletonBox className="h-11 w-4/5 rounded-lg" />
        </div>
      </section>
    )
  }

  if (optQuery.error) {
    return (
      <section>
        <h3 className="text-app-strong mb-2 text-base font-semibold">{copy.chu3UserOption.section}</h3>
        <Text tone="danger" className="text-sm">
          {optQuery.error instanceof Error ? optQuery.error.message : copy.chu3UserOption.failed}
        </Text>
      </section>
    )
  }

  if (!options) {
    return (
      <section>
        <h3 className="text-app-strong mb-2 text-base font-semibold">{copy.chu3UserOption.section}</h3>
        <Text tone="subtle" className="text-sm">{copy.chu3UserOption.empty}</Text>
      </section>
    )
  }

  const optionSet = chu3OptionInt(options.optionSet)
  const mainGroups = grouped.filter((g) => g.id !== 'extra')
  const extraGroup = grouped.find((g) => g.id === 'extra')

  function renderFields(fields: Chu3OptionField[], data: Chu3UserGameOption) {
    return (
      <div className="flex flex-col gap-4">
        {fields.map((field) => (
          <OptionRow
            key={field.key}
            field={field}
            value={chu3OptionInt(data[field.key])}
            locale={locale}
            disabled={saving !== null}
            onSave={saveField}
          />
        ))}
      </div>
    )
  }

  return (
    <section>
      <h3 className="text-app-strong mb-1.5 text-base font-semibold">{copy.chu3UserOption.section}</h3>
      <Text tone="subtle" className="mb-4 block text-sm">{copy.chu3UserOption.hint}</Text>
      {optionSet !== 3 ? (
        <Alert
          className="mb-4"
          tone="warning"
          description={copy.chu3UserOption.presetWarning}
        />
      ) : null}
      {err ? <Text tone="danger" className="mb-3 block text-sm">{err}</Text> : null}

      <div className="flex flex-col gap-6">
        {mainGroups.map((group) => (
          <div key={group.id}>
            <h4 className="text-app-strong mb-3 text-sm font-semibold">
              {copy.chu3UserOption.groups[group.id]}
            </h4>
            {renderFields(group.fields, options)}
          </div>
        ))}
      </div>

      {extraGroup ? (
        <Collapse
          className="mt-6"
          items={[
            {
              key: 'extra',
              label: copy.chu3UserOption.groups.extra,
              children: renderFields(extraGroup.fields, options),
            },
          ]}
        />
      ) : null}
    </section>
  )
}
