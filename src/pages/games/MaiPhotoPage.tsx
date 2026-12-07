import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Camera, Download, Flag, Maximize2 } from 'lucide-react'
import { apiSdx, getPhotoUrl } from '@/api/client'
import type { ReportResponse } from '@/api/types'
import { useI18n } from '@/lib/i18n'
import {
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  PageHeader,
  PageSkeleton,
  Textarea,
  toast,
} from '@/components/ui'
import { getErrMessage } from './shared'

export function MaiPhotoPage({ embedded = false }: { embedded?: boolean } = {}) {
  const { bi, t } = useI18n()
  const [previewFile, setPreviewFile] = useState<string | null>(null)
  const [reportFile, setReportFile] = useState<string | null>(null)
  const [reason, setReason] = useState('')

  const photosQuery = useQuery({
    queryKey: ['mai2', 'photos'],
    queryFn: async () => (await apiSdx<{ items: string[] }>('/api/sdx/game/mai2/photos')).items,
  })

  const reportMut = useMutation({
    mutationFn: ({ fileName, reportReason }: { fileName: string; reportReason: string }) =>
      apiSdx<ReportResponse>('/api/sdx/report', {
        method: 'POST',
        body: { kind: 'photo', targetId: fileName, reason: reportReason },
      }),
    onSuccess: () => {
      toast.success(bi('举报已提交', 'Report submitted'))
      setReportFile(null)
      setReason('')
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const photos = photosQuery.data ?? []

  if (photosQuery.isLoading) return <PageSkeleton />

  return (
    <div className="space-y-4">
      {!embedded ? (
        <PageHeader
          title={bi('maimai DX 纪念照片', 'maimai DX Souvenir Photos')}
          badge={
            <Badge tone="neutral" mono>
              {photos.length}
            </Badge>
          }
        />
      ) : null}

      {photos.length === 0 ? (
        <EmptyState icon={<Camera className="h-6 w-6" />} title={bi('暂无机台纪念照片', 'No souvenir photos yet')} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {photos.map((fileName) => {
            const url = getPhotoUrl(fileName)
            return (
              <Card key={fileName} padding="none" className="overflow-hidden group">
                <div className="relative aspect-[3/2] bg-surface-subtle overflow-hidden">
                  <img decoding="async"
                    src={url}
                    alt={fileName}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                  />
                  <button
                    type="button"
                    onClick={() => setPreviewFile(fileName)}
                    aria-label="Preview"
                    className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-md bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-t border-border">
                  <span className="text-xs font-mono text-fg-muted truncate">{fileName}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    <a
                      href={url}
                      download={fileName}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-fg-muted hover:bg-surface-subtle hover:text-fg transition-colors"
                      title={bi('下载', 'Download')}
                    >
                      <Download className="h-3.5 w-3.5" />
                    </a>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      title={bi('举报', 'Report')}
                      onClick={() => setReportFile(fileName)}
                    >
                      <Flag className="h-3.5 w-3.5 text-fg-muted hover:text-danger" />
                    </Button>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {/* Lightbox Dialog */}
      <Dialog
        open={previewFile != null}
        onClose={() => setPreviewFile(null)}
        title={previewFile ?? ''}
        size="lg"
        footer={
          previewFile ? (
            <>
              <Button variant="outline" size="sm" onClick={() => setReportFile(previewFile)}>
                <Flag className="h-3.5 w-3.5" />
                {bi('举报', 'Report')}
              </Button>
              <a
                href={getPhotoUrl(previewFile)}
                download={previewFile}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-medium text-accent-fg hover:bg-accent-hover transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                {bi('下载原图', 'Download')}
              </a>
            </>
          ) : null
        }
      >
        {previewFile ? (
          <img loading="lazy" decoding="async"
            src={getPhotoUrl(previewFile)}
            alt={previewFile}
            className="w-full rounded-md border border-border object-contain max-h-[60vh] bg-surface-subtle"
          />
        ) : null}
      </Dialog>

      {/* Report Modal */}
      <Dialog
        open={reportFile != null}
        onClose={() => setReportFile(null)}
        title={bi('举报照片', 'Report Photo')}
        size="sm"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setReportFile(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={reportMut.isPending}
              disabled={!reason.trim()}
              onClick={() => {
                if (reportFile) reportMut.mutate({ fileName: reportFile, reportReason: reason.trim() })
              }}
            >
              {bi('提交举报', 'Submit Report')}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="rounded-md border border-border bg-surface-subtle px-3 py-2 text-xs font-mono text-fg-muted truncate">
            {reportFile}
          </div>
          <Field label={t('common.reason')} required>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={bi('请简述举报原因...', 'Briefly describe the reason...')}
            />
          </Field>
        </div>
      </Dialog>
    </div>
  )
}
