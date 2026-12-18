import { useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { logEvent } from '../../../shared/api/eventLog.js'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { Button } from '../../../shared/ui/Button.jsx'
import { Screen, Spacer } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { InfoBox, StatusHeader } from '../../../shared/ui/StatusHeader.jsx'
import { useToast } from '../../../shared/ui/toastContext.js'
import text from '../../../shared/ui/text.module.css'
import { authApi } from '../api/authApi.js'
import { signupFrom } from '../model/signupFrom.js'

// 메일의 인증 링크(/verify?token=…)를 연 화면. 인증 링크는 24시간 동안 쓸 수 있다.
export default function VerifyLinkPage() {
  const [params] = useSearchParams()
  const token = params.get('token')
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const started = useRef(false)

  const verify = useMutation({
    mutationFn: () => authApi.verifyEmail(token),
    onSuccess: (user) => {
      queryClient.setQueryData(queryKeys.me, user)
      // 가입 완료(PRD v5 11-2): 가입을 시작한 곳(entry · example · vote)을 함께 남긴다
      logEvent('signup_completed', { from: signupFrom.get()?.from ?? 'entry' })
      signupFrom.clear()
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

  if (verify.isSuccess) {
    const name = verify.data.nickname
    return (
      <Screen gap={16} status>
        <StatusHeader icon="done" title="이메일 인증이 완료됐어요" titleRole="status">
          <p className={text.lead}>
            {name ? `${name}님, FitMe 가입을 마쳤어요. 이제 내 아바타를 만들어 볼까요?` : 'FitMe 가입을 마쳤어요. 이제 내 아바타를 만들어 볼까요?'}
          </p>
        </StatusHeader>
        <Spacer />
        <Button onClick={() => navigate('/avatar/new', { replace: true })}>아바타 만들기</Button>
      </Screen>
    )
  }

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
