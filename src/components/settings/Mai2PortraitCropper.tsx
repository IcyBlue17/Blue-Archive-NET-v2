import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui'

export type PortraitCropCopy = {
  cropTitle: string
  cropHint: string
  zoom: string
  horizontal: string
  vertical: string
  confirmCrop: string
  cancelCrop: string
}

const clamp = (n: number) => Math.max(0, Math.min(1, n))

export function Mai2PortraitCropper({ file, copy, busy, onConfirm, onCancel, onError }: {
  file: File
  copy: PortraitCropCopy
  busy: boolean
  onConfirm: (file: File) => Promise<void>
  onCancel: () => void
  onError: (error: unknown) => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const drag = useRef<{ id: number; x: number; y: number } | null>(null)
  const [image, setImage] = useState<HTMLImageElement | null>(null)
  const [zoom, setZoom] = useState(1)
  const [position, setPosition] = useState({ x: 0.5, y: 0.5 })
  const [encoding, setEncoding] = useState(false)
  const disabled = busy || encoding

  useEffect(() => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    let active = true
    img.onload = () => { if (active) setImage(img) }
    img.onerror = () => { if (active) onError(new Error('Unable to decode image')) }
    img.src = url
    return () => { active = false; URL.revokeObjectURL(url) }
  }, [file, onError])

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx || !image) return
    const side = Math.min(image.naturalWidth, image.naturalHeight) / zoom
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, 512, 512)
    ctx.drawImage(image, (image.naturalWidth - side) * position.x,
      (image.naturalHeight - side) * position.y, side, side, 0, 0, 512, 512)
  }, [image, zoom, position])

  async function confirm() {
    if (!canvas.current || !image || disabled) return
    setEncoding(true)
    try {
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.current!.toBlob((result) => result ? resolve(result) : reject(new Error('JPEG encoding failed')), 'image/jpeg', 0.92)
      })
      await onConfirm(new File([blob], 'portrait.jpg', { type: 'image/jpeg' }))
    } catch (error) { onError(error) }
    finally { setEncoding(false) }
  }

  return <div className="mt-4 flex max-w-sm flex-col gap-3">
    <h4 className="text-app-default font-semibold">{copy.cropTitle}</h4>
    <p className="text-app-subtle text-sm">{copy.cropHint}</p>
    <canvas ref={canvas} width={512} height={512}
      aria-label={copy.cropTitle}
      className="border-app-line aspect-square w-full touch-none rounded-xl border"
      style={{ cursor: disabled ? 'wait' : 'grab' }}
      onPointerDown={(event) => {
        if (disabled || !image) return
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerMove={(event) => {
        const last = drag.current
        if (!last || last.id !== event.pointerId || !image || disabled) return
        const width = event.currentTarget.getBoundingClientRect().width
        const side = Math.min(image.naturalWidth, image.naturalHeight) / zoom
        const dx = (event.clientX - last.x) / width * side
        const dy = (event.clientY - last.y) / width * side
        setPosition((p) => ({
          x: clamp(p.x - dx / Math.max(1, image.naturalWidth - side)),
          y: clamp(p.y - dy / Math.max(1, image.naturalHeight - side)),
        }))
        drag.current = { id: last.id, x: event.clientX, y: event.clientY }
      }}
      onPointerUp={(event) => { if (drag.current?.id === event.pointerId) drag.current = null }}
      onPointerCancel={(event) => { if (drag.current?.id === event.pointerId) drag.current = null }}
      onLostPointerCapture={(event) => { if (drag.current?.id === event.pointerId) drag.current = null }}
    />
    <label className="text-app-default flex flex-col gap-1 text-sm">{copy.zoom}
      <input type="range" className="accent-app-brand cursor-pointer" min={1} max={4} step={0.01} value={zoom} disabled={disabled || !image}
        onChange={(e) => setZoom(Number(e.target.value))} />
    </label>
    {(['x', 'y'] as const).map((axis) => <label key={axis} className="text-app-default flex flex-col gap-1 text-sm">
      {axis === 'x' ? copy.horizontal : copy.vertical}
      <input type="range" className="accent-app-brand cursor-pointer" min={0} max={1} step={0.001} value={position[axis]} disabled={disabled || !image}
        onChange={(e) => setPosition((p) => ({ ...p, [axis]: Number(e.target.value) }))} />
    </label>)}
    <div className="flex flex-wrap gap-2">
      <Button variant="primary" disabled={disabled || !image} loading={disabled} onClick={() => void confirm()}>{copy.confirmCrop}</Button>
      <Button variant="outline" disabled={disabled} onClick={onCancel}>{copy.cancelCrop}</Button>
    </div>
  </div>
}
