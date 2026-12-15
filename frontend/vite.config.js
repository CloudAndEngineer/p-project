import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { fashnPreview } from './fashn-preview.mjs'

// Design Ref: §2.3-3 — API는 같은 도메인의 /api 하나. 개발 중에는 백엔드(8080)로 넘긴다.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'FASHN_')
  const limit = Number(env.FASHN_AVATAR_MAX_IMAGES ?? 8)
  return {
    plugins: [
      react(),
      fashnPreview(env.FASHN_API_KEY, {
        avatars: env.FASHN_REALISTIC_AVATARS === 'true',
        maxImages: Number.isSafeInteger(limit) && limit > 0 ? Math.min(limit, 30) : 8,
      }),
    ],
    server: { proxy: { '/api': { target: 'http://localhost:8080', xfwd: true } } },
  }
})
