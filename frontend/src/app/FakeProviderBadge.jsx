import { useQuery } from '@tanstack/react-query'
import { fittingApi } from '../features/avatar/api/fittingApi.js'
import { queryKeys } from '../shared/api/queryKeys.js'
import { useMe } from '../shared/api/useMe.js'
import styles from './FakeProviderBadge.module.css'

// 개발용: 실제 서버가 가짜 피팅 모드면(FASHN 키 없음) 화면 위에 알린다. 배포 빌드와 가짜 API(VITE_API_MOCK)에서는 그리지 않는다(App.jsx).
// 다른 폴더(worktree)에서 .env 없이 서버를 켜면 FASHN을 부르지 않는데, 화면만 봐서는 알 수 없어서 둔다.
export function FakeProviderBadge() {
  const { data: me } = useMe()
  const { data } = useQuery({ queryKey: queryKeys.fitting, queryFn: fittingApi.status, enabled: Boolean(me), retry: false })
  if (data?.provider !== 'fake') return null
  return (
    <p className={styles.badge} role="status">
      개발 · 가짜 피팅 모드(FASHN을 부르지 않아요)
    </p>
  )
}
