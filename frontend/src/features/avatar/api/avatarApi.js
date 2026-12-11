import { api } from '../../../shared/api/client.js'

// Design Ref: §4.1·4.2 — GET/PUT /api/me/avatar. 아바타는 이미지가 아니라 선택값이다. 사진 관련 필드는 없다.
export const avatarApi = {
  get: () => api.get('/me/avatar'),
  save: (payload) => api.put('/me/avatar', payload),
}
