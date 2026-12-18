import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { queryKeys } from '../../../shared/api/queryKeys.js'

// 로그인에 성공하면 사용자 정보를 캐시에 넣고 홈으로 간다(아바타 · 역할과 관계없이 모두, PRD v5 7-0).
export function useSignedIn() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  return (user) => {
    queryClient.setQueryData(queryKeys.me, user)
    queryClient.removeQueries({ queryKey: queryKeys.myAvatar })
    navigate('/home', { replace: true })
  }
}
