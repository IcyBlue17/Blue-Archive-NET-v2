import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Turnstile } from '@marsidev/react-turnstile'
import { TURNSTILE_SITE_KEY } from '@/lib/config'
import * as userApi from '@/api/user'
import { useAppTexts } from '@/content/texts'
import { Alert, Button, Input, SectionCard, Text } from '@/components/ui'

export function ResetPasswordPage() {
  const texts = useAppTexts()
  const [email, setEmail] = useState('')
  const [turnstile, setTurnstile] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setMessage(null)
    setPending(true)
    try {
      await userApi.resetPassword({
        email,
        turnstile: turnstile || 'dev-bypass',
      })
      setMessage(texts.authPages.resetMailSent)
    } catch (err) {
      setError(err instanceof Error ? err.message : texts.authPages.requestFailed)
    } finally {
      setPending(false)
    }
  }

  return (
    <SectionCard title={texts.authPages.resetPassword}>
      <form onSubmit={onSubmit} className="flex flex-col gap-3.5">
        <label className="flex flex-col gap-1.5">
          <Text tone="subtle" className="text-xs font-medium">
            {texts.authPages.email}
          </Text>
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        {TURNSTILE_SITE_KEY ? <Turnstile siteKey={TURNSTILE_SITE_KEY} onSuccess={setTurnstile} /> : null}
        {message ? <Alert tone="success" description={message} /> : null}
        {error ? <Alert tone="danger" description={error} /> : null}
        <Button
          type="submit"
          variant="primary"
          block
          loading={pending}
          disabled={pending || (!!TURNSTILE_SITE_KEY && !turnstile)}
        >
          {texts.authPages.submit}
        </Button>
      </form>
      <div className="border-app-line mt-5 border-t pt-4 text-xs">
        <Link to="/login" className="text-app-brand hover:underline">
          {texts.authPages.back}
        </Link>
      </div>
    </SectionCard>
  )
}
