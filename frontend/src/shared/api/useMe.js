import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from './client.js'
import { queryKeys } from './queryKeys.js'
import { clearDeviceDrafts } from '../storage/drafts.js'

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

// 로그아웃 직후 표시. 화면 이동(라우터의 transition)이 그려지기 전에 로그인 정보가 먼저 지워지면
// 보호된 화면이 /login으로 보내 버린다. 이 표시가 있으면 로그인 필요 화면은 첫 화면(/)으로 보낸다. 다시 로그인하면 지운다.
let signingOut = false
export const isSigningOut = () => signingOut
export const clearSigningOut = () => {
  signingOut = false
}

// 로그아웃: 여러 화면(세션, 홈)에서 쓰므로 shared에 둔다.
export function useLogout({ onSuccess } = {}) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => api.post('/auth/logout'),
    onSuccess: () => {
      // 먼저 화면을 옮겨야 로그인 필요 화면이 /login으로 보내지 않는다.
      signingOut = true
      onSuccess?.()
      queryClient.setQueryData(queryKeys.me, null)
      queryClient.removeQueries({ queryKey: queryKeys.myAvatar })
      // 이 기기에 둔 값(최근 지역 · ② 보완 칩 · 아바타 · 넣던 옷 이어 하기)은 로그아웃하면 지운다(F-16 · F-17)
      clearDeviceDrafts()
      // 로그인한 사용자의 캐시(세션 · 추천 · 투표 · 작업 · 공유 링크 등)를 모두 지운다. me 값은 위에서 null로 이미 바꿨다
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' })
    },
  })
}
