import { api } from '../../../shared/api/client.js'

// Design Ref: §4.1 — POST/GET/PATCH /api/sessions, §4.2 PATCH 본문
export const sessionApi = {
  create: (purpose) => api.post('/sessions', { purpose }),
  get: (id) => api.get(`/sessions/${encodeURIComponent(id)}`),
  update: (id, body) => api.patch(`/sessions/${encodeURIComponent(id)}`, body),
  // [초안] 날씨 카드 미리보기. 설계 문서 4장에 아직 없다(완료 메시지에 적음).
  weather: (date, regionCode) => api.get(`/weather?${new URLSearchParams(regionCode ? { date, region: regionCode } : { date })}`),
}
