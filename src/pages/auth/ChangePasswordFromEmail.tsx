import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import * as userApi from '@/api/user'
import { useAppTexts } from '@/content/texts'
import { Alert, Button, Input, SectionCard, Text } from '@/components/ui'

export function ChangePasswordFromEmailPage() {
  const texts = useAppTexts()
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [pending, setPending] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!token) {
      setError(texts.authPages.missingToken)
      return
    }
    setPending(true)
    setError(null)
    try {
      await userApi.changePassword({ token, password })
      setDone(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : texts.common.failed)
    } finally {
      setPending(false)
    }
  }

  if (!token) {
    return (
      <SectionCard>
        <div className="space-y-3">
          <Alert tone="warning" description={texts.authPages.invalidResetLink} />
          <Link to="/reset-password" className="text-app-brand inline-block text-xs hover:underline">
            {texts.authPages.requestNewLink}
          </Link>
        </div>
      </SectionCard>
    )
  }

  return (
    <SectionCard title={texts.authPages.resetPassword}>
      {done ? (
        <Alert tone="success" description={texts.authPages.passwordUpdated} />
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-3.5">
          <label className="flex flex-col gap-1.5">
            <Text tone="subtle" className="text-xs font-medium">
              {texts.authPages.password}
            </Text>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
            />
          </label>
          {error ? <Alert tone="danger" description={error} /> : null}
          <Button type="submit" variant="primary" block loading={pending} disabled={pending}>
            {texts.authPages.submit}
          </Button>
        </form>
      )}
      <div className="border-app-line mt-5 border-t pt-4 text-xs">
        <Link to="/login" className="text-app-brand hover:underline">
          {texts.authPages.login}
        </Link>
      </div>
    </SectionCard>
  )
}
