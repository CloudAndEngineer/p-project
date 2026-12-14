import { useQuery } from '@tanstack/react-query'
import { api } from '../../../shared/api/client.js'

// 가상 피팅 시제품 API(docs/research/virtual-fitting.md 4장 · 백엔드 fitting 모듈).
// [제안] 설계 문서에 아직 없는 API다. 팀이 정하면 설계 문서 4장에 옮긴다.
export const fittingApi = {
  status: () => api.get('/fitting/status'),
  createPersonModel: (body) => api.post('/fitting/person-models', body),
  createTryOn: (body) => api.post('/fitting/try-ons', body),
  job: (jobId) => api.get(`/fitting/jobs/${jobId}`),
}

// 작업이 끝날 때까지 1.5초마다 묻는다. 끝나면(SUCCEEDED · FAILED) 멈춘다.
export function useFittingJob(jobId) {
  return useQuery({
    queryKey: ['fitting', 'jobs', jobId],
    queryFn: () => fittingApi.job(jobId),
    enabled: Boolean(jobId),
    refetchInterval: (q) => (q.state.data?.status === 'RUNNING' || !q.state.data ? 1500 : false),
    staleTime: Infinity,
  })
}
