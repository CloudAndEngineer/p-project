import { useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { Button } from '../../../shared/ui/Button.jsx'
import { Screen, Spacer } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { InfoBox, StatusHeader } from '../../../shared/ui/StatusHeader.jsx'
import { useToast } from '../../../shared/ui/toastContext.js'
import text from '../../../shared/ui/text.module.css'
import { authApi } from '../api/authApi.js'
import { signupFrom } from '../model/signupFrom.js'

// 메일의 인증 링크(/verify?token=…)를 연 화면. 인증 링크는 24시간 동안 쓸 수 있다. 인증되면 로그인 화면으로 간다.
export default function VerifyLinkPage() {
  const [params] = useSearchParams()
  const token = params.get('token')
  const navigate = useNavigate()
  const toast = useToast()
  const started = useRef(false)

  // 인증만 하고 로그인 화면으로 보낸다(2026-12-19). 이메일을 채워 두고 비밀번호로 로그인하면 홈으로 간다.
  // 가입 완료(PRD v5 11-2)는 서버가 남긴다: 가입을 시작한 곳(entry · example · vote)을 함께 보낸다
  const verify = useMutation({
    mutationFn: () => authApi.verifyEmail(token, signupFrom.get()?.from ?? 'entry'),
    onSuccess: (user) => {
      signupFrom.clear()
      navigate('/login', { replace: true, state: { email: user?.email ?? '', notice: '이메일 인증이 완료됐어요. 로그인해 주세요.' } })
    },
  })
  const resend = useMutation({
    mutationFn: (email) => authApi.resendVerifyEmail(email),
    onSuccess: (_d, email) => {
      toast('새 인증 메일을 보냈어요')
      navigate('/signup/verify', { replace: true, state: { email, cooldown: Date.now() + 30_000 } })
    },
  })

  useEffect(() => {
    if (started.current || !token) return
    started.current = true
    verify.mutate()
  }, [token, verify])

  if (verify.isError || !token) {
    const email = verify.error?.details?.email
    return (
      <Screen gap={16} status>
        <StatusHeader icon="warn" title="인증 링크가 만료됐어요" titleRole="alert">
          <p className={text.lead}>인증 링크는 24시간 동안만 쓸 수 있어요. 새 메일을 받아 다시 인증해 주세요.</p>
        </StatusHeader>
        {email && <InfoBox label="받는 주소" value={email} />}
        <Spacer />
        {email ? (
          <Button loading={resend.isPending} onClick={() => resend.mutate(email)}>
            새 인증 메일 받기
          </Button>
        ) : (
          <Button onClick={() => navigate('/signup')}>회원가입으로</Button>
        )}
      </Screen>
    )
  }

  return (
    <Screen align="center" gap={14}>
      <Spinner size="large" />
      <span role="status" className={text.lead}>
        이메일 인증을 확인하고 있어요…
      </span>
    </Screen>
  )
}
