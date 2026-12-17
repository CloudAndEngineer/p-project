import { api } from '../../../shared/api/client.js'

// Design Ref: §4.1 /api/me/garments · /api/sessions
// [초안] 옷장 등록은 사진 분석을 브라우저 안에서 끝내고, 잘라 낸 옷 사진(PNG data URL)과 속성만 보낸다(kind=REGISTER).
// 실제 API는 multipart(files[])라 백엔드가 생기면 FormData로 바꾼다. 원본 사진은 보내지 않는다(wardrobe.md 1-12).
export const wardrobeApi = {
  register: (items) => api.post('/me/garments', { kind: 'REGISTER', items }),
  // kind: OWNED(내 옷) · CANDIDATE(갖고 싶은 옷) · ''(전부)
  list: (kind) => api.get(`/me/garments?kind=${encodeURIComponent(kind)}`),
  update: (id, body) => api.patch(`/me/garments/${encodeURIComponent(id)}`, body),
  // 옷 지우기: 옷장 · 코디 추천에서 빠진다. 저장한 코디에는 "지운 옷"으로 남는다
  remove: (id) => api.delete(`/me/garments/${encodeURIComponent(id)}`),
  // 갖고 싶은 옷 → [샀어요 · 내 옷으로 옮기기](PRD v5 F-05, wardrobe.md 1-3-1)
  markBought: (id) => api.patch(`/me/garments/${encodeURIComponent(id)}/purchase`, { decision: 'BOUGHT' }),
  // 코디 준비 시작: 세션을 만들고 2-1로 간다(COMMON 약속: 각 기능이 자기 api 파일에서 직접 부른다)
  startRecommend: () => api.post('/sessions', { purpose: 'RECOMMEND' }),
}
