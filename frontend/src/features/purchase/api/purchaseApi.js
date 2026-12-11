import { api } from '../../../shared/api/client.js'

// Design Ref: §4.1 — /api/me/garments(kind=CANDIDATE), /api/jobs/{id}, /api/sessions/{id}/recommendations
export const purchaseApi = {
  // [초안] 실제 API는 multipart(files[]). 백엔드가 생기면 FormData로 바꾼다. 지금은 줄인 사진(data URL)을 보낸다.
  register: ({ image, productUrl, priceKrw, memo }) => api.post('/me/garments', { kind: 'CANDIDATE', image, productUrl, priceKrw, memo }),
  job: (jobId) => api.get(`/jobs/${encodeURIComponent(jobId)}`),
  retryJob: (jobId) => api.post(`/jobs/${encodeURIComponent(jobId)}/retry`),
  candidates: () => api.get('/me/garments?kind=CANDIDATE'),
  garment: (id) => api.get(`/me/garments/${encodeURIComponent(id)}`),
  updateTags: (id, tags) => api.patch(`/me/garments/${encodeURIComponent(id)}`, tags),
  decide: (id, decision) => api.patch(`/me/garments/${encodeURIComponent(id)}/purchase`, { decision }),
  setCandidate: (sessionId, garmentId) => api.patch(`/sessions/${encodeURIComponent(sessionId)}`, { candidateGarmentId: garmentId }),
  session: (sessionId) => api.get(`/sessions/${encodeURIComponent(sessionId)}`),
  recommend: (sessionId) => api.post(`/sessions/${encodeURIComponent(sessionId)}/recommendations`),
}
