import { api } from '../../../shared/api/client.js'

// 실사 내 모델(PRD v5 5-1 · F-18, 백엔드 fitting 모듈). 사람 모델 만들기는 작업이라 jobs로 끝을 기다린다(1.5초 간격).
export const fittingApi = {
  status: () => api.get('/fitting/status'),
  // 값 설명문(값이 없으면 서버가 저장된 아바타 값을 쓴다) + 동의한 사진만 faceReference · imageReference(전신) data URI
  createPersonModel: (body) => api.post('/fitting/person-models', body),
  // 코디 한 벌을 내 모델에 한 번에(C3). garmentIds: 사진 있는 내 옷(슬롯마다 한 벌) · precise: 고화질(2k)
  tryOnOutfit: (body) => api.post('/fitting/outfit-try-ons', body),
  job: (jobId) => api.get(`/fitting/jobs/${jobId}`),
}
