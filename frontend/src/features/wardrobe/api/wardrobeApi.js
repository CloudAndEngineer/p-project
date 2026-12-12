import { api } from '../../../shared/api/client.js'

// Design Ref: §4.1 /api/me/garments · /api/sessions
// [초안] 옷장 등록은 사진 분석을 브라우저 안에서 끝내고, 잘라 낸 옷 사진(PNG data URL)과 속성만 보낸다(kind=REGISTER).
// 실제 API는 multipart(files[])라 백엔드가 생기면 FormData로 바꾼다. 원본 사진은 보내지 않는다.
export const wardrobeApi = {
  register: (items) => api.post('/me/garments', { kind: 'REGISTER', items }),
  list: (kind) => api.get(`/me/garments?kind=${encodeURIComponent(kind)}`),
  update: (id, body) => api.patch(`/me/garments/${encodeURIComponent(id)}`, body),
  startRecommend: () => api.post('/sessions', { purpose: 'RECOMMEND' }),
  // 갖고 싶은 옷으로 코디 보기: 구매 고민 세션을 열고 그 옷을 후보로 둔다
  startWish: async (garmentId) => {
    const session = await api.post('/sessions', { purpose: 'PURCHASE' })
    await api.patch(`/sessions/${encodeURIComponent(session.sessionId)}`, { candidateGarmentId: garmentId })
    return session
  },
}
