import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { fittingApi } from '../api/fittingApi.js'

const POLL_MS = 1500
const isRunning = (job) => job?.status === 'QUEUED' || job?.status === 'RUNNING'

// 내 아바타(실사 내 모델)와 가장 최근 만들기 작업. 만드는 중이면 끝날 때까지 물어본다.
// 여러 화면이 함께 써도 요청은 하나다. 끝난 결과를 fitting에 옮기고 알리는 일은 앱에 하나뿐인 PersonModelWatcher가 한다.
export function usePersonModel({ enabled = true } = {}) {
  const fitting = useQuery({ queryKey: queryKeys.fitting, queryFn: fittingApi.status, enabled, retry: false })
  const latest = fitting.data?.personJob ?? null
  const poll = useQuery({
    queryKey: queryKeys.personJob(latest?.jobId),
    queryFn: () => fittingApi.job(latest.jobId),
    enabled: enabled && isRunning(latest),
    refetchInterval: (q) => (q.state.status === 'error' ? 5000 : q.state.data && !isRunning(q.state.data) ? false : POLL_MS),
    retry: false,
  })
  const job = isRunning(latest) && poll.data ? poll.data : latest
  return { ready: fitting.isSuccess, model: fitting.data?.model ?? null, job, running: isRunning(job), failed: job?.status === 'FAILED' }
}
