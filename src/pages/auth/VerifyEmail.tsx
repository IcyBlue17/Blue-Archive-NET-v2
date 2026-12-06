import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import * as userApi from '@/api/user'
import { useAppTexts } from '@/content/texts'
import { Alert, SectionCard, Spinner, Text } from '@/components/ui'

export function VerifyEmailPage() {
  const texts = useAppTexts()
  const [params] = useSearchParams()
  const token = params.get('token') ?? params.get('code') ?? ''
  const [status, setStatus] = useState<'loading' | 'ok' | 'err'>('loading')
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (!token) {
      setStatus('err')
      setMsg(texts.authPages.missingVerifyParams)
      return
    }
    void userApi
      .confirmEmail(token)
      .then(() => {
        setStatus('ok')
        setMsg(texts.authPages.emailVerified)
      })
      .catch((e) => {
        setStatus('err')
        setMsg(e instanceof Error ? e.message : texts.authPages.verifyFailed)
      })
  }, [
    texts.authPages.emailVerified,
    texts.authPages.missingVerifyParams,
    texts.authPages.verifyFailed,
    token,
  ])

  return (
    <SectionCard title={texts.authPages.verifyEmail}>
      {status === 'loading' ? (
        <div className="flex items-center gap-3 py-2">
          <Spinner size="sm" />
          <Text tone="subtle" className="text-sm">
            {texts.common.working}
          </Text>
        </div>
      ) : status === 'ok' ? (
        <Alert tone="success" description={msg} />
      ) : (
        <Alert tone="danger" description={msg} />
      )}
      <div className="border-app-line mt-5 border-t pt-4 text-xs">
        <Link to="/login" className="text-app-brand hover:underline">
          {texts.authPages.login}
        </Link>
      </div>
    </SectionCard>
  )
}
