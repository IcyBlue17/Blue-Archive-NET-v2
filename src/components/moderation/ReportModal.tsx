import { useState } from 'react'
import { Flag } from '@phosphor-icons/react'
import { Alert, Button, Modal, Textarea, useToast } from '@/components/ui'
import * as modApi from '@/api/sdxModeration'
import type { ModerationKind } from '@/api/sdxModeration'
import { useAppTexts } from '@/content/texts'
import { siteConfig } from '@/lib/siteConfig'

export function ReportModal({
  kind,
  targetId,
  content,
  size = 'xs',
}: {
  kind: ModerationKind
  targetId: string
  content?: string
  size?: 'xs' | 'sm' | 'md'
}) {
  const texts = useAppTexts()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  if (!siteConfig.features.sorutoSdx) return null

  async function submit() {
    if (!reason.trim()) return
    setErr(null)
    setBusy(true)
    try {
      await modApi.submitReport({
        kind,
        targetId,
        reason: reason.trim(),
        content,
      })
      toast.add({ title: texts.sdx.moderation.reportSuccess, variant: 'success' })
      setReason('')
      setOpen(false)
    } catch (e) {
      setErr(e instanceof Error ? e.message : texts.common.failed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Button
        size={size}
        variant="ghost"
        danger
        icon={<Flag className="size-3.5" />}
        onClick={() => setOpen(true)}
      >
        {texts.sdx.moderation.reportButton}
      </Button>
      <Modal
        open={open}
        onClose={() => !busy && setOpen(false)}
        size="sm"
        title={texts.sdx.moderation.reportTitle}
        description={texts.sdx.moderation.reportDesc}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={busy}>
              {texts.common.cancel}
            </Button>
            <Button
              variant="danger"
              loading={busy}
              disabled={!reason.trim()}
              onClick={() => void submit()}
            >
              {texts.sdx.moderation.reportSubmit}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {content ? (
            <div className="border-app-line bg-app-recessed rounded-lg border px-3 py-2 text-xs">
              <span className="text-app-muted mr-1.5">{kind}:</span>
              <span className="font-mono text-app-default">{content}</span>
            </div>
          ) : null}
          <label className="block space-y-1.5">
            <span className="text-app-default block text-xs font-medium">
              {texts.sdx.moderation.reportReason}
            </span>
            <Textarea
              rows={3}
              maxLength={512}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={texts.sdx.moderation.reportReasonPlaceholder}
            />
          </label>
          {err ? <Alert tone="danger" description={err} /> : null}
        </div>
      </Modal>
    </>
  )
}
