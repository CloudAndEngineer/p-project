// 로그인은 이메일 · 비밀번호만(PRD v5). 경로는 백엔드 auth 모듈(AuthController)과 같다.
import { api } from '../../../shared/api/client.js'

export const authApi = {
  login: (email, password) => api.post('/auth/login', { email, password }),
  logout: () => api.post('/auth/logout'),
  signup: (form) => api.post('/auth/signup', form),
  verifyEmail: (token) => api.post('/auth/email/verify', { token }),
  resendVerifyEmail: (email) => api.post('/auth/email/verify/resend', { email }),
  requestPasswordReset: (email) => api.post('/auth/password/forgot', { email }),
  checkResetToken: (token) => api.get(`/auth/password/reset/${encodeURIComponent(token)}`),
  resetPassword: (token, password) => api.post('/auth/password/reset', { token, password }),
  // 투표에서 온 방문자(PRD v5 7-5 가입 유도): 공유 링크 ID(ref)로 투표 주인 닉네임을 읽는다
  shareOwner: (ref) => api.get(`/share/${encodeURIComponent(ref)}`).then((p) => ({ ownerNickname: p.ownerNickname ?? '' })),
}

export const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
