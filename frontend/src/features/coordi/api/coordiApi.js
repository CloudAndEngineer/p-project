import { api } from '../../../shared/api/client.js'

// Design Ref: §4.1 GET /api/sessions(내 세션 목록), POST /api/sessions. [초안] 목록 항목 모양(bestFit · poll 요약)은 설계 문서에 아직 없다.
export const coordiApi = {
  recent: () => api.get('/sessions'),
  // 코디 준비 시작: 세션을 만들고 2-1로 간다(영역 사이 약속: 각 기능이 자기 api에서 직접 부른다)
  start: () => api.post('/sessions', { purpose: 'RECOMMEND' }),
}

// 투표 상태: 투표 기록이 없으면 null. 세션의 투표 상태와 마감 시각을 함께 본다(마감 시각이 지났으면 서버가 닫기 전이라도 마감).
export function pollStateOf(poll, now = Date.now()) {
  if (!poll) return null
  return poll.status === 'OPEN' && Date.parse(poll.closesAt) > now ? 'OPEN' : 'CLOSED'
}
