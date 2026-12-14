import { useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { logEvent } from '../../../shared/api/eventLog.js'
import { useToast } from '../../../shared/ui/toastContext.js'
import { wardrobeApi } from './wardrobeApi.js'

// 옷장에서 코디 준비 시작: POST /sessions {purpose:'RECOMMEND'} → /sessions/{id}/input(2-1). PRD v5 7-2 · wardrobe.md 1-1
// from: 이벤트 값(style_session_started.from, wardrobe.md 1-13) — closet · garment_saved
export function useStartRecommend(from) {
  const navigate = useNavigate()
  const toast = useToast()
  return useMutation({
    mutationFn: wardrobeApi.startRecommend,
    onSuccess: (s) => {
      logEvent('style_session_started', { from })
      navigate(`/sessions/${s.sessionId}/input`, { state: { from: '/closet' } })
    },
    onError: () => toast('코디 추천을 시작하지 못했어요. 다시 눌러 주세요'),
  })
}
