import { useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Button } from '../../../shared/ui/Button.jsx'
import { Logo } from '../../../shared/ui/Logo.jsx'
import { Screen, Spacer } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { StatusHeader } from '../../../shared/ui/StatusHeader.jsx'
import { TextField } from '../../../shared/ui/TextField.jsx'
import text from '../../../shared/ui/text.module.css'
import { authApi } from '../api/authApi.js'
import styles from './ResetPasswordPage.module.css'

// 메일의 재설정 링크(/password/reset?token=…). 링크는 30분 동안 한 번만 쓸 수 있다.
export default function ResetPasswordPage() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const navigate = useNavigate()

  const check = useQuery({
    queryKey: ['resetToken', token],
    queryFn: () => authApi.checkResetToken(token),
    enabled: Boolean(token),
    retry: false,
    staleTime: Infinity,
  })

  const [done, setDone] = useState(null) // 바꾼 계정 이메일

  if (done) {
    return (
      <Screen gap={16} status>
        <StatusHeader icon="done" title="비밀번호를 변경했어요" titleRole="status">
          <p className={text.lead}>새 비밀번호로 다시 로그인해 주세요.</p>
        </StatusHeader>
        <Spacer />
        <Button onClick={() => navigate('/login', { replace: true, state: { email: done, notice: '새 비밀번호로 로그인해 주세요.' } })}>
          로그인으로 돌아가기
        </Button>
      </Screen>
    )
  }

  // 링크 확인 요청 자체가 실패한 경우(네트워크 · 서버 오류)는 만료된 링크와 구분한다
  const checkFailed = check.isError && !(check.error?.status >= 400 && check.error?.status < 500)
  if (checkFailed) {
    return (
      <Screen gap={16} status>
        <StatusHeader icon="warn" title="링크를 확인하지 못했어요" titleRole="alert">
          <p className={text.lead}>인터넷 연결을 확인하고 다시 시도해 주세요. 링크는 아직 쓸 수 있을 수 있어요.</p>
        </StatusHeader>
        <Spacer />
        <div className={text.stack}>
          <Button onClick={() => check.refetch()} loading={check.isFetching}>
            다시 시도
          </Button>
          <Button variant="ghost" size="small" onClick={() => navigate('/login')}>
            로그인으로 돌아가기
          </Button>
        </div>
      </Screen>
    )
  }
  if (!token || check.isError) {
    return (
      <Screen gap={16} status>
        <StatusHeader icon="warn" title={<span className={styles.invalidTitle}>이 링크는 더 이상 사용할 수 없어요.</span>} titleRole="alert">
          <p className={text.lead}>재설정 링크는 30분 동안 한 번만 쓸 수 있어요. 새 링크를 받아 다시 시도해 주세요.</p>
        </StatusHeader>
        <Spacer />
        <div className={text.stack}>
          <Button onClick={() => navigate('/password/forgot')}>새 링크 받기</Button>
          <Button variant="ghost" size="small" onClick={() => navigate('/login')}>
            로그인으로 돌아가기
          </Button>
        </div>
      </Screen>
    )
  }

  if (check.isPending) {
    return (
      <Screen align="center" gap={14}>
        <Spinner size="large" />
        <span role="status" className={text.lead}>
          링크를 확인하고 있어요…
        </span>
      </Screen>
    )
  }

  return <NewPasswordForm token={token} email={check.data.email} onDone={setDone} />
}

function NewPasswordForm({ token, email, onDone }) {
  const refs = { pw: useRef(null), pw2: useRef(null) }
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [tried, setTried] = useState(false)
  const errors = {
    pw: !pw ? '새 비밀번호를 입력해 주세요.' : pw.length < 8 ? '비밀번호는 8자 이상으로 입력해 주세요.' : '',
    pw2: !pw2 ? '새 비밀번호를 한 번 더 입력해 주세요.' : pw2 !== pw ? '비밀번호가 일치하지 않아요.' : '',
  }

  const reset = useMutation({
    mutationFn: () => authApi.resetPassword(token, pw),
    onSuccess: () => onDone(email),
  })

  const onSubmit = (e) => {
    e.preventDefault()
    if (reset.isPending) return
    const first = ['pw', 'pw2'].find((k) => errors[k])
    if (first) {
      setTried(true)
      setTimeout(() => refs[first].current?.focus(), 30)
      return
    }
    reset.mutate()
  }

  return (
    <Screen gap={18}>
      <Logo className={styles.logo} />
      <div className={text.titleBlock}>
        <h1 className={text.title}>새 비밀번호 만들기</h1>
        <p className={`${text.lead} ${styles.breakAll}`}>{email} 계정의 비밀번호를 바꿔요.</p>
      </div>
      <form onSubmit={onSubmit} noValidate className={text.form}>
        <TextField
          id="npw"
          ref={refs.pw}
          label="새 비밀번호"
          password
          autoComplete="new-password"
          placeholder="8자 이상"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          error={tried ? errors.pw : ''}
          hint="8자 이상으로 입력해 주세요."
        />
        <TextField
          id="npw2"
          ref={refs.pw2}
          label="새 비밀번호 확인"
          password
          autoComplete="new-password"
          placeholder="새 비밀번호를 한 번 더 입력하세요"
          value={pw2}
          onChange={(e) => setPw2(e.target.value)}
          error={tried ? errors.pw2 : ''}
        />
        {reset.isError && <p className={styles.serverError}>{reset.error.message}</p>}
        <Button type="submit" loading={reset.isPending} className={styles.submit}>
          {reset.isPending ? '변경하는 중…' : '비밀번호 변경'}
        </Button>
      </form>
    </Screen>
  )
}
