import { api } from '../../../shared/api/client.js'

// 실사 내 모델(PRD v5 5-1 · F-18, 백엔드 fitting 모듈). 사람 모델 만들기는 작업이라 jobs로 끝을 기다린다(1.5초 간격).
export const fittingApi = {
  status: () => api.get('/fitting/status'),
  // ① 값만(본문 없음 → 서버가 저장된 아바타 값으로 설명문을 만든다) · ③ faceReference(얼굴 사진 data URI)
  createPersonModel: (body) => api.post('/fitting/person-models', body),
  // Legacy compatibility only. Current flow creates a model with consented image references.
  setModelPhoto: (image) => api.put('/fitting/model/photo', { image }),
  // 코디 한 벌을 내 모델에 한 번에(C3). garmentIds: 사진 있는 내 옷(슬롯마다 한 벌) · precise: 고화질(2k)
  tryOnOutfit: (body) => api.post('/fitting/outfit-try-ons', body),
  job: (jobId) => api.get(`/fitting/jobs/${jobId}`),
}
