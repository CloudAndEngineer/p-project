import { api } from '../../../shared/api/client.js'

// Design Ref: §4.1 — GET/PUT /api/me/avatar. 지금은 "기본 착장" 아바타만 만든다(사진 분석·편집은 다음 단계).
export const avatarApi = {
  get: () => api.get('/me/avatar'),
  createBase: () => api.put('/me/avatar', { preset: 'BASE_OUTFIT' }),
}
