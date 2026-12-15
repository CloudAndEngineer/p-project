import { useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { Alert } from '../../../shared/ui/Alert.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import { Screen, Spacer } from '../../../shared/ui/Screen.jsx'
import { TextField } from '../../../shared/ui/TextField.jsx'
import { TopBar } from '../../../shared/ui/TopBar.jsx'
import text from '../../../shared/ui/text.module.css'
import { authApi, isEmail } from '../api/authApi.js'

export default function ForgotPasswordPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const inputRef = useRef(null)
  const [email, setEmail] = useState(location.state?.email ?? '')
  const [tried, setTried] = useState(false)

  const trimmed = email.trim()
  const error = !trimmed ? '이메일을 입력해 주세요.' : !isEmail(trimmed) ? '이메일 형식을 확인해 주세요. 예: name@example.com' : ''

  const send = useMutation({
    mutationFn: () => authApi.requestPasswordReset(trimmed),
    onSuccess: () => navigate('/password/forgot/sent', { state: { email: trimmed } }),
  })

  const onSubmit = (e) => {
    e.preventDefault()
    if (send.isPending) return
    if (error) {
      setTried(true)
      setTimeout(() => inputRef.current?.select(), 30)
      return
    }
    setTried(false)
    send.mutate()
  }

  return (
    <Screen gap={18}>
      <TopBar onBack={() => navigate('/login')} backLabel="로그인으로" />
      <div className={text.titleBlock}>
        <h1 className={text.title}>비밀번호 재설정</h1>
        <p className={text.lead}>가입한 이메일을 입력하면 재설정 링크를 보내드려요.</p>
      </div>
      <form onSubmit={onSubmit} noValidate className={text.form}>
        <TextField
          id="rem"
          ref={inputRef}
          label="이메일"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="off"
          spellCheck="false"
          placeholder="name@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={tried ? error : ''}
        />
        {send.isError && (
          <Alert tone="error">재설정 링크를 보내지 못했어요. 잠시 후 다시 시도해 주세요.</Alert>
        )}
        <Button type="submit" loading={send.isPending}>
          {send.isPending ? '보내는 중…' : send.isError ? '다시 보내기' : '재설정 링크 보내기'}
        </Button>
      </form>
      <Spacer />
      <div className={text.linkRow}>
        <Link to="/login">로그인으로 돌아가기</Link>
      </div>
    </Screen>
  )
}
