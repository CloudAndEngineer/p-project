import { useEffect, useRef } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fittingApi } from '../../features/avatar/api/fittingApi.js'
import { logEvent } from '../api/eventLog.js'
import { queryKeys } from '../api/queryKeys.js'
import { garmentSampleSource } from '../ui/garmentSample.js'

// 코디 한 벌을 내 모델(없으면 예시 모델)에 입힌 사진(PRD v5 5-1 · F-19, 2026-12-16 · 예시 모델 2026-12-19).
// - 서버가 내 모델 + 옷 조합마다 결과를 기억한다(GET /fitting/outfit-try-ons). 한 번 입힌 코디는 코디 결과 · 투표 결과 ·
//   옷장 · 저장한 코디 어느 화면에서든 그 사진을 보인다. 찾기는 크레딧을 쓰지 않는다.
// - 아직 입히지 않았으면 start()로 입힌다(FASHN 1회 · 하루 횟수 1회). 서버는 이미 입힌 조합이면 새로 보내지 않는다.
// - 사진 없이 빠르게 넣은 옷은 팀 견본 옷 사진(색을 바꾼 것)을 함께 보내 대신 입힌다.
// - 내 모델이 없으면 sampleModel(FEMALE · MALE)로 예시 모델에 입힌다. 예시 모델마다 결과가 따로다.
// - 이 화면에서 시작한 작업이 끝나면 tryon_completed · tryon_failed를 남긴다(걸린 초 · 쓴 크레딧 예상값, PRD 11-2 · 이슈 #56 A4).
const SLOTS = ['OUTER', 'TOP', 'ONEPIECE', 'BOTTOM', 'SHOES']
const POLL_MS = 1500

// 입힐 옷: 내 옷 ID와 슬롯을 알고, 지워지지 않은 옷(슬롯마다 한 벌)
export function dressable(garments) {
  const picked = []
  for (const g of garments ?? []) {
    if (g?.garmentId != null && !g.deleted && SLOTS.includes(g.slot) && !picked.some((p) => p.slot === g.slot)) picked.push(g)
  }
  return picked
}

export function useOutfitTryOn(garments, { enabled = true, sampleModel = null } = {}) {
  const queryClient = useQueryClient()
  const items = dressable(garments)
  const ids = items.map((g) => g.garmentId).sort((a, b) => Number(a) - Number(b))
  const key = queryKeys.outfitTryOn(ids.join('-'), sampleModel)
  const on = enabled && ids.length > 0

  const found = useQuery({
    queryKey: key,
    // 입히는 중이면 그 작업을 확인하고, 아니면 이 조합의 결과를 찾는다
    queryFn: async () => {
      const current = queryClient.getQueryData(key)
      if (current?.status === 'RUNNING') return fittingApi.job(current.jobId)
      return (await fittingApi.findOutfitTryOn(ids, sampleModel)).job
    },
    enabled: on,
    retry: false,
    staleTime: 60_000,
    refetchInterval: (query) => (query.state.data?.status === 'RUNNING' ? POLL_MS : false),
  })

  const started = useRef(null) // 이 화면에서 시작한 작업 ID(끝났을 때 이벤트를 한 번만 남긴다)
  const run = useMutation({
    mutationFn: async () => {
      const sampleImages = {}
      for (const g of items) {
        if (!g.imageUrl) sampleImages[g.garmentId] = await garmentSampleSource({ type: g.type, slot: g.slot, color: g.colorHex })
      }
      return fittingApi.tryOnOutfit({ garmentIds: ids, sampleImages, ...(sampleModel ? { sampleModel } : {}) })
    },
    onSuccess: (job) => {
      queryClient.setQueryData(key, job)
      if (job?.status === 'RUNNING') started.current = job.jobId
      logEvent('tryon_started', { garment_count: ids.length, sample_count: items.filter((g) => !g.imageUrl).length, mode: 'outfit', sample_model: Boolean(sampleModel) })
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.fitting, exact: true }),
  })

  const job = on ? found.data : null
  const failed = job?.status === 'FAILED'
  useEffect(() => {
    if (!job || started.current !== job.jobId || job.status === 'RUNNING') return
    started.current = null
    const props = { mode: 'outfit', garment_count: ids.length, seconds: Math.round((job.elapsedMs ?? 0) / 1000), credits: job.credits ?? null }
    if (job.status === 'SUCCEEDED') logEvent('tryon_completed', props)
    else logEvent('tryon_failed', { ...props, error_code: job.error?.code ?? null })
  }, [job, ids.length])
  return {
    count: ids.length,
    samples: items.filter((g) => !g.imageUrl).length,
    imageUrl: job?.status === 'SUCCEEDED' ? job.imageUrl : null,
    running: run.isPending || job?.status === 'RUNNING',
    checking: on && found.isPending,
    error: run.error?.message ?? (failed ? job.error?.message ?? '입혀 보기에 실패했어요. 다시 시도해 주세요' : null),
    start: () => {
      if (!on || run.isPending || job?.status === 'RUNNING') return
      run.reset()
      run.mutate()
    },
  }
}
