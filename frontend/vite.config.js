import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Design Ref: §2.3-3 — API는 같은 도메인의 /api 하나. 개발 중에는 백엔드(8080)로 넘긴다.
// /oauth2 · /login/oauth2는 구글 로그인(Spring Security OAuth2)의 시작 · 콜백 주소다. 같은 도메인으로 두어야 세션 쿠키가 이어진다.
const backend = { target: 'http://localhost:8080', xfwd: true }
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { '/api': backend, '/oauth2': backend, '/login/oauth2': backend },
  },
})
