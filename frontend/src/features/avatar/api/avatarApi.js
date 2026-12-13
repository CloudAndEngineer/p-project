import { api } from '../../../shared/api/client.js'

// Design Ref: §4.1·4.2 — GET/PUT /api/me/avatar. 아바타는 이미지가 아니라 선택값이다. 사진 관련 필드는 없다.
// 완성 화면의 [코디 준비하기]는 코디 추천 세션을 바로 만든다(POST /api/sessions).
export const avatarApi = {
  get: () => api.get('/me/avatar'),
  save: (payload) => api.put('/me/avatar', payload),
  startCoordi: () => api.post('/sessions', { purpose: 'RECOMMEND' }),
  // 사진 이용 동의(PRD v5 7-1 "계정당 한 번"). 응답은 /me
  setPhotoConsent: (agreed) => api.put('/me/photo-consent', { agreed }),
}
