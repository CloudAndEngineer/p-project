import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { Button } from '../../../shared/ui/Button.jsx'
import { Screen, Spacer } from '../../../shared/ui/Screen.jsx'
import { InfoBox, StatusHeader } from '../../../shared/ui/StatusHeader.jsx'
import { TopBar } from '../../../shared/ui/TopBar.jsx'
import { useToast } from '../../../shared/ui/toastContext.js'
import text from '../../../shared/ui/text.module.css'
import { authApi } from '../api/authApi.js'
import { useResendCooldown } from '../hooks/useResendCooldown.js'

// 가입 여부와 관계없이 같은 안내를 보여 준다(가입된 이메일인지 드러내지 않음).
export default function ResetSentPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()
  const email = location.state?.email
  const cooldown = useResendCooldown()

  const resend = useMutation({
    mutationFn: () => authApi.requestPasswordReset(email),
    onSuccess: () => {
      cooldown.start()
      toast('재설정 메일을 다시 보냈어요')
    },
  })

  if (!email) return <Navigate to="/password/forgot" replace />

  return (
    <Screen gap={16}>
      <TopBar onBack={() => navigate('/login')} backLabel="로그인으로" />
      <StatusHeader icon="mail" title="메일을 확인해 주세요" withLogo={false} />
      <InfoBox label="입력한 주소" value={email} />
      <p role="status" className={text.lead}>
        가입된 이메일이라면 비밀번호 재설정 링크를 보내드려요.
      </p>
      <Spacer />
      <div className={text.stack}>
        <Button onClick={() => navigate('/login', { state: { email } })}>로그인으로 돌아가기</Button>
        <Button variant="outline" size="medium" inactive={cooldown.active} loading={resend.isPending} onClick={() => resend.mutate()}>
          {cooldown.active ? `메일 다시 보내기 (${cooldown.seconds}초)` : '메일 다시 보내기'}
        </Button>
        <Button variant="ghost" size="small" onClick={() => navigate('/password/forgot', { state: { email } })}>
          이메일 주소 바꾸기
        </Button>
      </div>
    </Screen>
  )
}
