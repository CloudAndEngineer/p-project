import { useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { useToast } from '../../../shared/ui/toastContext.js'
import { sessionApi } from '../api/sessionApi.js'

// 새 코디 추천: 코디 추천 세션을 만들고 기존 코디 준비(입력) 흐름으로 간다.
// from: 입력 화면의 뒤로 가기가 돌아갈 화면(홈 또는 코디 탭)
export function useStartCoordi(from) {
  const navigate = useNavigate()
  const toast = useToast()
  return useMutation({
    mutationFn: () => sessionApi.create('RECOMMEND'),
    onSuccess: (s) => navigate(`/sessions/${s.sessionId}/input`, { state: { from } }),
    onError: () => toast('코디 추천을 시작하지 못했어요. 다시 눌러 주세요'),
  })
}
