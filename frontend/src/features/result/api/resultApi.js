import { api } from '../../../shared/api/client.js'

const sid = (id) => encodeURIComponent(id)

// 코디 결과와 친구 투표(소유자). Design Ref: 설계 문서 4.2 · 5.1 "공유 설정 · 투표 열기 — 결과 화면 안"
export const resultApi = {
  session: (sessionId) => api.get(`/sessions/${sid(sessionId)}`),
  // excludedIds(F-09 이번엔 빼기, 최대 2벌)를 주면 그 조건으로 다시 고른다. 없으면 저장된 결과
  recommend: (sessionId, excludedIds) => api.post(`/sessions/${sid(sessionId)}/recommendations`, excludedIds ? { excludedIds } : undefined),
  weather: (date, regionCode) => api.get(`/weather?${new URLSearchParams(regionCode ? { date, region: regionCode } : { date })}`),
  // [초안] 세션의 투표 하나. 설계 문서 4장에는 아직 없다(열기 · 마감만 있음).
  poll: (sessionId) => api.get(`/sessions/${sid(sessionId)}/poll`),
  openPoll: (sessionId, body) => api.post(`/sessions/${sid(sessionId)}/polls`, body),
  closePoll: (sessionId, pollId) => api.patch(`/sessions/${sid(sessionId)}/polls/${encodeURIComponent(pollId)}`, { status: 'CLOSED' }),
}
