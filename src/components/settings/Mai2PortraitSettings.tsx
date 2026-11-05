import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from 'antd'
import * as gameApi from '@/api/game'
import { imgCross } from '@/lib/imgSign'
import { portraitImageUrl } from '@/lib/mai2Portrait'
import { useToast } from '@/components/ui/toast'
import { useQueryClient } from '@tanstack/react-query'
import { qk } from '@/lib/query'
import { Text } from '@/components/ui/Text'
import { Mai2PortraitCropper, type PortraitCropCopy } from './Mai2PortraitCropper'

export type Mai2PortraitCopy = PortraitCropCopy & {
  title: string
  hint: string
  upload: string
  uploading: string
  uploaded: string
  uploadFailed: string
  noPortrait: string
  lastUpdated: (ts: number) => string
}

export function Mai2PortraitSettings({ copy }: { copy: Mai2PortraitCopy }) {
  const toast = useToast()
  const queryClient = useQueryClient()
  const fileRef = useRef<HTMLInputElement | null>(null)
  const [hasPortrait, setHasPortrait] = useState(false)
  const [updatedAtMs, setUpdatedAtMs] = useState(0)
  const [cropFile, setCropFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      const s = await gameApi.mai2PortraitStatus()
      setHasPortrait(s.hasPortrait)
      setUpdatedAtMs(s.updatedAtMs)
    } catch {
      // Leave the previous state; a status failure shouldn't blank the UI.
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  const cropError = useCallback((e: unknown) => {
    setErr(e instanceof Error ? e.message : copy.uploadFailed)
  }, [copy.uploadFailed])

  async function upload(file: File) {
    setErr(null)
    setBusy(true)
    try {
      await gameApi.uploadMai2Portrait(file)
      toast.add({ title: copy.uploaded, variant: 'success' })
      setCropFile(null)
      await Promise.all([reload(), queryClient.invalidateQueries({ queryKey: qk.collectiblesMai2 }), queryClient.invalidateQueries({ queryKey: ['mai2-portrait'] })])
    } catch (e) {
      setErr(e instanceof Error ? e.message : copy.uploadFailed)
    } finally {
      setBusy(false)
    }
  }

  const src = hasPortrait ? portraitImageUrl(updatedAtMs) : ''

  return (
    <section>
      <h3 className="text-app-default mb-2 text-base font-semibold">{copy.title}</h3>
      <Text className="text-app-subtle mb-3 block text-sm">{copy.hint}</Text>
      <div className="flex flex-wrap items-start gap-4">
        <div className="border-app-line bg-app-recessed flex size-28 shrink-0 items-center justify-center overflow-hidden rounded-xl border">
          {src ? (
            <img
              src={src}
              crossOrigin={imgCross(src)}
              alt=""
              className="size-full object-cover"
            />
          ) : (
            <Text className="text-app-subtle px-2 text-center text-xs">{copy.noPortrait}</Text>
          )}
        </div>
        <div className="flex min-w-40 flex-col gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/gif"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) { setErr(null); setCropFile(f) }
              e.currentTarget.value = ''
            }}
          />
          <Button disabled={busy || !!cropFile} onClick={() => fileRef.current?.click()}>
            {busy ? copy.uploading : copy.upload}
          </Button>
          {hasPortrait && updatedAtMs ? (
            <Text className="text-app-subtle text-xs">{copy.lastUpdated(updatedAtMs)}</Text>
          ) : null}
          {err ? <Text className="text-app-danger text-sm">{err}</Text> : null}
        </div>
      </div>
      {cropFile ? <Mai2PortraitCropper key={`${cropFile.name}-${cropFile.lastModified}`} file={cropFile} copy={copy} busy={busy}
        onConfirm={upload} onCancel={() => { setCropFile(null); setErr(null) }} onError={cropError} /> : null}
    </section>
  )
}
