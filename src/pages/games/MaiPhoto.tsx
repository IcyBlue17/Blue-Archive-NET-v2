import { useEffect, useState } from 'react'
import { EmptyState, PageHeader, SectionCard, Text } from '@/components/ui'
import { ReportModal } from '@/components/moderation/ReportModal'
import * as gameApi from '@/api/game'
import { apiUrl } from '@/lib/config'
import { imgCross, imgUrl } from '@/lib/imgSign'
import { readToken } from '@/hooks/useAuth'
import { useAppTexts } from '@/content/texts'

export function MaiPhotoPage() {
  const texts = useAppTexts()
  const [photos, setPhotos] = useState<string[]>([])
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    void gameApi
      .photos()
      .then(setPhotos)
      .catch((e) => setErr(e instanceof Error ? e.message : texts.maiPhoto.error))
  }, [texts.maiPhoto.error])

  const token = readToken()

  return (
    <div>
      <PageHeader title={texts.nav.pictures} crumbs={[{ label: texts.nav.home, href: '/home' }]} />
      {err ? <Text className="text-app-danger mb-4 block text-sm">{err}</Text> : null}
      {photos.length === 0 && !err ? (
        <SectionCard>
          <EmptyState title={texts.common.empty} />
        </SectionCard>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {photos.map((p) => {
            const u = apiUrl(`/api/v2/game/mai2/my-photo/${encodeURIComponent(p)}`)
            if (token) u.searchParams.set('token', token)
            const src = imgUrl(u.toString())
            return (
              <SectionCard key={p} padding="none" className="overflow-hidden p-3">
                <img
                  src={src}
                  crossOrigin={imgCross(src)}
                  alt={p}
                  className="border-app-line aspect-video w-full rounded-lg border object-cover"
                />
                <div className="mt-2.5 flex items-center justify-between gap-2 px-1">
                  <Text tone="muted" mono className="truncate text-xs">
                    {p}
                  </Text>
                  <ReportModal kind="photo" targetId={p} content={p} size="xs" />
                </div>
              </SectionCard>
            )
          })}
        </div>
      )}
    </div>
  )
}
