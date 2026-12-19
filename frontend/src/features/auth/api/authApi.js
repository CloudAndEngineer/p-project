// 로그인은 이메일 · 비밀번호만(PRD v5). 경로는 백엔드 auth 모듈(AuthController)과 같다.
import { api } from '../../../shared/api/client.js'
import { visitKey } from '../../../shared/api/eventLog.js'

export const authApi = {
  login: (email, password) => api.post('/auth/login', { email, password }),
  logout: () => api.post('/auth/logout'),
  // visitKey: 인증 메일을 다른 기기에서 열어도 관리자 집계가 한 사람으로 세게 한다(PRD v5 11-2 signup_requested)
  signup: (form) => api.post('/auth/signup', { ...form, visitKey: visitKey() }),
  // 인증만 하고 로그인하지 않는다(2026-12-19). 가입 완료 이벤트는 서버가 남긴다(visitKey · from: 가입을 시작한 곳)
  verifyEmail: (token, from) => api.post('/auth/email/verify', { token, visitKey: visitKey(), from }),
  resendVerifyEmail: (email) => api.post('/auth/email/verify/resend', { email }),
  requestPasswordReset: (email) => api.post('/auth/password/forgot', { email }),
  checkResetToken: (token) => api.get(`/auth/password/reset/${encodeURIComponent(token)}`),
  resetPassword: (token, password) => api.post('/auth/password/reset', { token, password }),
  // 투표에서 온 방문자(PRD v5 7-5 가입 유도): 공유 링크 ID(ref)로 투표 주인 닉네임을 읽는다
  shareOwner: (ref) => api.get(`/share/${encodeURIComponent(ref)}`).then((p) => ({ ownerNickname: p.ownerNickname ?? '' })),
}

export const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
