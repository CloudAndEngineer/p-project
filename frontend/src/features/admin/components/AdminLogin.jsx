import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../../shared/api/client.js'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { clearSigningOut } from '../../../shared/api/useMe.js'
import { Alert } from '../../../shared/ui/Alert.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { TextField } from '../../../shared/ui/TextField.jsx'
import { TopBar } from '../../../shared/ui/TopBar.jsx'
import text from '../../../shared/ui/text.module.css'
import { authApi } from '../../auth/api/authApi.js'

const MESSAGES = {
  empty: '이메일과 비밀번호를 입력해 주세요.',
  auth: '이메일 또는 비밀번호를 확인해 주세요.',
  locked: '로그인 시도가 너무 많아요. 잠시 후 다시 시도해 주세요.',
  unverified: '이메일 인증을 마치지 않은 계정이에요.',
  notAdmin: '운영자 계정이 아니에요. 운영자 계정으로 로그인해 주세요.',
}

// 관리자 로그인(A-1 앞). /admin에 들어왔는데 운영자 계정으로 로그인해 있지 않을 때 보인다(운영자면 바로 집계, 2026-12-18 변경).
// 로그인하면 지금 브라우저의 로그인 계정이 이 계정으로 바뀐다. 역할이 ADMIN이 아니면 집계를 열지 않는다.
export function AdminLogin() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)

  const login = useMutation({
    mutationFn: async () => {
      await authApi.login(email.trim(), password)
      return api.get('/me')
    },
    onSuccess: (user) => {
      // 계정이 바뀌었으니 앞 계정의 캐시를 지운다
      clearSigningOut()
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' })
      queryClient.setQueryData(queryKeys.me, user)
      setPassword('')
      // 운영자면 me가 바뀌어 AdminPage가 바로 집계를 연다
      if (user?.role !== 'ADMIN') setError('notAdmin')
    },
    onError: (e) => {
      setPassword('')
      setError(e.code === 'LOGIN_LOCKED' ? 'locked' : e.code === 'EMAIL_NOT_VERIFIED' ? 'unverified' : 'auth')
    },
  })

  const onSubmit = (e) => {
    e.preventDefault()
    if (login.isPending) return
    if (!email.trim() || !password) {
      setError('empty')
      return
    }
    setError(null)
    login.mutate()
  }

  return (
    <Screen gap={20}>
      <TopBar onBack={() => navigate(-1)} backLabel="이전 화면으로" />
      <h1 className={text.title}>관리자 로그인</h1>
      <p className={text.lead}>운영자 계정으로 로그인하면 KPI · 퍼널 집계를 볼 수 있어요.</p>

      <form onSubmit={onSubmit} noValidate className={text.form}>
        <TextField
          id="aem"
          label="운영자 이메일"
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="off"
          spellCheck="false"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            setError(null)
          }}
          invalid={error === 'auth'}
          describedBy="aerr"
        />
        <TextField
          id="apw"
          label="비밀번호"
          password
          autoComplete="current-password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value)
            setError(null)
          }}
          invalid={error === 'auth'}
          describedBy="aerr"
        />
        {error && (
          <Alert tone="error" id="aerr">
            {MESSAGES[error]}
          </Alert>
        )}
        <Button type="submit" loading={login.isPending}>
          {login.isPending ? '로그인 중…' : '관리자로 로그인'}
        </Button>
      </form>
    </Screen>
  )
}
