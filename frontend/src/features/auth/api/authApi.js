// 로그인 방식(D-06)이 정해지기 전의 초안 경로. 백엔드 auth 모듈과 함께 확정한다.
import { api, isMockApi } from '../../../shared/api/client.js'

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

  // 소셜 로그인은 제공자 화면으로 이동했다가 돌아온다(Spring Security OAuth2 Client 기본 경로).
  // 취소하면 /login?oauthError=cancelled&provider=google 로 돌아오는 것을 전제로 한다.
  async startSocialLogin(provider) {
    if (isMockApi) return api.post(`/auth/oauth/${provider}`)
    window.location.assign(`/oauth2/authorization/${provider}`)
    return new Promise(() => {})
  },
}

export const PROVIDER_NAMES = { google: 'Google' }

export const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
