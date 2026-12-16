import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { photoCaseOf } from '../features/avatar/model/personModel.js'
import { usePersonModel } from '../features/avatar/model/usePersonModel.js'
import { logEvent } from '../shared/api/eventLog.js'
import { queryKeys } from '../shared/api/queryKeys.js'
import { useMe } from '../shared/api/useMe.js'
import { useToast } from '../shared/ui/toastContext.js'

// 아바타를 만드는 동안 다른 화면(옷 넣기 등)에 있어도 끝나면 알린다. 앱에 하나만 둔다.
export function PersonModelWatcher() {
  const queryClient = useQueryClient()
  const toast = useToast()
  const { data: me } = useMe()
  const { job, running } = usePersonModel({ enabled: Boolean(me) })
  const waiting = useRef(null)
  useEffect(() => {
    if (running) {
      waiting.current = job.jobId
      return
    }
    if (!job || waiting.current !== job.jobId) return
    waiting.current = null
    const ok = job.status === 'SUCCEEDED'
    queryClient.setQueryData(queryKeys.fitting, (s) => (s ? { ...s, personJob: job, model: ok ? { imageUrl: job.imageUrl, source: 'GENERATED' } : s.model } : s))
    if (ok) logEvent('person_model_created', { photo_case: photoCaseOf(job.jobId), seconds: Math.round((job.elapsedMs ?? 0) / 1000), credits: job.credits ?? null })
    toast(ok ? '아바타가 완성됐어요' : '아바타를 만들지 못했어요. 내 아바타에서 다시 만들 수 있어요')
  }, [job, running, queryClient, toast])
  return null
}
