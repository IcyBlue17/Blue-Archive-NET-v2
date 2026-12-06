import { useState, type ReactNode } from 'react'
import { Warning } from '@phosphor-icons/react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Input'
import { Alert } from '@/components/ui/Alert'
import { sdxRequest } from '@/api/client'
import { useAppTexts } from '@/content/texts'

export type ConfirmTokenResp = {
  confirmToken: string
  action: string
  target: string
  expiresAt: string
  ttlSeconds: number
}

export function DangerConfirmModal({
  open,
  onClose,
  title,
  description,
  action,
  target,
  targetSummary,
  confirmLabel,
  onConfirm,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  action: string
  target?: string
  targetSummary?: ReactNode
  confirmLabel?: string
  onConfirm: (guard: { confirmToken: string; reason: string }) => Promise<void>
}) {
  const texts = useAppTexts()
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  function handleClose() {
    if (busy) return
    setReason('')
    setErr(null)
    onClose()
  }

  async function submit() {
    const cleanReason = reason.trim()
    if (!cleanReason) {
      setErr(texts.sdx.dangerConfirm.reasonRequired)
      return
    }
    setErr(null)
    setBusy(true)
    try {
      const issued = await sdxRequest<ConfirmTokenResp>('POST', '/api/sdx/admin/confirm', {
        json: { action, target: target ?? '' },
      })
      await onConfirm({
        confirmToken: issued.confirmToken,
        reason: cleanReason,
      })
      setReason('')
      onClose()
    } catch (e) {
      setErr(e instanceof Error ? e.message : texts.common.failed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      size="sm"
      title={
        <span className="flex items-center gap-2 text-app-danger">
          <Warning className="size-4 shrink-0" weight="duotone" />
          <span>{title}</span>
        </span>
      }
      description={description}
      footer={
        <>
          <Button variant="ghost" onClick={handleClose} disabled={busy}>
            {texts.common.cancel}
          </Button>
          <Button
            variant="danger"
            loading={busy}
            disabled={!reason.trim()}
            onClick={() => void submit()}
          >
            {confirmLabel ?? texts.sdx.dangerConfirm.confirmButton}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {targetSummary ? (
          <div className="border-app-line bg-app-recessed rounded-lg border px-3 py-2.5 text-xs">
            {targetSummary}
          </div>
        ) : null}
        <Alert
          tone="warning"
          description={texts.sdx.dangerConfirm.guardHint}
        />
        <label className="block space-y-1.5">
          <span className="text-app-default block text-xs font-medium">
            {texts.sdx.dangerConfirm.reasonLabel}
          </span>
          <Textarea
            rows={3}
            maxLength={512}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={texts.sdx.dangerConfirm.reasonPlaceholder}
          />
        </label>
        {err ? <Alert tone="danger" description={err} /> : null}
      </div>
    </Modal>
  )
}
