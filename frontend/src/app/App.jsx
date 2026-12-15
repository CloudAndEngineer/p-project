import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useEffect } from 'react'
import { BrowserRouter } from 'react-router-dom'
import { isMockApi } from '../shared/api/client.js'
import { warmRealisticAvatar } from '../shared/renderer/realisticAvatar.js'
import { ToastProvider } from '../shared/ui/Toast.jsx'
import { MockMailbox } from './MockMailbox.jsx'
import { AppRoutes } from './routes.jsx'
import { EventTracking } from './EventTracking.jsx'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { refetchOnWindowFocus: false },
  },
})

export default function App() {
  // 실사 모델 사진을 미리 준비해 둔다(개발 서버 전용, 운영 빌드에서는 아무 일도 하지 않음)
  useEffect(() => warmRealisticAvatar(), [])
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ToastProvider>
          <EventTracking />
          <AppRoutes />
          {isMockApi && <MockMailbox />}
        </ToastProvider>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
