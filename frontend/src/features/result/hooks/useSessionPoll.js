import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { useCountdown } from '../../../shared/ui/useNow.js'
import { resultApi } from '../api/resultApi.js'

// 세션의 투표(없으면 null). 진행 중이면 참여 수를 10초마다 새로 받고, 마감 시각이 되면 다시 불러와 마감 결과로 넘어간다.
export function useSessionPoll(sessionId) {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: queryKeys.poll(sessionId),
    queryFn: () => resultApi.poll(sessionId),
    refetchInterval: (q) => (q.state.data?.poll?.status === 'OPEN' ? 10_000 : false),
  })
  const poll = query.data?.poll ?? null
  const open = poll?.status === 'OPEN'
  const { remaining, ended } = useCountdown(open ? Date.parse(poll.closesAt) : null)
  useEffect(() => {
    if (open && ended) queryClient.invalidateQueries({ queryKey: queryKeys.poll(sessionId) })
  }, [open, ended, queryClient, sessionId])
  return { query, poll, open, remaining }
}
