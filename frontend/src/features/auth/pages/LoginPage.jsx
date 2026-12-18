import { useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { Alert } from '../../../shared/ui/Alert.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import { Screen, Spacer } from '../../../shared/ui/Screen.jsx'
import { TextField } from '../../../shared/ui/TextField.jsx'
import { TopBar } from '../../../shared/ui/TopBar.jsx'
import { formatMinSec, useCountdown } from '../../../shared/ui/useNow.js'
import text from '../../../shared/ui/text.module.css'
import { authApi } from '../api/authApi.js'
import { useSignedIn } from '../hooks/useSignedIn.js'
import styles from './LoginPage.module.css'

// 로그인은 이메일 · 비밀번호만(PRD v5). 같은 이메일로 15분 안에 5번 틀리면 5분 동안 막힌다(서버가 판단).
export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const signedIn = useSignedIn()
  const passwordRef = useRef(null)

  const initialNotice = location.state?.notice ?? ''

  const [email, setEmail] = useState(location.state?.email ?? '')
  const [password, setPassword] = useState('')
  const [emptyTried, setEmptyTried] = useState(false)
  const [error, setError] = useState(null) // 'auth' | 'unverified'
  const [notice, setNotice] = useState(initialNotice)
  const [locks, setLocks] = useState({}) // { email: lockedUntil(ms) }

  const key = email.trim().toLowerCase()
  const lockedUntil = locks[key] ?? 0
  const lock = useCountdown(lockedUntil)
  const locked = lock.running
  // 제한 시간이 끝나면 다시 로그인할 수 있다고 알려 준다.
  const shownNotice = notice || (lock.ended ? '이제 다시 로그인할 수 있어요.' : '')

  const login = useMutation({
    mutationFn: () => authApi.login(email.trim(), password),
    onSuccess: (user) => signedIn(user),
    onError: (e) => {
      setPassword('')
      if (e.code === 'LOGIN_LOCKED') {
        setError(null)
        setLocks((prev) => ({ ...prev, [key]: Number(e.details.lockedUntil) }))
      } else if (e.code === 'EMAIL_NOT_VERIFIED') {
        setError('unverified')
      } else {
        setError('auth')
        setTimeout(() => passwordRef.current?.focus(), 30)
      }
    },
  })

  const onSubmit = (e) => {
    e.preventDefault()
    if (login.isPending || locked) return
    if (!key || !password) {
      setEmptyTried(true)
      setError(null)
      return
    }
    setEmptyTried(false)
    setError(null)
    setNotice('')
    if (lock.ended) setLocks(({ [key]: _ended, ...rest }) => rest)
    login.mutate()
  }

  const emailEmpty = emptyTried && !email.trim()
  const passwordEmpty = emptyTried && !password

  return (
    <Screen gap={20}>
      <TopBar onBack={() => navigate('/')} backLabel="첫 화면으로" />
      <h1 className={text.title}>FitMe에 로그인</h1>
      {shownNotice && <Alert>{shownNotice}</Alert>}

      <form onSubmit={onSubmit} noValidate className={text.form}>
        <TextField
          id="lem"
          label="이메일"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="off"
          spellCheck="false"
          placeholder="name@example.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            setError(null)
            setNotice('')
          }}
          error={emailEmpty ? '이메일을 입력해 주세요.' : ''}
          invalid={error === 'auth'}
          describedBy="lerr"
        />
        <TextField
          id="lpw"
          ref={passwordRef}
          label="비밀번호"
          password
          autoComplete="current-password"
          placeholder="비밀번호"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value)
            setError(null)
          }}
          error={passwordEmpty ? '비밀번호를 입력해 주세요.' : ''}
          invalid={error === 'auth'}
          describedBy="lerr"
          below={
            <Link to="/password/forgot" state={{ email: email.trim() }} className={styles.forgot}>
              비밀번호를 잊으셨나요?
            </Link>
          }
        />

        {error === 'auth' && !locked && (
          <Alert tone="error" id="lerr">
            이메일 또는 비밀번호를 확인해 주세요.
          </Alert>
        )}
        {error === 'unverified' && (
          <Alert tone="error" id="lerr">
            이메일 인증을 아직 마치지 않았어요. 가입할 때 받은 메일의 링크를 눌러 주세요.
          </Alert>
        )}
        {locked && (
          <Alert tone="error" id="lerr">
            <span>로그인 시도가 너무 많아요. 잠시 후 다시 시도해 주세요.</span>
            <span className={styles.lockDetail}>
              남은 시간 <b className={styles.tabular}>{formatMinSec(lock.remaining)}</b>
            </span>
          </Alert>
        )}

        <Button type="submit" loading={login.isPending} inactive={locked} className={styles.submit}>
          {login.isPending ? '로그인 중…' : locked ? `${formatMinSec(lock.remaining)} 후 다시 시도` : '로그인'}
        </Button>
      </form>

      <Spacer />
      <div className={text.linkRow}>
        처음이신가요?<Link to="/signup">회원가입</Link>
      </div>
    </Screen>
  )
}
