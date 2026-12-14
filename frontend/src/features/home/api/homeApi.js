import { api } from '../../../shared/api/client.js'

// 홈(H1)이 직접 부르는 API. 다른 기능을 import하지 않으려고 세션 만들기를 여기서 직접 한다(공통 브리프 "코디 준비 시작").
export const homeApi = {
  // POST /sessions { purpose: 'RECOMMEND' | 'PURCHASE' } → { sessionId }
  createSession: (purpose) => api.post('/sessions', { purpose }),
  // GET /sessions: 추천받은 코디 세션 목록(투표 상태 포함). 홈은 마감된 투표 카드를 고르는 데만 쓴다.
  sessions: () => api.get('/sessions'),
}
