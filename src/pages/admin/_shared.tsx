import { useEffect, useState, type ReactNode } from 'react'
import { apiSdx } from '@/api/client'
import type { ConfirmTokenResp } from '@/api/types'
import { ConfirmDialog, Field, Input, toast } from '@/components/ui'
import { useI18n } from '@/lib/i18n'

// eslint-disable-next-line react-refresh/only-export-components
export function errMsg(err: unknown, fallback = 'Request failed'): string {
  if (err instanceof Error && err.message) return err.message
  return fallback
}

// eslint-disable-next-line react-refresh/only-export-components
export async function issueConfirmToken(action: string, target?: string): Promise<string> {
  const res = await apiSdx<ConfirmTokenResp>('/api/sdx/admin/confirm', {
    method: 'POST',
    body: { action, target },
  })
  return res.confirmToken
}

export interface DangerConfirmProps {
  open: boolean
  onClose: () => void
  title: string
  action: string
  target?: string
  confirmLabel?: string
  defaultReason?: string
  requireReason?: boolean
  danger?: boolean
  summary?: ReactNode
  onExecute: (guard: { confirmToken: string; reason: string }) => Promise<void>
}

export function DangerConfirm({
  open,
  onClose,
  title,
  action,
  target,
  confirmLabel,
  defaultReason = '',
  requireReason = true,
  danger = true,
  summary,
  onExecute,
}: DangerConfirmProps) {
  const { bi, t } = useI18n()
  const [reason, setReason] = useState(defaultReason)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (open) setReason(defaultReason)
  }, [open, defaultReason])

  const handleConfirm = async () => {
    const trimmed = reason.trim()
    if (requireReason && !trimmed) {
      toast.error(bi('请填写操作原因', 'Reason is required'))
      return
    }
    setLoading(true)
    try {
      const confirmToken = await issueConfirmToken(action, target)
      await onExecute({ confirmToken, reason: trimmed })
      onClose()
    } catch (err) {
      toast.error(errMsg(err, bi('操作失败', 'Action failed')))
    } finally {
      setLoading(false)
    }
  }

  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      onConfirm={handleConfirm}
      title={title}
      confirmLabel={confirmLabel ?? t('common.confirm')}
      cancelLabel={t('common.cancel')}
      danger={danger}
      loading={loading}
    >
      <div className="space-y-3">
        {summary ? <div className="text-xs text-fg-muted">{summary}</div> : null}
        <Field label={t('common.reason')} required={requireReason}>
          <Input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={bi('简述原因（写入审计日志）', 'Brief reason for audit log')}
            autoFocus
          />
        </Field>
      </div>
    </ConfirmDialog>
  )
}
