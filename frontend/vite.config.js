import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Design Ref: §2.3-3 — API는 같은 도메인의 /api 하나. 개발 중에는 백엔드(8080)로 넘긴다.
const backend = { target: 'http://localhost:8080', xfwd: true }
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { '/api': backend },
  },
})
