import { useState } from 'react'
import { Button, Input, Select } from 'antd'
import { detailSet } from '@/api/settings'
import { useToast } from '@/components/ui/toast'
import { Text } from '@/components/ui/Text'

export type Mai2CollectionCopy = {
  title: string
  hint: string
  fieldLabel: string
  idLabel: string
  idPlaceholder: string
  apply: string
  applying: string
  applied: string
  applyFailed: string
  invalidId: string
  fields: {
    iconId: string
    plateId: string
    titleId: string
    frameId: string
    partnerId: string
  }
}

const FIELD_KEYS = ['iconId', 'plateId', 'titleId', 'frameId', 'partnerId'] as const
type FieldKey = (typeof FIELD_KEYS)[number]

// The backend accepts any positive id and grants the matching user item row, so
// ids outside the shipped statics (e.g. WEC plates/titles from an A9xx pack)
// work the same as official ones.
export function Mai2CollectionSettings({ copy }: { copy: Mai2CollectionCopy }) {
  const toast = useToast()
  const [field, setField] = useState<FieldKey>('iconId')
  const [idInput, setIdInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function apply() {
    setErr(null)
    const value = idInput.trim()
    const id = Number(value)
    if (!/^\d+$/.test(value) || !Number.isInteger(id) || id < 0 || id > 2147483647) {
      setErr(copy.invalidId)
      return
    }
    setBusy(true)
    try {
      await detailSet('mai2', field, id)
      toast.add({ title: copy.applied, variant: 'success' })
    } catch (e) {
      setErr(e instanceof Error ? e.message : copy.applyFailed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      <h3 className="text-app-default mb-2 text-base font-semibold">{copy.title}</h3>
      <Text className="text-app-subtle mb-3 block text-sm">{copy.hint}</Text>
      <div className="flex max-w-xl flex-col gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-app-subtle text-xs">{copy.fieldLabel}</span>
          <Select
            aria-label={copy.fieldLabel}
            disabled={busy}
            value={field}
            onChange={(v) => setField(v as FieldKey)}
          >
            {FIELD_KEYS.map((k) => (
              <Select.Option key={k} value={k}>
                {copy.fields[k]}
              </Select.Option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-app-subtle text-xs">{copy.idLabel}</span>
          <Input
            aria-label={copy.idLabel}
            disabled={busy}
            inputMode="numeric"
            value={idInput}
            onChange={(e) => setIdInput(e.target.value)}
            placeholder={copy.idPlaceholder}
          />
        </label>
        <div>
          <Button disabled={busy || !idInput.trim()} onClick={() => void apply()}>
            {busy ? copy.applying : copy.apply}
          </Button>
        </div>
        {err ? <Text role="alert" className="text-app-danger text-sm">{err}</Text> : null}
      </div>
    </section>
  )
}
