import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { Button } from '../../../shared/ui/Button.jsx'
import { Screen, Spacer } from '../../../shared/ui/Screen.jsx'
import { TextField } from '../../../shared/ui/TextField.jsx'
import { TopBar } from '../../../shared/ui/TopBar.jsx'
import text from '../../../shared/ui/text.module.css'
import { authApi, isEmail } from '../api/authApi.js'
import { LegalSheet } from '../components/LegalSheet.jsx'
import { signupFrom, signupFromParams, signupQuery } from '../model/signupFrom.js'
import styles from './SignupPage.module.css'

const ORDER = ['nickname', 'email', 'password', 'password2']

function validate(form, takenEmail) {
  const email = form.email.trim()
  return {
    nickname: '',
    email: !email
      ? '이메일을 입력해 주세요.'
      : !isEmail(email)
        ? '이메일 형식을 확인해 주세요. 예: name@example.com'
        : takenEmail === email.toLowerCase()
          ? '이미 가입된 이메일이에요. 로그인해 주세요.'
          : '',
    password: !form.password ? '비밀번호를 입력해 주세요.' : form.password.length < 8 ? '비밀번호는 8자 이상으로 입력해 주세요.' : '',
    password2: !form.password2 ? '비밀번호를 한 번 더 입력해 주세요.' : form.password2 !== form.password ? '비밀번호가 일치하지 않아요.' : '',
  }
}

export default function SignupPage() {
  const navigate = useNavigate()
  const location = useLocation()
  // 가입을 시작한 곳(PRD v5 11-2 from). 인증 링크를 거쳐 signup_completed에 남기려고 가입 요청이 성공하면 이 기기에 둔다.
  const [params] = useSearchParams()
  const origin = signupFromParams(params)
  const refs = { nickname: useRef(null), email: useRef(null), password: useRef(null), password2: useRef(null) }
  // "이메일 주소 바꾸기"로 돌아오면 입력값이 남아 있다.
  const [form, setForm] = useState(() => ({ nickname: '', email: '', password: '', password2: '', ...location.state?.form }))
  const [tried, setTried] = useState(false)
  const [takenEmail, setTakenEmail] = useState(null)
  const [doc, setDoc] = useState(null)

  // "이메일 주소 바꾸기"로 돌아오면 이메일 입력란을 선택해 둔다.
  const focusOnArrive = location.state?.focus
  useEffect(() => {
    if (focusOnArrive) setTimeout(() => refs[focusOnArrive].current?.select(), 80)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusOnArrive])

  const errors = validate(form, takenEmail)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const focus = (k) => setTimeout(() => refs[k].current?.focus(), 30)

  const signup = useMutation({
    mutationFn: () => authApi.signup({ nickname: form.nickname.trim(), email: form.email.trim(), password: form.password }),
    onSuccess: () => {
      signupFrom.save(origin)
      navigate('/signup/verify', { state: { email: form.email.trim(), nickname: form.nickname.trim(), form, query: signupQuery(origin) } })
    },
    onError: (e) => {
      if (e.code === 'EMAIL_TAKEN') {
        setTakenEmail(form.email.trim().toLowerCase())
        focus('email')
      }
    },
  })

  const onSubmit = (e) => {
    e.preventDefault()
    if (signup.isPending) return
    setTried(true)
    const first = ORDER.find((k) => errors[k])
    if (first) {
      focus(first)
      return
    }
    signup.mutate()
  }

  const err = (k) => (tried ? errors[k] : '')
  const openDoc = (name) => (e) => {
    e.preventDefault()
    setDoc(name)
  }

  return (
    <Screen gap={18}>
      <TopBar onBack={() => navigate(origin.from === 'vote' ? `/${signupQuery(origin)}` : '/')} backLabel="첫 화면으로" />
      <h1 className={text.title}>FitMe 회원가입</h1>
      <form onSubmit={onSubmit} noValidate className={text.form}>
        <TextField
          id="snick"
          ref={refs.nickname}
          label="닉네임 (선택)"
          autoComplete="nickname"
          placeholder="예: 민지"
          value={form.nickname}
          onChange={set('nickname')}
          hint="FitMe에서 사용할 이름이에요."
        />
        <TextField
          id="sem"
          ref={refs.email}
          label="이메일"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="off"
          spellCheck="false"
          placeholder="name@example.com"
          value={form.email}
          onChange={set('email')}
          error={err('email')}
        />
        <TextField
          id="spw"
          ref={refs.password}
          label="비밀번호"
          password
          autoComplete="new-password"
          placeholder="8자 이상"
          value={form.password}
          onChange={set('password')}
          error={err('password')}
        />
        <TextField
          id="spw2"
          ref={refs.password2}
          label="비밀번호 확인"
          password
          autoComplete="new-password"
          placeholder="비밀번호를 한 번 더 입력하세요"
          value={form.password2}
          onChange={set('password2')}
          error={err('password2')}
        />
        <Button type="submit" loading={signup.isPending} className={styles.submit}>
          {signup.isPending ? '가입하는 중…' : '회원가입'}
        </Button>
        <p className={styles.consent}>
          서비스 가입 시{' '}
          <a href="#terms" onClick={openDoc('terms')}>
            이용약관
          </a>{' '}
          및{' '}
          <a href="#privacy" onClick={openDoc('privacy')}>
            개인정보 처리방침
          </a>
          에 동의하게 돼요.
        </p>
      </form>
      <Spacer min={4} />
      <div className={text.linkRow}>
        이미 계정이 있나요?<Link to="/login">로그인</Link>
      </div>
      {doc && <LegalSheet doc={doc} onClose={() => setDoc(null)} />}
    </Screen>
  )
}
