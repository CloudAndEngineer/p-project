import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { Button } from '../../../shared/ui/Button.jsx'
import { Screen, Spacer } from '../../../shared/ui/Screen.jsx'
import { InfoBox, StatusHeader } from '../../../shared/ui/StatusHeader.jsx'
import { useToast } from '../../../shared/ui/toastContext.js'
import text from '../../../shared/ui/text.module.css'
import { authApi } from '../api/authApi.js'
import { useResendCooldown } from '../hooks/useResendCooldown.js'

// 가입 직후: 인증 메일을 보냈다는 안내
export default function VerifySentPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()
  const email = location.state?.email
  const cooldown = useResendCooldown(location.state?.cooldown)
  const [form] = useState(location.state?.form)

  const resend = useMutation({
    mutationFn: () => authApi.resendVerifyEmail(email),
    onSuccess: () => {
      cooldown.start()
      toast('인증 메일을 다시 보냈어요')
    },
  })

  if (!email) return <Navigate to="/signup" replace />

  return (
    <Screen gap={16} status>
      <StatusHeader icon="mail" title="이메일을 확인해 주세요" />
      <InfoBox label="받는 주소" value={email} />
      <p role="status" className={text.lead}>
        인증 메일을 보냈어요. 메일의 링크를 눌러 가입을 완료해 주세요.
      </p>
      <Spacer />
      <div className={text.stack}>
        <Button variant="outline" size="medium" inactive={cooldown.active} loading={resend.isPending} onClick={() => resend.mutate()}>
          {cooldown.active ? `메일 다시 보내기 (${cooldown.seconds}초)` : '메일 다시 보내기'}
        </Button>
        <Button variant="ghost" size="small" onClick={() => navigate(`/signup${location.state?.query ?? ''}`, { state: { form, focus: 'email' } })}>
          이메일 주소 바꾸기
        </Button>
        <span className={text.small}>메일이 안 보이면 스팸함도 확인해 주세요.</span>
      </div>
    </Screen>
  )
}
