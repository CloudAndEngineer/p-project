import { useSyncExternalStore } from 'react'
import { useQuery } from '@tanstack/react-query'
import sampleFemale from '../../assets/avatar/sample-model.jpg'
import sampleMale from '../../assets/avatar/sample-model-male.jpg'
import { api } from '../api/client.js'
import { queryKeys } from '../api/queryKeys.js'
import { fetchMyAvatar } from '../api/useMyAvatar.js'

// 아바타 자리에 보일 사람 사진(PRD v5 5-1 · 5-2 #5, avatar.md 1-11).
// 실사 내 모델(FASHN이 만든 사진)이 있으면 그것, 없으면 예시 모델 사진(여성 · 남성 2장 중 하나).
// 2D 부품 그림은 쓰지 않는다(2026-12-16). 만들기에 실패했거나 하루 횟수를 다 써도 예시 모델이 보인다.
export const SAMPLE_MODELS = { FEMALE: sampleFemale, MALE: sampleMale }
export const SAMPLE_MODEL = sampleFemale

// 예시 모델 고르기(이슈 #56 B3): 사용자가 고른 값은 이 기기에만 둔다(로그아웃하면 지운다, clearDeviceDrafts).
// 고른 적이 없으면 아바타 만들기의 성별 칩, 그것도 없으면 여성.
export const SAMPLE_MODEL_KEY = 'fitme.sampleModel'
const CHANGE = 'fitme-sample-model'

function readChoice() {
  try {
    const v = localStorage.getItem(SAMPLE_MODEL_KEY)
    return v === 'FEMALE' || v === 'MALE' ? v : null
  } catch {
    return null
  }
}

function subscribe(onChange) {
  window.addEventListener(CHANGE, onChange)
  window.addEventListener('storage', onChange)
  return () => {
    window.removeEventListener(CHANGE, onChange)
    window.removeEventListener('storage', onChange)
  }
}

export function chooseSampleModel(gender) {
  try {
    localStorage.setItem(SAMPLE_MODEL_KEY, gender)
  } catch {
    // 저장이 막혀도 이번 화면에서는 바뀐 값을 쓴다
  }
  window.dispatchEvent(new Event(CHANGE))
}

// 지금 보일 예시 모델: { gender, src }
export function useSampleModel({ enabled = true } = {}) {
  const chosen = useSyncExternalStore(subscribe, readChoice, () => null)
  const avatar = useQuery({ queryKey: queryKeys.myAvatar, queryFn: fetchMyAvatar, staleTime: 60_000, enabled: enabled && !chosen })
  const fromAvatar = avatar.data?.gender === 'MALE' || avatar.data?.gender === 'FEMALE' ? avatar.data.gender : null
  const gender = chosen ?? fromAvatar ?? 'FEMALE'
  return { gender, src: SAMPLE_MODELS[gender] }
}

// broken: 불러오지 못한 사진 주소 모음(Set). 내 모델 사진이 그 안에 있거나 상태를 묻지 못하면 예시 모델로 바꾸고 failed로 알린다.
export function usePersonImage({ enabled = true, broken } = {}) {
  const status = useQuery({ queryKey: queryKeys.fitting, queryFn: () => api.get('/fitting/status'), enabled, retry: false })
  const sample = useSampleModel({ enabled })
  const saved = status.data?.model?.imageUrl ?? null
  // 상태를 묻지 못했거나(서버 오류) 내 모델 사진을 불러오지 못했으면 실패
  const failed = status.isError || (saved != null && Boolean(broken?.has(saved)))
  const own = failed ? null : saved
  return { src: own ?? sample.src, sample: !own, failed, gender: sample.gender, loading: enabled && status.isPending, refetch: status.refetch }
}
