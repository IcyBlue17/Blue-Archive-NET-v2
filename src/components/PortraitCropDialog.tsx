import { useEffect, useRef, useState } from 'react'
import { useI18n } from '@/lib/i18n'
import { Button, Dialog } from '@/components/ui'

const clamp = (n: number) => Math.max(0, Math.min(1, n))
const SIZE = 512

/**
 * Square crop before uploading a maimai portrait, ported from the old frontend's
 * Mai2PortraitCropper. The backend caps uploads at 300 KB, so a raw phone photo
 * fails; this re-encodes a 512x512 JPEG.
 */
export function PortraitCropDialog({
  file,
  busy,
  onConfirm,
  onClose,
}: {
  file: File | null
  busy: boolean
  onConfirm: (file: File) => void
  onClose: () => void
}) {
  const { bi } = useI18n()
  const canvas = useRef<HTMLCanvasElement>(null)
  const drag = useRef<{ id: number; x: number; y: number } | null>(null)
  const [image, setImage] = useState<HTMLImageElement | null>(null)
  const [zoom, setZoom] = useState(1)
  const [pos, setPos] = useState({ x: 0.5, y: 0.5 })
  const [error, setError] = useState('')

  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    const img = new Image()
    let active = true
    img.onload = () => {
      if (!active) return
      setImage(img)
      setZoom(1)
      setPos({ x: 0.5, y: 0.5 })
      setError('')
    }
    img.onerror = () => {
      if (active) setError(bi('无法读取这张图片', 'Unable to read this image'))
    }
    img.src = url
    return () => {
      active = false
      URL.revokeObjectURL(url)
    }
  }, [file, bi])

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx || !image) return
    const side = Math.min(image.naturalWidth, image.naturalHeight) / zoom
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, SIZE, SIZE)
    ctx.drawImage(image, (image.naturalWidth - side) * pos.x, (image.naturalHeight - side) * pos.y, side, side, 0, 0, SIZE, SIZE)
  }, [image, zoom, pos])

  const confirm = () => {
    if (!canvas.current || !image || busy) return
    canvas.current.toBlob(
      (blob) => {
        if (!blob) {
          setError(bi('图片编码失败', 'Encoding failed'))
          return
        }
        onConfirm(new File([blob], 'portrait.jpg', { type: 'image/jpeg' }))
      },
      'image/jpeg',
      0.9,
    )
  }

  return (
    <Dialog
      open={file != null}
      onClose={onClose}
      title={bi('裁剪头像', 'Crop portrait')}
      size="sm"
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose} disabled={busy}>
            {bi('取消', 'Cancel')}
          </Button>
          <Button variant="primary" size="sm" onClick={confirm} loading={busy} disabled={!image}>
            {bi('裁剪并上传', 'Crop & upload')}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <p className="text-xs text-fg-subtle">
          {bi('拖动图片调整位置，或用下面的滑块微调。方框里的就是上传后的头像。', 'Drag to reposition or use the sliders. The square is what gets uploaded.')}
        </p>
        <canvas
          ref={canvas}
          width={SIZE}
          height={SIZE}
          className="aspect-square w-full touch-none rounded-lg border border-border"
          style={{ cursor: busy ? 'wait' : 'grab' }}
          onPointerDown={(e) => {
            if (busy || !image) return
            drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            const last = drag.current
            if (!last || last.id !== e.pointerId || !image) return
            const width = e.currentTarget.getBoundingClientRect().width
            const side = Math.min(image.naturalWidth, image.naturalHeight) / zoom
            const dx = ((e.clientX - last.x) / width) * side
            const dy = ((e.clientY - last.y) / width) * side
            setPos((p) => ({
              x: clamp(p.x - dx / Math.max(1, image.naturalWidth - side)),
              y: clamp(p.y - dy / Math.max(1, image.naturalHeight - side)),
            }))
            drag.current = { id: last.id, x: e.clientX, y: e.clientY }
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        />
        {error ? <p className="text-xs text-danger">{error}</p> : null}
        <label className="flex flex-col gap-1 text-xs text-fg-muted">
          {bi('缩放', 'Zoom')}
          <input type="range" min={1} max={4} step={0.01} value={zoom} disabled={!image} className="accent-accent" onChange={(e) => setZoom(Number(e.target.value))} />
        </label>
        {(['x', 'y'] as const).map((axis) => (
          <label key={axis} className="flex flex-col gap-1 text-xs text-fg-muted">
            {axis === 'x' ? bi('水平位置', 'Horizontal') : bi('垂直位置', 'Vertical')}
            <input
              type="range"
              min={0}
              max={1}
              step={0.001}
              value={pos[axis]}
              disabled={!image}
              className="accent-accent"
              onChange={(e) => setPos((p) => ({ ...p, [axis]: Number(e.target.value) }))}
            />
          </label>
        ))}
      </div>
    </Dialog>
  )
}
