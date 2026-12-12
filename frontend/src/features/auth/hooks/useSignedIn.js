import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { queryKeys } from '../../../shared/api/queryKeys.js'

// 로그인에 성공하면 사용자 정보를 캐시에 넣고 아바타 확인 화면(/start → 홈 또는 아바타 만들기)으로 간다.
export function useSignedIn() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  return (user, { to = '/start' } = {}) => {
    queryClient.setQueryData(queryKeys.me, user)
    queryClient.removeQueries({ queryKey: queryKeys.myAvatar })
    navigate(to, { replace: true })
  }
}
