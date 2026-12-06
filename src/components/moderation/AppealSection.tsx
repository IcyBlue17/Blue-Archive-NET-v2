import { useState } from 'react'
import { Alert, Button, NumberInput, Textarea, useToast } from '@/components/ui'
import * as modApi from '@/api/sdxModeration'
import { useAppTexts } from '@/content/texts'
import { siteConfig } from '@/lib/siteConfig'

export function AppealSection() {
  const texts = useAppTexts()
  const toast = useToast()
  const [sanctionId, setSanctionId] = useState<number | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [okMsg, setOkMsg] = useState<string | null>(null)

  if (!siteConfig.features.sorutoSdx) return null

  async function submit() {
    if (!sanctionId || sanctionId <= 0 || !reason.trim()) return
    setErr(null)
    setOkMsg(null)
    setBusy(true)
    try {
      await modApi.submitAppeal({ sanctionId, reason: reason.trim() })
      toast.add({ title: texts.sdx.moderation.appealSuccess, variant: 'success' })
      setOkMsg(texts.sdx.moderation.appealSuccess)
      setReason('')
    } catch (e) {
      setErr(e instanceof Error ? e.message : texts.common.failed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="border-app-line mt-6 border-t pt-5 space-y-3">
      <div>
        <h3 className="text-app-strong text-sm font-semibold">{texts.sdx.moderation.appealTitle}</h3>
        <p className="text-app-subtle mt-0.5 text-xs">{texts.sdx.moderation.appealDesc}</p>
      </div>
      <div className="grid max-w-md gap-3">
        <label className="block space-y-1">
          <span className="text-app-subtle block text-xs font-medium">
            {texts.sdx.moderation.sanctionId}
          </span>
          <NumberInput
            min={1}
            value={sanctionId}
            onValueChange={setSanctionId}
            placeholder="e.g. 12"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-app-subtle block text-xs font-medium">
            {texts.sdx.moderation.appealReason}
          </span>
          <Textarea
            rows={3}
            maxLength={4000}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={texts.sdx.moderation.appealPlaceholder}
          />
        </label>
        {err ? <Alert tone="danger" description={err} /> : null}
        {okMsg ? <Alert tone="success" description={okMsg} /> : null}
        <div>
          <Button
            variant="secondary"
            loading={busy}
            disabled={!sanctionId || sanctionId <= 0 || !reason.trim()}
            onClick={() => void submit()}
          >
            {texts.sdx.moderation.appealSubmit}
          </Button>
        </div>
      </div>
    </div>
  )
}
