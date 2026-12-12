import { useQuery } from '@tanstack/react-query'
import { api, ApiError } from './client.js'
import { queryKeys } from './queryKeys.js'

// 내 아바타 선택값. 아직 없으면 null. 세션·결과 화면처럼 여러 기능이 그림을 그리므로 shared에 둔다.
export async function fetchMyAvatar() {
  try {
    return await api.get('/me/avatar')
  } catch (e) {
    if (e instanceof ApiError && e.code === 'NOT_FOUND') return null
    throw e
  }
}

export function useMyAvatar() {
  return useQuery({ queryKey: queryKeys.myAvatar, queryFn: fetchMyAvatar, staleTime: 60_000 })
}
