import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import { isMockApi } from '../shared/api/client.js'
import { ToastProvider } from '../shared/ui/Toast.jsx'
import { MockMailbox } from './MockMailbox.jsx'
import { AppRoutes } from './routes.jsx'
import { EventTracking } from './EventTracking.jsx'
import { FakeProviderBadge } from './FakeProviderBadge.jsx'
import { PersonModelWatcher } from './PersonModelWatcher.jsx'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { refetchOnWindowFocus: false },
  },
})

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ToastProvider>
          <EventTracking />
          <PersonModelWatcher />
          <AppRoutes />
          {isMockApi && <MockMailbox />}
          {import.meta.env.DEV && !isMockApi && <FakeProviderBadge />}
        </ToastProvider>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
