import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from './client.js'
import { queryKeys } from './queryKeys.js'

// 로그인한 사용자. 로그인하지 않았으면 data가 null이다.
export function useMe() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: async () => {
      try {
        return await api.get('/me')
      } catch (e) {
        if (e instanceof ApiError && e.code === 'UNAUTHENTICATED') return null
        throw e
      }
    },
    staleTime: 60_000,
  })
}

// 로그아웃: 여러 화면(세션, 홈)에서 쓰므로 shared에 둔다.
export function useLogout({ onSuccess } = {}) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => api.post('/auth/logout'),
    onSuccess: () => {
      // 먼저 화면을 옮겨야 로그인 필요 화면이 /login으로 보내지 않는다.
      onSuccess?.()
      queryClient.setQueryData(queryKeys.me, null)
      queryClient.removeQueries({ queryKey: queryKeys.myAvatar })
      // 최근 확정 지역은 기기에 저장하고 로그아웃하면 지운다(코디 준비 2-1S).
      localStorage.removeItem('fitme-recent-regions')
    },
  })
}
